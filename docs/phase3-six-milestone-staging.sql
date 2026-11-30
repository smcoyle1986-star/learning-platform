-- Phase 3 revision. Staging only; production requires separate approval.
begin;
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
commit;
