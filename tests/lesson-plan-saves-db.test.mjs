import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("local migration enforces ownership, membership and revisions", async () => {
 const db=new PGlite();
 const a="11111111-1111-4111-8111-111111111111", b="22222222-2222-4222-8222-222222222222", id="33333333-3333-4333-8333-333333333333";
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create schema auth; create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   grant usage on schema auth to authenticated, service_role;
   create table public.user_subscriptions(user_id uuid primary key,subscription_tier text,subscription_status text,
    premium_trial_used boolean,premium_trial_started_at timestamptz,premium_trial_ends_at timestamptz);
   create table public.admin_user_entitlements(user_id uuid primary key,entitlement text,revoked_at timestamptz,expires_at timestamptz);
   insert into auth.users values ('${a}'),('${b}');
   insert into public.user_subscriptions(user_id,subscription_tier,subscription_status) values ('${a}','premium','active'),('${b}','free','free');`);
  await db.exec(await readFile(new URL("../supabase/migrations/202612290001_lesson_plan_saves.sql",import.meta.url),"utf8"));
  const mutate=(owner,action,rev=null,name=null,snapshot=null)=>db.query(
   "select public.mutate_lesson_plan($1::uuid,$2,$3::uuid,$4::bigint,$5,$6::jsonb,$7::integer,$8) as result",
   [owner,action,id,rev,name,snapshot?JSON.stringify(snapshot):null,snapshot?1:null,snapshot?"2l.1":null]);
  await assert.rejects(mutate(b,"create",null,"Free",{version:1}),/Premium required/);
  const created=(await mutate(a,"create",null,"Plan",{version:1})).rows[0].result;
  assert.equal(created.revision,1);
  assert.equal((await mutate(a,"create",null,"Plan",{version:1})).rows[0].result.revision,1);
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[b]);
  assert.equal((await db.query("select * from lesson_plan_saves")).rows.length,0);
  await assert.rejects(db.query("update lesson_plan_saves set name='stolen'"),/permission denied/);
  await assert.rejects(mutate(b,"delete",1),/permission denied/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[a]);
  assert.equal((await db.query("select * from lesson_plan_saves")).rows.length,1);
  await db.exec("reset role");
  await assert.rejects(mutate(b,"delete",1),/Plan not found/);
  const updated=(await mutate(a,"update",1,null,{version:1,edited:true})).rows[0].result;
  assert.equal(updated.revision,2);
  await assert.rejects(mutate(a,"rename",1,"Stale"),/Revision conflict/);
  await db.query("update user_subscriptions set subscription_status='canceled' where user_id=$1",[a]);
  await assert.rejects(mutate(a,"update",2,null,{version:1}),/Premium required/);
  await assert.rejects(mutate(a,"rename",2,"New"),/Premium required/);
  await db.query("insert into admin_user_entitlements values ($1,'premium',null,now()+interval '1 hour')",[a]);
  assert.equal((await mutate(a,"rename",2,"New")).rows[0].result.revision,3);
  await db.query("update admin_user_entitlements set revoked_at=now() where user_id=$1",[a]);
  await db.query("update user_subscriptions set premium_trial_used=true,premium_trial_started_at=now(),premium_trial_ends_at=now()+interval '1 hour' where user_id=$1",[a]);
  assert.equal((await mutate(a,"rename",3,"Trial")).rows[0].result.revision,4);
  await db.query("update user_subscriptions set premium_trial_ends_at=now()-interval '1 hour' where user_id=$1",[a]);
  assert.equal((await mutate(a,"delete",4)).rows[0].result.deleted,true);
 } finally {await db.close();}
});
