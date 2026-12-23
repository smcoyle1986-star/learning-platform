// Disposable embedded PostgreSQL. No network or Supabase connection is used.
import { PGlite } from '@electric-sql/pglite';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'classendo-learning-db-'));let db=new PGlite(dir);
const actor=n=>n.toString(16).padStart(64,'0');
const record=async(n,kind,original='caat',suggested='cat',decision='accept')=>(await db.query('select public.flashcard_learning_record($1,$2,$3,$4,$5,now()) as ok',[actor(n),kind,original,suggested,decision])).rows[0].ok;
const snapshot=async()=>(await db.query('select * from public.flashcard_learning_snapshot()')).rows;
try {
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
 await db.exec(await readFile('docs/flashcards-learning-release/migration.sql','utf8'));
 for(const role of ['anon','authenticated']) {
  const p=await db.query("select has_table_privilege($1,'public.flashcard_learning_votes','select') as read, has_function_privilege($1,'public.flashcard_learning_snapshot()','execute') as rpc",[role]);
  assert.deepEqual(p.rows[0],{read:false,rpc:false});
 }
 const service=await db.query("select has_table_privilege('service_role','public.flashcard_learning_votes','select') as read, has_function_privilege('service_role','public.flashcard_learning_snapshot()','execute') as rpc");assert.deepEqual(service.rows[0],{read:false,rpc:true});
 await db.query('select public.flashcard_learning_withdraw($1::text[],$2)',[[actor(999)],false]);assert.equal(Number((await db.query('select count(*) as n from public.flashcard_learning_actor_state')).rows[0].n),0,'initial refusal stores no new identity');
 await db.exec('SET ROLE service_role');await db.query('select * from public.flashcard_learning_snapshot()');await db.exec('RESET ROLE');
 assert.equal(await record(1,'account'),true);assert.equal(await record(1,'account'),true);
 for(let n=20;n<30;n++)await record(n,'guest');
 assert.deepEqual(await snapshot(),[]);
 await record(2,'account');assert.deepEqual(await snapshot(),[]);await record(3,'account');
 assert.deepEqual(await snapshot(),[{original:'caat',suggested:'cat',verdict:'promote'}]);
 for(let n=100;n<110;n++)await record(n,'guest','caat','cat','reject');
 assert.deepEqual(await snapshot(),[{original:'caat',suggested:'cat',verdict:'promote'}],'guest identities cannot veto established account consensus');
 await db.close();db=new PGlite(dir);assert.equal((await snapshot()).length,1,'votes persist across database restart');
 const oldGrant=(await db.query("select now()-interval '1 second' as issued")).rows[0].issued;
 await db.query('select public.flashcard_learning_withdraw($1::text[],$2)',[[actor(1)],true]);assert.deepEqual(await snapshot(),[]);
 assert.equal((await db.query('select public.flashcard_learning_record($1,$2,$3,$4,$5,$6) as ok',[actor(1),'account','caat','cat','accept',oldGrant])).rows[0].ok,false,'withdrawal blocks an in-flight old consent grant');
 await record(4,'account','doog','dog','reject');await record(5,'account','doog','dog','reject');await record(6,'account','doog','dog','reject');
 assert.deepEqual(await snapshot(),[{original:'doog',suggested:'dog',verdict:'suppress'}]);
 await record(50,'guest','miilk','milk','reject');await record(50,'account','miilk','milk','accept');
 assert.deepEqual((await db.query("select actor_kind,decision from public.flashcard_learning_votes where actor_key=$1 and original='miilk'",[actor(50)])).rows[0],{actor_kind:'account',decision:'reject'},'verification upgrades trust without changing the first vote');
 const attempts=await Promise.all(Array.from({length:30},()=>record(77,'account','caat','cat')));assert.equal(attempts.filter(Boolean).length,25);
 await db.exec("update public.flashcard_learning_global_limits set attempts=5000 where day=(now() at time zone 'UTC')::date");assert.equal(await record(78,'account','caat','cat'),false,'global limit blocks new votes');
 await db.exec("update public.flashcard_learning_votes set created_at=now()-interval '31 days'; select public.flashcard_learning_expire();");
 assert.deepEqual(await snapshot(),[]);assert.equal(Number((await db.query('select count(*) as n from public.flashcard_learning_votes')).rows[0].n),0);
 const checks=await db.exec(await readFile('docs/flashcards-learning-release/verify.sql','utf8'));assert.equal(checks[0].rows.length,4);assert.ok(checks[0].rows.every(row=>row.relrowsecurity&&!row.anon_can_read&&!row.account_can_read&&!row.service_can_read));assert.equal(checks[1].rows.length,4);assert.ok(checks[1].rows.every(row=>row.prosecdef&&!row.anon_can_execute&&!row.account_can_execute&&row.service_can_execute));
 await db.exec(await readFile('docs/flashcards-learning-release/rollback.sql','utf8'));assert.equal((await db.query("select to_regclass('public.flashcard_learning_votes') as name")).rows[0].name,null);
 console.log('PASS embedded PostgreSQL: permissions, thresholds, guest cap, deduplication, persistence, withdrawal, limits and expiry');
} finally {await db.close();await rm(dir,{recursive:true,force:true})}
