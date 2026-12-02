-- Phase 5I proposal: NOT APPLIED. Verify production target and prerequisites separately.
-- Run as a single transaction with ON_ERROR_STOP; any failure rolls everything back.
begin;
do $$ begin
  if to_regclass('public.classendo_product_coverage') is not null
     or to_regclass('public.classendo_product_observations') is not null
     or to_regprocedure('public.classendo_admin_directory(text,text,text,text,text,text,text,text,text,integer,integer)') is not null
     or to_regprocedure('public.classendo_admin_profile_events(uuid,text,integer,integer)') is not null then
    raise exception 'Phase 5 objects already exist: stop and review';
  end if;
end $$;
-- Source: docs/phase5f/staging-product-outcomes.sql
create table public.classendo_product_coverage (
  id boolean primary key default true check (id),
  recorded_from timestamptz not null default now()
);
alter table public.classendo_product_coverage enable row level security;
revoke all on public.classendo_product_coverage from public, anon, authenticated;
grant select on public.classendo_product_coverage to service_role;
insert into public.classendo_product_coverage(id) values (true);

create table public.classendo_product_observations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('classroom', 'game', 'worksheet')),
  resource_id uuid,
  resource_key text,
  access_at_event text not null,
  occurred_at timestamptz not null default now(),
  kst_day date generated always as ((occurred_at at time zone 'Asia/Seoul')::date) stored,
  constraint product_observation_resource check ((kind = 'worksheet' and resource_id is null) or (kind <> 'worksheet' and resource_id is not null)),
  constraint product_observation_resource_key check (resource_key is null or length(resource_key) <= 80),
  constraint product_observation_access check (access_at_event in ('basic','welcome_trial','premium','past_due','cancelled'))
);
create unique index product_observation_daily_identity on public.classendo_product_observations
  (user_id, kind, coalesce(resource_id,'00000000-0000-0000-0000-000000000000'::uuid), coalesce(resource_key,''), kst_day);
create index product_observation_occurred on public.classendo_product_observations (occurred_at, user_id);
alter table public.classendo_product_observations enable row level security;
revoke all on public.classendo_product_observations from public, anon, authenticated;
grant select, insert on public.classendo_product_observations to service_role;
comment on table public.classendo_product_observations is 'Consented, server-validated interaction observations, deduplicated per user, tool, resource and KST day; no teaching content.';

-- Source: docs/phase5f/staging-worksheet-observations.sql
alter table public.classendo_product_observations drop constraint product_observation_resource;
alter table public.classendo_product_observations add constraint product_observation_resource
  check (kind = 'worksheet' or resource_id is not null);

-- Source: docs/phase5f/staging-worksheet-pdf-events.sql
do $$
declare existing_expression text;
begin
  select pg_get_expr(conbin,conrelid) into existing_expression from pg_constraint
    where conrelid='public.analytics_events'::regclass and conname='analytics_events_type_check';
  if existing_expression is null or position('worksheet_saved' in existing_expression)=0
     or position('worksheet_pdf_exported' in existing_expression)>0 then
    raise exception 'Unexpected analytics type constraint';
  end if;
  alter table public.analytics_events drop constraint analytics_events_type_check;
  execute format('alter table public.analytics_events add constraint analytics_events_type_check check ((%s) or event_type = %L)',existing_expression,'worksheet_pdf_exported');
end $$;

-- Source: docs/phase5f/staging-classroom-interaction.sql
do $$ declare e text; begin
  select pg_get_expr(conbin,conrelid) into e from pg_constraint
    where conrelid='public.analytics_events'::regclass and conname='analytics_events_type_check';
  if e is null or position('worksheet_saved' in e)=0 or position('classroom_interaction' in e)>0 then
    raise exception 'Unexpected analytics type constraint';
  end if;
  alter table public.analytics_events drop constraint analytics_events_type_check;
  execute format('alter table public.analytics_events add constraint analytics_events_type_check check ((%s) or event_type = %L)',e,'classroom_interaction');
end $$;

