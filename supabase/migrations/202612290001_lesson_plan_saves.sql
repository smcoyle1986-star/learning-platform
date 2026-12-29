-- Phase 4B. Prepared only. Requires separate migration approval.
create table public.lesson_plan_saves (
 id uuid primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 1 and 120),
 snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 2097152),
 snapshot_version integer not null check (snapshot_version > 0),
 generator_version text not null check (char_length(generator_version) between 1 and 80),
 revision bigint not null default 1 check (revision > 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index lesson_plan_saves_owner_updated_idx on public.lesson_plan_saves(owner_id, updated_at desc, id);
create index lesson_plan_saves_owner_name_idx on public.lesson_plan_saves(owner_id, lower(name), id);
alter table public.lesson_plan_saves enable row level security;
revoke all on public.lesson_plan_saves from public, anon, authenticated;
grant select on public.lesson_plan_saves to authenticated;
grant all on public.lesson_plan_saves to service_role;
create policy lesson_plan_saves_owner_read on public.lesson_plan_saves
 for select to authenticated using (owner_id = (select auth.uid()));

-- Mirrors buildBillingAccessSnapshot, including welcome and complimentary access.
-- Lock existing entitlement rows while committing a write. New grants can only
-- turn a denial into a later successful retry.
create function public.lesson_plan_write_entitled(p_owner uuid) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare s public.user_subscriptions%rowtype; e public.admin_user_entitlements%rowtype;
begin
 select * into s from public.user_subscriptions where user_id=p_owner for share;
 select * into e from public.admin_user_entitlements where user_id=p_owner for share;
 return coalesce(
  (lower(coalesce(s.subscription_tier,''))='premium' and lower(coalesce(s.subscription_status,'')) in ('active','trialing','past_due'))
  or (s.premium_trial_used and s.premium_trial_started_at is not null and s.premium_trial_ends_at > clock_timestamp())
  or (e.user_id is not null and e.entitlement='premium' and e.revoked_at is null and (e.expires_at is null or e.expires_at > clock_timestamp())), false);
end $$;
revoke all on function public.lesson_plan_write_entitled(uuid) from public, anon, authenticated;
grant execute on function public.lesson_plan_write_entitled(uuid) to service_role;

-- Only the trusted server may supply p_owner, after verifying the request user.
create function public.mutate_lesson_plan(
 p_owner uuid, p_action text, p_id uuid, p_revision bigint default null,
 p_name text default null, p_snapshot jsonb default null, p_version integer default null,
 p_generator text default null
) returns jsonb language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare r public.lesson_plan_saves%rowtype;
begin
 if p_owner is null or p_id is null or p_action is null or p_action not in ('create','update','rename','delete') then
  raise exception 'Invalid request' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if p_action <> 'delete' and not public.lesson_plan_write_entitled(p_owner) then
  raise exception 'Premium required' using errcode='42501';
 end if;
 if p_action='create' then
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 or p_snapshot is null
    or p_version is distinct from 1 or p_generator is null or char_length(p_generator) not between 1 and 80 then
   raise exception 'Invalid snapshot' using errcode='22023';
  end if;
  select * into r from public.lesson_plan_saves where id=p_id and owner_id=p_owner;
  if found then
   if r.name=btrim(p_name) and r.snapshot=p_snapshot then return to_jsonb(r); end if;
   raise exception 'Revision conflict' using errcode='40001';
  end if;
  insert into public.lesson_plan_saves(id,owner_id,name,snapshot,snapshot_version,generator_version)
   values(p_id,p_owner,btrim(p_name),p_snapshot,p_version,p_generator) returning * into r;
 else
  select * into r from public.lesson_plan_saves where id=p_id and owner_id=p_owner for update;
  if not found then raise exception 'Plan not found' using errcode='P0002'; end if;
  if p_revision is null or r.revision<>p_revision then raise exception 'Revision conflict' using errcode='40001'; end if;
  if p_action='delete' then
   delete from public.lesson_plan_saves where id=p_id and owner_id=p_owner;
   return jsonb_build_object('deleted',true);
  elsif p_action='rename' then
   if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then raise exception 'Invalid name' using errcode='22023'; end if;
   update public.lesson_plan_saves set name=btrim(p_name), revision=revision+1, updated_at=clock_timestamp()
    where id=p_id and owner_id=p_owner returning * into r;
  else
   if p_snapshot is null or p_version is distinct from 1 or p_generator is null or char_length(p_generator) not between 1 and 80 then
    raise exception 'Invalid snapshot' using errcode='22023';
   end if;
   update public.lesson_plan_saves set snapshot=p_snapshot,snapshot_version=p_version,generator_version=p_generator,
    revision=revision+1,updated_at=clock_timestamp() where id=p_id and owner_id=p_owner returning * into r;
  end if;
 end if;
 return to_jsonb(r);
end $$;
revoke all on function public.mutate_lesson_plan(uuid,text,uuid,bigint,text,jsonb,integer,text) from public, anon, authenticated;
grant execute on function public.mutate_lesson_plan(uuid,text,uuid,bigint,text,jsonb,integer,text) to service_role;
