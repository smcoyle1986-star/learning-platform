-- Additive, backward-compatible personal lesson organisation.
begin;
create unique index if not exists lesson_sets_owner_id_unique on public.lesson_sets(user_id,id);

create table public.lesson_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80 and name=btrim(name)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id)
);
create unique index lesson_folders_owner_name_unique on public.lesson_folders(user_id,lower(name));
create table public.lesson_folder_assignments (
  lesson_id uuid primary key,
  user_id uuid not null,
  folder_id uuid not null,
  foreign key(user_id,lesson_id) references public.lesson_sets(user_id,id) on delete cascade,
  foreign key(user_id,folder_id) references public.lesson_folders(user_id,id) on delete cascade
);
create index lesson_folder_assignments_owner_folder on public.lesson_folder_assignments(user_id,folder_id,lesson_id);
alter table public.lesson_folders enable row level security;
alter table public.lesson_folder_assignments enable row level security;
revoke all on public.lesson_folders,public.lesson_folder_assignments from public,anon,authenticated;
grant select,insert,update,delete on public.lesson_folders,public.lesson_folder_assignments to service_role;
-- Access through authenticated server routes only. RLS also prevents accidental exposure
-- if table grants are extended later.
create policy lesson_folders_owner on public.lesson_folders for all to authenticated
 using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy lesson_folder_assignments_owner on public.lesson_folder_assignments for all to authenticated
 using (user_id=auth.uid()) with check (user_id=auth.uid());

create function public.set_lesson_folder(p_user_id uuid,p_lesson_id uuid,p_folder_id uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
  perform 1 from public.lesson_sets where id=p_lesson_id and user_id=p_user_id for update;
  if not found then raise exception 'Lesson not found' using errcode='P0002'; end if;
  if p_folder_id is null then
    delete from public.lesson_folder_assignments where lesson_id=p_lesson_id and user_id=p_user_id;
  else
    perform 1 from public.lesson_folders where id=p_folder_id and user_id=p_user_id for key share;
    if not found then raise exception 'Folder not found' using errcode='P0002'; end if;
    insert into public.lesson_folder_assignments(lesson_id,user_id,folder_id)
    values(p_lesson_id,p_user_id,p_folder_id)
    on conflict(lesson_id) do update set folder_id=excluded.folder_id
    where lesson_folder_assignments.user_id=p_user_id;
  end if;
end $$;

create function public.save_lesson_with_folder(
 p_user_id uuid,p_lesson_id uuid,p_name text,p_is_public boolean,p_cards jsonb,
 p_change_folder boolean,p_folder_id uuid
) returns uuid language plpgsql security invoker set search_path='' as $$
declare saved_id uuid;
begin
  saved_id:=public.save_lesson_atomic(p_user_id,p_lesson_id,p_name,p_is_public,p_cards);
  if p_change_folder then perform public.set_lesson_folder(p_user_id,saved_id,p_folder_id); end if;
  return saved_id;
end $$;
revoke all on function public.set_lesson_folder(uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.save_lesson_with_folder(uuid,uuid,text,boolean,jsonb,boolean,uuid) from public,anon,authenticated;
grant execute on function public.set_lesson_folder(uuid,uuid,uuid) to service_role;
grant execute on function public.save_lesson_with_folder(uuid,uuid,text,boolean,jsonb,boolean,uuid) to service_role;
commit;