-- Source: docs/phase5f/staging-lesson-plan-pdf.sql
do $$ declare e text; begin
  select pg_get_expr(conbin,conrelid) into e from pg_constraint
    where conrelid='public.analytics_events'::regclass and conname='analytics_events_type_check';
  if e is null or position('worksheet_saved' in e)=0 or position('lesson_plan_pdf_exported' in e)>0 then
    raise exception 'Unexpected analytics type constraint';
  end if;
  alter table public.analytics_events drop constraint analytics_events_type_check;
  execute format('alter table public.analytics_events add constraint analytics_events_type_check check ((%s) or event_type = %L)',e,'lesson_plan_pdf_exported');
end $$;

-- Source: docs/phase5f/staging-printable-pdf.sql
do $$ declare e text; begin
  select pg_get_expr(conbin,conrelid) into e from pg_constraint
    where conrelid='public.analytics_events'::regclass and conname='analytics_events_type_check';
  if e is null or position('worksheet_saved' in e)=0 or position('printable_pdf_exported' in e)>0 then
    raise exception 'Unexpected analytics type constraint';
  end if;
  alter table public.analytics_events drop constraint analytics_events_type_check;
  execute format('alter table public.analytics_events add constraint analytics_events_type_check check ((%s) or event_type = %L)',e,'printable_pdf_exported');
end $$;

-- Source: docs/phase5h/staging-directory.sql
create or replace function public.classendo_admin_directory(
  p_search text default '', p_role text default 'all', p_tier text default 'all',
  p_status text default 'all', p_country text default '', p_user_type text default '',
  p_provider text default 'all', p_segment text default 'all', p_sort text default 'newest',
  p_size integer default 25, p_offset integer default 0
) returns jsonb language sql stable security definer set search_path = '' as $$
with base as (
 select u.id,u.email,u.created_at,u.last_sign_in_at,u.banned_until,p.username,p.display_name,p.avatar_url,p.user_type,p.country_region,
 coalesce(am.role,'user') account_role,us.subscription_tier,us.subscription_status,us.current_period_end,
 us.premium_trial_used,us.premium_trial_started_at,us.premium_trial_ends_at,
 (lower(coalesce(us.subscription_tier,'free'))='premium' and lower(coalesce(us.subscription_status,'')) in ('trialing','active','past_due')) has_stripe_premium,
 (aue.user_id is not null and aue.revoked_at is null and (aue.expires_at is null or aue.expires_at>now())) has_complimentary_premium,
 aue.expires_at complimentary_expires_at,coalesce(u.raw_app_meta_data->>'provider','unknown') provider,
 (us.premium_trial_used is true and us.premium_trial_started_at is not null and us.premium_trial_ends_at>now()) has_trial
 from auth.users u left join public.profiles p on p.id=u.id left join public.admin_memberships am on am.user_id=u.id
 left join public.user_subscriptions us on us.user_id=u.id left join public.admin_user_entitlements aue on aue.user_id=u.id
), filtered as (
 select *,case when has_stripe_premium or has_complimentary_premium or has_trial then 'premium' else 'free' end effective_tier,
 case when banned_until>now() then 'suspended' when has_stripe_premium then lower(coalesce(subscription_status,'active'))
 when has_complimentary_premium then 'complimentary' when has_trial then 'welcome_trial' else 'free' end effective_status
 from base b where
 (coalesce(trim(p_search),'')='' or lower(coalesce(email,'')) like '%'||lower(trim(p_search))||'%' or lower(coalesce(username,'')) like '%'||lower(trim(p_search))||'%' or lower(coalesce(display_name,'')) like '%'||lower(trim(p_search))||'%')
 and (p_role='all' or account_role=p_role)
 and (coalesce(trim(p_country),'')='' or lower(coalesce(country_region,''))=lower(trim(p_country)))
 and (coalesce(trim(p_user_type),'')='' or lower(coalesce(user_type,''))=lower(trim(p_user_type)))
 and (p_provider='all' or provider=p_provider)
 and (p_segment='all' or (p_segment='recent' and created_at>=now()-interval '30 days')
 or (p_segment='trial_expiring' and has_trial and premium_trial_ends_at<=now()+interval '7 days')
 or (p_segment='observed_engaged' and (select count(distinct o.kst_day) from public.classendo_product_observations o where o.user_id=b.id and o.occurred_at>=now()-interval '30 days' and o.resource_id is not null)>=4)
 or (p_segment='observed_core' and exists(select 1 from public.classendo_product_observations o join public.analytics_events e on e.user_id=o.user_id and e.item_key=o.resource_id::text and e.event_type='lesson_set_created' and e.created_at<=o.occurred_at where o.user_id=b.id and o.kind in ('classroom','game')))
 or (p_segment='observed_expired_trial' and premium_trial_used is true and premium_trial_ends_at<=now() and exists(select 1 from public.classendo_product_observations o where o.user_id=b.id and o.occurred_at>=now()-interval '30 days' and o.resource_id is not null)))
), qualified as (
 select * from filtered where (p_tier='all' or effective_tier=p_tier) and (p_status='all' or effective_status=p_status or (p_status='stripe' and has_stripe_premium))
), paged as (
 select * from qualified order by
 case when p_sort='oldest' then created_at end asc,
 case when p_sort='name' then lower(coalesce(username,display_name,email,'')) end asc,
 case when p_sort='last_sign_in' then last_sign_in_at end desc nulls last,
 case when p_sort not in ('oldest','name','last_sign_in') then created_at end desc,id
 limit least(greatest(coalesce(p_size,25),1),100) offset greatest(coalesce(p_offset,0),0)
)
select jsonb_build_object('users',coalesce((select jsonb_agg(to_jsonb(paged) order by
 case when p_sort='oldest' then created_at end asc,
 case when p_sort='name' then lower(coalesce(username,display_name,email,'')) end asc,
 case when p_sort='last_sign_in' then last_sign_in_at end desc nulls last,
 case when p_sort not in ('oldest','name','last_sign_in') then created_at end desc,id) from paged),'[]'::jsonb),'total',(select count(*) from qualified),'limit',least(greatest(coalesce(p_size,25),1),100),'offset',greatest(coalesce(p_offset,0),0));
