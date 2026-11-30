begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $guard$
begin
 if current_database()<>'postgres' or current_user<>'postgres' or current_setting('server_version_num')::int/10000<>17 then raise exception 'Unexpected database target or role'; end if;
 if to_regclass('public.classendo_activation_progress') is not null or to_regclass('public.classendo_activation_milestones') is not null or to_regclass('public.classendo_activation_lesson_uses') is not null or to_regclass('public.classendo_activation_lesson_saves') is not null or to_regprocedure('public.classendo_sync_activation(uuid,text,uuid)') is not null or to_regprocedure('public.classendo_record_activation_use(uuid,uuid)') is not null then raise exception 'Activation objects already exist'; end if;
 if coalesce((select md5(prosrc) from pg_proc where oid=to_regprocedure('public.prevent_welcome_trial_reset()')),'')<>'1f35bf4ed12f73737278cfd37ec29b5f' then raise exception 'Unexpected trial guard'; end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.user_subscriptions'::regclass and tgname='prevent_welcome_trial_reset_on_subscriptions' and tgenabled='O') then raise exception 'Trial trigger missing'; end if;
 if (select count(*) from information_schema.columns where table_schema='public' and table_name='user_subscriptions' and column_name in ('user_id','subscription_tier','subscription_status','premium_trial_used','premium_trial_started_at','premium_trial_ends_at','premium_trial_expiry_seen_at','updated_at'))<>8 then raise exception 'Subscription columns missing'; end if;
 if to_regclass('public.lesson_sets') is null or to_regclass('public.cards') is null or to_regclass('public.worksheets') is null or to_regprocedure('public.save_lesson_atomic(uuid,uuid,text,boolean,jsonb)') is null then raise exception 'Required lesson dependencies missing'; end if;
 if (not has_table_privilege('service_role','public.user_subscriptions','SELECT') or not has_table_privilege('service_role','public.user_subscriptions','UPDATE')) or not has_table_privilege('service_role','public.lesson_sets','SELECT') or not has_table_privilege('service_role','public.cards','SELECT') or not has_table_privilege('service_role','public.worksheets','SELECT') or not exists(select 1 from pg_roles where rolname='service_role' and rolbypassrls) then raise exception 'Required service privileges missing'; end if;
end $guard$;
-- Phase 3: reviewed candidate; apply to staging only until separate production approval.

create table public.classendo_activation_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  lesson_id uuid not null,
  first_used_at timestamptz not null,
  reused_at timestamptz,
  rewarded_at timestamptz,
  original_trial_end timestamptz,
  extended_trial_end timestamptz,
  check ((rewarded_at is null and original_trial_end is null and extended_trial_end is null) or
         (rewarded_at is not null and original_trial_end is not null and extended_trial_end = original_trial_end + interval '7 days'))
);
alter table public.classendo_activation_progress enable row level security;
revoke all on public.classendo_activation_progress from public, anon, authenticated;
grant select, insert, update on public.classendo_activation_progress to service_role;

-- Preserve both existing guards, allowing exactly the recorded one-time extension.
create or replace function public.prevent_welcome_trial_reset() returns trigger
language plpgsql set search_path to 'public' as $$
begin
  if auth.uid() is not null and (
    new.premium_trial_used is distinct from old.premium_trial_used or
    new.premium_trial_started_at is distinct from old.premium_trial_started_at or
    new.premium_trial_ends_at is distinct from old.premium_trial_ends_at
  ) then raise exception 'Premium welcome trial state is managed by Classendo.'; end if;
  if old.premium_trial_used and not new.premium_trial_used then
    raise exception 'The Premium welcome trial cannot be reset.';
  end if;
  if old.premium_trial_used and (
    new.premium_trial_started_at is distinct from old.premium_trial_started_at or
    new.premium_trial_ends_at is distinct from old.premium_trial_ends_at
  ) and not (
    auth.uid() is null and new.premium_trial_started_at is not distinct from old.premium_trial_started_at
    and exists (select 1 from public.classendo_activation_progress p
      where p.user_id = old.user_id and p.rewarded_at is not null
        and p.original_trial_end = old.premium_trial_ends_at
        and p.extended_trial_end = new.premium_trial_ends_at)
  ) then raise exception 'The Premium welcome trial dates cannot be changed after use.'; end if;
  return new;
end; $$;

