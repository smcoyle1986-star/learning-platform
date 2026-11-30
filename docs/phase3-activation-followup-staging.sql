-- Staging follow-up: remember first use for each saved lesson without deleting progress.
begin;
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
commit;
