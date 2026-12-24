// Offline synthetic rehearsal only: no staging or production connection.
import { execFileSync } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
const generated = JSON.parse(execFileSync(process.execPath,['scripts/prepare-flashcards-staging-fixture.mjs'],{encoding:'utf8'}));
const root=generated.reviewDirectory; const db=new PGlite();
try {
 const plan=JSON.parse(await readFile(join(root,'fixture-plan.json'),'utf8'));
 const images=JSON.parse(await readFile(join(root,'asset-manifest.json'),'utf8'));
 const review=await readFile(join(root,'metadata-review-only.sql'),'utf8');
 assert.equal(review,await readFile('docs/flashcards-staging-release/metadata-review-only.sql','utf8'));
 const checkedAssets=JSON.parse(await readFile('docs/flashcards-staging-release/asset-manifest.json','utf8'));
 assert.deepEqual(images.assets.map(({file,path,kind})=>({file,path,kind})),checkedAssets.assets.map(({file,path,kind})=>({file,path,kind})));
 assert.equal(plan.stagingProjectRef,'abtlfkrxdxbhgkjgqxiu');
 const classification=JSON.parse(await readFile('lib/flashcards/classification/manifest.json','utf8'));
 const reviewedIds=new Set(classification.topics.flatMap(topic=>topic.items.map(item=>`${item.type}:${item.id}`)));
 for(const item of plan.records) assert.equal(reviewedIds.has(`${item.type}:${item.id}`),!item.syntheticOnly,`${item.type}:${item.word}`);
 for(const item of plan.mixedLesson) assert.ok(plan.records.some(row=>row.type===item.type&&row.word===item.word),item.word);
 for(const word of ['apple','banana','bread','rice','milk','egg','pen','pencil','eraser','ruler','desk','chair','wake up','eat breakfast','go to school','study','play','sleep','big','small','hot','cold','happy','sad']) assert.ok(plan.records.some(row=>row.word.toLowerCase()===word),word);
 assert.ok(Object.values(plan.coverage).every(count=>count>0));
 assert.equal(plan.records.filter(x=>x.existingStagingId).length,4);
 assert.equal(images.assets.length,generated.newImageRows);
 assert.equal(new Set(images.assets.map(x=>x.path)).size,images.assets.length);
 assert.ok(images.assets.some(x=>x.path.includes('staging-flashcards-fallback/')));
 assert.equal(images.assets.some(x=>x.path.includes('derived/v4/')),false);
 for(const asset of images.assets) {const bytes=await readFile(join(root,'assets',asset.file));assert.equal(bytes.subarray(1,4).toString(),'PNG');assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256);}
 await db.exec(`CREATE TABLE public.nouns(id uuid PRIMARY KEY,lemma text NOT NULL,countability text NOT NULL CHECK(countability IN ('count','uncount','both')),themes text[],image_id text);
 CREATE TABLE public.verbs(id uuid PRIMARY KEY,lemma text NOT NULL,themes text[],image_id text);
 CREATE TABLE public.adjectives(id uuid PRIMARY KEY,lemma text NOT NULL UNIQUE,themes text[] NOT NULL,image_id text);
 CREATE TABLE public.phonics(id uuid PRIMARY KEY,lemma text NOT NULL,theme text NOT NULL,image_id text);
 CREATE TABLE public.prepositions(id uuid PRIMARY KEY,lemma text NOT NULL UNIQUE,category text NOT NULL CHECK(category IN ('place','movement','time','other')),themes text[],image_id text);
 CREATE TABLE public.vocab_images(id bigint PRIMARY KEY,lemma text NOT NULL,category text NOT NULL,image_path text NOT NULL,variant text,is_default boolean,is_premium boolean,noun_id uuid REFERENCES public.nouns(id) ON DELETE CASCADE);`);
 for(const item of plan.records.filter(x=>x.existingStagingId)) await db.query('insert into public.nouns(id,lemma,countability,themes,image_id) values($1,$2,$3,$4,$5)',[item.existingStagingId,item.word,'count',['transport'],item.existingImagePath]);
 await assert.rejects(db.exec(review),/REVIEW ONLY/); await db.exec('ROLLBACK');
 assert.equal(Number((await db.query('select count(*) as n from public.nouns')).rows[0].n),4);
 // Only this disposable embedded database removes the deliberate abort to validate the proposed rows.
 const rehearsal=review.replace("DO $$ BEGIN RAISE EXCEPTION 'REVIEW ONLY: no fixture data may be applied from this file'; END $$;",'').replace(/ROLLBACK;\s*$/,'COMMIT;');
 await db.exec(rehearsal);
 for(const [table,type] of Object.entries({nouns:'noun',verbs:'verb',adjectives:'adjective',phonics:'phonics',prepositions:'preposition'})) {
  assert.equal(Number((await db.query(`select count(*) as n from public.${table}`)).rows[0].n),plan.records.filter(x=>x.type===type).length);
 }
 assert.equal(Number((await db.query('select count(*) as n from public.vocab_images')).rows[0].n),generated.newImageRows);
 assert.equal(Number((await db.query('select count(*) as n from public.vocab_images where is_premium')).rows[0].n),2);
 for(const item of plan.records.filter(x=>x.existingStagingId)) assert.equal((await db.query('select image_id from public.nouns where id=$1',[item.existingStagingId])).rows[0].image_id,item.existingImagePath);
 console.log('PASS offline staging fixture proposal: coverage, PNG assets, fail-closed review SQL, schema constraints and existing records');
} finally {await db.close();await rm(root,{recursive:true,force:true});}
