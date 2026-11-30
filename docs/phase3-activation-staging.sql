-- Phase 3: reviewed candidate; apply to staging only until separate production approval.
begin;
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
commit;
