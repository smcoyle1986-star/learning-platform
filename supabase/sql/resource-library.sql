begin;

create table if not exists public.resource_library_settings (
  singleton boolean primary key default true check (singleton),
  guest_limit integer check (guest_limit between 1 and 100)
);
insert into public.resource_library_settings (guest_limit) values (3) on conflict do nothing;

create table if not exists public.resource_guest_windows (
  guest_hash text primary key,
  resets_at timestamptz not null,
  resource_ids text[] not null default '{}'
);
create index if not exists resource_guest_windows_reset_idx on public.resource_guest_windows (resets_at);

create table if not exists public.resource_favourites (
  user_id uuid references auth.users on delete cascade,
  resource_id text,
  saved_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);
create index if not exists resource_favourites_recent_idx on public.resource_favourites (user_id, saved_at desc);

create table if not exists public.resource_recent_downloads (
  user_id uuid references auth.users on delete cascade,
  file_id text,
  resource_id text not null,
  requested_at timestamptz not null default now(),
  primary key (user_id, file_id)
);
create index if not exists resource_recent_downloads_recent_idx on public.resource_recent_downloads (user_id, requested_at desc);

create table if not exists public.resource_library_events (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in (
    'resource_download', 'allowance_warning', 'allowance_limit', 'registration',
    'premium_checkout_started', 'premium_checkout_completed'
  )),
  acquisition text not null check (acquisition in ('free_resources', 'platform')),
  event_key text unique,
  user_id uuid references auth.users on delete set null,
  resource_id text,
  file_id text,
  created_at timestamptz not null default now()
);
create index if not exists resource_library_events_report_idx on public.resource_library_events (event_type, acquisition, created_at desc);
create index if not exists resource_library_events_registration_idx on public.resource_library_events (user_id) where event_type = 'registration';

alter table public.resource_library_settings enable row level security;
alter table public.resource_guest_windows enable row level security;
alter table public.resource_favourites enable row level security;
alter table public.resource_recent_downloads enable row level security;
alter table public.resource_library_events enable row level security;
revoke all on public.resource_library_settings, public.resource_guest_windows, public.resource_favourites,
  public.resource_recent_downloads, public.resource_library_events from public, anon, authenticated;
grant select, insert, update, delete on public.resource_library_settings, public.resource_guest_windows,
  public.resource_favourites, public.resource_recent_downloads, public.resource_library_events to service_role;
grant usage on sequence public.resource_library_events_id_seq to service_role;

create or replace function public.record_resource_download(
  p_user_id uuid, p_guest_hash text, p_resource_id text, p_file_id text
) returns jsonb language plpgsql set search_path = '' as $$
declare
  current_time_at timestamptz := pg_catalog.now();
  cap integer;
  remaining integer;
  guest_window public.resource_guest_windows%rowtype;
  denied boolean := false;
  window_key text;
  allowance_event text;
  new_resource boolean := false;
begin
  if p_user_id is not null then
    insert into public.resource_recent_downloads (user_id, file_id, resource_id)
      values (p_user_id, p_file_id, p_resource_id)
      on conflict (user_id, file_id) do update set requested_at = excluded.requested_at;
  elsif p_guest_hash is not null then
    select guest_limit into cap from public.resource_library_settings where singleton;
    if cap is not null then
      -- The row lock serialises first uses and concurrent requests for the same browser.
      insert into public.resource_guest_windows (guest_hash, resets_at)
        values (p_guest_hash, current_time_at + interval '24 hours') on conflict do nothing;
      select * into guest_window from public.resource_guest_windows
        where guest_hash = p_guest_hash for update;
      if guest_window.resets_at <= current_time_at then
        guest_window.resets_at := current_time_at + interval '24 hours';
        guest_window.resource_ids := '{}';
      end if;
      if not (p_resource_id = any(guest_window.resource_ids)) then
        if cardinality(guest_window.resource_ids) >= cap then
          denied := true;
        else
          new_resource := true;
          guest_window.resource_ids := array_append(guest_window.resource_ids, p_resource_id);
          update public.resource_guest_windows set resets_at = guest_window.resets_at,
            resource_ids = guest_window.resource_ids where guest_hash = p_guest_hash;
        end if;
      end if;
      remaining := greatest(cap - cardinality(guest_window.resource_ids), 0);
      window_key := p_guest_hash || ':' || extract(epoch from guest_window.resets_at)::text;
      if denied then
        allowance_event := 'allowance_limit';
      elsif new_resource and remaining = 1 then
        allowance_event := 'allowance_warning';
      end if;
      if allowance_event is not null then
        insert into public.resource_library_events (event_type, acquisition, event_key, resource_id, file_id)
          values (allowance_event, 'free_resources', allowance_event || ':' || window_key, p_resource_id, p_file_id)
          on conflict (event_key) do nothing;
      end if;
    end if;
  end if;

  if not denied then
    insert into public.resource_library_events (event_type, acquisition, user_id, resource_id, file_id)
      values ('resource_download', 'free_resources', p_user_id, p_resource_id, p_file_id);
  end if;
  return jsonb_build_object('allowed', not denied, 'limit', cap, 'remaining', remaining,
    'resetsAt', guest_window.resets_at);
end;
$$;
revoke all on function public.record_resource_download(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.record_resource_download(uuid, text, text, text) to service_role;

commit;