$$;
revoke all on function public.classendo_admin_directory(text,text,text,text,text,text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.classendo_admin_directory(text,text,text,text,text,text,text,text,text,integer,integer) to service_role;

-- Source: docs/phase5h/staging-profile-events.sql
create or replace function public.classendo_admin_profile_events(p_user uuid,p_level text default 'key',p_size integer default 25,p_offset integer default 0) returns jsonb language sql stable security definer set search_path='' as $$
with events as (
 select 'lifecycle:'||id::text id,event_type title,created_at,'lifecycle' source from public.analytics_lifecycle_events where user_id=p_user
 union all select 'platform:'||id::text,event_type,created_at,'platform' from public.analytics_events where user_id=p_user and (p_level='all' or event_type in ('lesson_set_created','lesson_set_saved','worksheet_saved','classroom_interaction','worksheet_pdf_exported'))
 union all select 'game:'||id::text,event_type,created_at,'game' from public.free_game_events where user_id=p_user and (p_level='all' or event_type='meaningful_interaction')
 union all select 'launch:'||id::text,'game_started',created_at,'game' from public.game_play_events where user_id=p_user and p_level='all'
), filtered as (
 select * from events where p_level<>'key' or source='lifecycle' or title in ('lesson_set_created','worksheet_saved')
), page as (
 select * from filtered order by created_at desc,id desc limit least(greatest(coalesce(p_size,25),1),100) offset greatest(coalesce(p_offset,0),0)
)
select jsonb_build_object('events',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc) from page),'[]'::jsonb),'total',(select count(*) from filtered));
$$;
revoke all on function public.classendo_admin_profile_events(uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function public.classendo_admin_profile_events(uuid,text,integer,integer) to service_role;
commit;
