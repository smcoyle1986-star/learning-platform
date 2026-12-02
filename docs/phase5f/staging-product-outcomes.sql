-- Phase 5F additive reporting ledger. STAGING ONLY until independently approved.
-- Does not change reward, account, billing, auth or existing event rules.
begin;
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
commit;