create function public.classendo_record_activation_use(p_user_id uuid, p_lesson_id uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare s public.user_subscriptions%rowtype; p public.classendo_activation_progress%rowtype; t timestamptz := now();
begin
  if p_user_id is null or p_lesson_id is null then raise exception 'Invalid activation use'; end if;
  select * into s from public.user_subscriptions where user_id = p_user_id for update;
  if not found or s.premium_trial_used is not true or s.premium_trial_started_at is null
    or s.premium_trial_ends_at is null or s.premium_trial_ends_at <= t or t < s.premium_trial_started_at
    or t > s.premium_trial_started_at + interval '7 days'
    or (s.subscription_tier = 'premium' and s.subscription_status in ('active','trialing','past_due')) then
    return jsonb_build_object('eligible', false);
  end if;
  if not exists (select 1 from public.lesson_sets where id = p_lesson_id and user_id = p_user_id)
     or not exists (select 1 from public.cards where lesson_set_id = p_lesson_id) then
    raise exception 'Saved lesson not found';
  end if;
  insert into public.classendo_activation_progress(user_id, lesson_id, first_used_at)
    values (p_user_id, p_lesson_id, t) on conflict (user_id) do nothing;
  select * into p from public.classendo_activation_progress where user_id = p_user_id for update;
  if p.lesson_id = p_lesson_id and (p.first_used_at at time zone 'UTC')::date < (t at time zone 'UTC')::date
     and p.rewarded_at is null then
    update public.classendo_activation_progress set reused_at = t, rewarded_at = t,
      original_trial_end = s.premium_trial_ends_at, extended_trial_end = s.premium_trial_ends_at + interval '7 days'
      where user_id = p_user_id;
    update public.user_subscriptions set premium_trial_ends_at = s.premium_trial_ends_at + interval '7 days', updated_at = t
      where user_id = p_user_id;
  end if;
  return jsonb_build_object('eligible', true);
end; $$;
revoke all on function public.classendo_record_activation_use(uuid,uuid) from public, anon, authenticated;
grant execute on function public.classendo_record_activation_use(uuid,uuid) to service_role;

-- Staging follow-up: remember first use for each saved lesson without deleting progress.

create table public.classendo_activation_lesson_uses (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null,
  first_used_at timestamptz not null,
  primary key (user_id, lesson_id)
);
alter table public.classendo_activation_lesson_uses enable row level security;
revoke all on public.classendo_activation_lesson_uses from public, anon, authenticated;
grant select, insert on public.classendo_activation_lesson_uses to service_role;
insert into public.classendo_activation_lesson_uses(user_id, lesson_id, first_used_at)
select user_id, lesson_id, first_used_at from public.classendo_activation_progress;
create or replace function public.classendo_record_activation_use(p_user_id uuid, p_lesson_id uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare s public.user_subscriptions%rowtype; p public.classendo_activation_progress%rowtype; first_use timestamptz; t timestamptz := now();
begin
  if p_user_id is null or p_lesson_id is null then raise exception 'Invalid activation use'; end if;
  select * into s from public.user_subscriptions where user_id = p_user_id for update;
  if not found or s.premium_trial_used is not true or s.premium_trial_started_at is null
    or s.premium_trial_ends_at is null or s.premium_trial_ends_at <= t or t < s.premium_trial_started_at
    or t > s.premium_trial_started_at + interval '7 days'
    or (s.subscription_tier = 'premium' and s.subscription_status in ('active','trialing','past_due')) then
    return jsonb_build_object('eligible', false);
  end if;
  if not exists (select 1 from public.lesson_sets where id = p_lesson_id and user_id = p_user_id)
     or not exists (select 1 from public.cards where lesson_set_id = p_lesson_id) then
    raise exception 'Saved lesson not found';
  end if;
  insert into public.classendo_activation_progress(user_id, lesson_id, first_used_at)
    values (p_user_id, p_lesson_id, t) on conflict (user_id) do nothing;
  select * into p from public.classendo_activation_progress where user_id = p_user_id for update;
  insert into public.classendo_activation_lesson_uses(user_id, lesson_id, first_used_at)
    values (p_user_id, p_lesson_id, t) on conflict (user_id, lesson_id) do nothing;
  select first_used_at into first_use from public.classendo_activation_lesson_uses
    where user_id = p_user_id and lesson_id = p_lesson_id;
  if (first_use at time zone 'UTC')::date < (t at time zone 'UTC')::date and p.rewarded_at is null then
    update public.classendo_activation_progress set reused_at = t, rewarded_at = t,
      original_trial_end = s.premium_trial_ends_at, extended_trial_end = s.premium_trial_ends_at + interval '7 days'
      where user_id = p_user_id;
    update public.user_subscriptions set premium_trial_ends_at = s.premium_trial_ends_at + interval '7 days', updated_at = t
      where user_id = p_user_id;
  end if;
  return jsonb_build_object('eligible', true);
end; $$;

-- Phase 3 revision. Staging only; production requires separate approval.

create table public.classendo_activation_milestones (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_lesson_at timestamptz,
  classroom_at timestamptz,
  game_at timestamptz,
  worksheet_at timestamptz,
  second_lesson_at timestamptz,
  return_at timestamptz
);
alter table public.classendo_activation_milestones enable row level security;
revoke all on public.classendo_activation_milestones from public, anon, authenticated;
grant select, insert, update on public.classendo_activation_milestones to service_role;
create table public.classendo_activation_lesson_saves (
 user_id uuid not null references auth.users(id) on delete cascade,
 lesson_id uuid not null,
 recorded_at timestamptz not null default now(),
 primary key(user_id, lesson_id)
);
alter table public.classendo_activation_lesson_saves enable row level security;
revoke all on public.classendo_activation_lesson_saves from public, anon, authenticated;
grant select, insert on public.classendo_activation_lesson_saves to service_role;

-- The old constraint only permitted adding seven days to the previous expiry.
-- Preserve existing rewards and also permit seven days from completion after expiry.
do $migration$
declare constraint_name text;
begin
 select c.conname into strict constraint_name from pg_constraint c
 where c.conrelid='public.classendo_activation_progress'::regclass and c.contype='c'
 and pg_get_constraintdef(c.oid) like '%extended_trial_end%original_trial_end%';
 execute format('alter table public.classendo_activation_progress drop constraint %I', constraint_name);
end $migration$;
alter table public.classendo_activation_progress add constraint classendo_activation_reward_interval_check
check ((rewarded_at is null and original_trial_end is null and extended_trial_end is null)
 or (rewarded_at is not null and original_trial_end is not null and extended_trial_end is not null
 and extended_trial_end = greatest(original_trial_end, rewarded_at) + interval '7 days'));

create function public.classendo_sync_activation(p_user_id uuid, p_kind text default null, p_lesson_id uuid default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.user_subscriptions%rowtype; p public.classendo_activation_progress%rowtype;
 m public.classendo_activation_milestones%rowtype; t timestamptz:=now(); first_use timestamptz;
 lesson_count integer; has_worksheet boolean; new_end timestamptz;
begin
 if p_user_id is null or (p_kind is not null and p_kind not in ('classroom','game','worksheet')) then raise exception 'Invalid activation request'; end if;
 select * into s from public.user_subscriptions where user_id=p_user_id for update;
 if not found then return jsonb_build_object('eligible',false); end if;
 insert into public.classendo_activation_milestones(user_id) values(p_user_id) on conflict(user_id) do nothing;
 insert into public.classendo_activation_lesson_saves(user_id,lesson_id)
   select p_user_id,id from public.lesson_sets where user_id=p_user_id on conflict(user_id,lesson_id) do nothing;
 select count(*) into lesson_count from public.classendo_activation_lesson_saves where user_id=p_user_id;
 select exists(select 1 from public.worksheets where user_id=p_user_id) into has_worksheet;
 update public.classendo_activation_milestones set
   first_lesson_at=case when lesson_count>=1 then coalesce(first_lesson_at,t) else first_lesson_at end,
   second_lesson_at=case when lesson_count>=2 then coalesce(second_lesson_at,t) else second_lesson_at end,
   worksheet_at=case when has_worksheet then coalesce(worksheet_at,t) else worksheet_at end
 where user_id=p_user_id;
 select * into p from public.classendo_activation_progress where user_id=p_user_id for update;
 if found and p.reused_at is not null then
   update public.classendo_activation_milestones set return_at=coalesce(return_at,p.reused_at) where user_id=p_user_id;
 end if;
 if p_kind = 'worksheet' then
   update public.classendo_activation_milestones set worksheet_at=coalesce(worksheet_at,t) where user_id=p_user_id;
 elsif p_kind is not null then
   if p_lesson_id is null or not exists(select 1 from public.lesson_sets where id=p_lesson_id and user_id=p_user_id)
     or not exists(select 1 from public.cards where lesson_set_id=p_lesson_id) then raise exception 'Saved lesson not found'; end if;
   insert into public.classendo_activation_progress(user_id,lesson_id,first_used_at)
     values(p_user_id,p_lesson_id,t) on conflict(user_id) do nothing;
   insert into public.classendo_activation_lesson_uses(user_id,lesson_id,first_used_at)
     values(p_user_id,p_lesson_id,t) on conflict(user_id,lesson_id) do nothing;
   select first_used_at into first_use from public.classendo_activation_lesson_uses
     where user_id=p_user_id and lesson_id=p_lesson_id;
   update public.classendo_activation_milestones set
      classroom_at=case when p_kind='classroom' then coalesce(classroom_at,t) else classroom_at end,
      game_at=case when p_kind='game' then coalesce(game_at,t) else game_at end,
      return_at=case when (first_use at time zone 'UTC')::date < (t at time zone 'UTC')::date
                     then coalesce(return_at,t) else return_at end
   where user_id=p_user_id;
 end if;
 select * into m from public.classendo_activation_milestones where user_id=p_user_id;
 select * into p from public.classendo_activation_progress where user_id=p_user_id for update;
 if m.first_lesson_at is not null and m.second_lesson_at is not null and m.classroom_at is not null
    and m.game_at is not null and m.worksheet_at is not null and m.return_at is not null
    and p.user_id is not null and p.rewarded_at is null and s.premium_trial_used is true
    and s.premium_trial_started_at is not null and s.premium_trial_ends_at is not null
    and not (coalesce(s.subscription_tier,'free')='premium' and coalesce(s.subscription_status,'free') in ('active','trialing','past_due')) then
   new_end:=greatest(s.premium_trial_ends_at,t)+interval '7 days';
   update public.classendo_activation_progress set reused_at=coalesce(reused_at,m.return_at), rewarded_at=t,
     original_trial_end=s.premium_trial_ends_at,extended_trial_end=new_end where user_id=p_user_id;
   update public.user_subscriptions set premium_trial_ends_at=new_end,premium_trial_expiry_seen_at=null,updated_at=t where user_id=p_user_id;
 end if;
 return jsonb_build_object('ok',true);
end; $$;
revoke all on function public.classendo_sync_activation(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.classendo_sync_activation(uuid,text,uuid) to service_role;
-- Stop the old three-step logic from issuing a reward during rollout.
create or replace function public.classendo_record_activation_use(p_user_id uuid,p_lesson_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin return public.classendo_sync_activation(p_user_id,null,null); end; $$;

do $verify$
declare n text;
begin
 foreach n in array array['classendo_activation_progress','classendo_activation_lesson_uses','classendo_activation_milestones','classendo_activation_lesson_saves'] loop
  if not exists(select 1 from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='public' and c.relname=n and c.relrowsecurity) then raise exception 'RLS missing: %',n; end if;
  if not has_table_privilege('service_role','public.'||n,'SELECT') or not has_table_privilege('service_role','public.'||n,'INSERT') then raise exception 'Missing service access: %',n; end if;
  if has_table_privilege('anon','public.'||n,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated','public.'||n,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'Unexpected table access: %',n; end if;
 end loop;
 if not has_table_privilege('service_role','public.classendo_activation_progress','UPDATE') or not has_table_privilege('service_role','public.classendo_activation_milestones','UPDATE') then raise exception 'Missing service update access'; end if;
 if not has_function_privilege('service_role','public.classendo_sync_activation(uuid,text,uuid)','EXECUTE') or has_function_privilege('anon','public.classendo_sync_activation(uuid,text,uuid)','EXECUTE') or has_function_privilege('authenticated','public.classendo_sync_activation(uuid,text,uuid)','EXECUTE') then raise exception 'Unexpected activation function privileges'; end if;
 if not has_function_privilege('service_role','public.classendo_record_activation_use(uuid,uuid)','EXECUTE') or has_function_privilege('anon','public.classendo_record_activation_use(uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','public.classendo_record_activation_use(uuid,uuid)','EXECUTE') then raise exception 'Unexpected compatibility function privileges'; end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.user_subscriptions'::regclass and tgname='prevent_welcome_trial_reset_on_subscriptions' and tgenabled='O') then raise exception 'Trial guard not active'; end if;
end $verify$;
commit;
