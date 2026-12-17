create table if not exists public.resource_classes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  levels jsonb not null check (jsonb_typeof(levels) = 'object'),
  progress jsonb not null default '{}' check (jsonb_typeof(progress) = 'object'),
  archived boolean not null default false,
  revision integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists resource_classes_owner on public.resource_classes (user_id, created_at);
alter table public.resource_classes enable row level security;
revoke all on public.resource_classes from public, anon, authenticated;
grant select, insert, update on public.resource_classes to service_role;
