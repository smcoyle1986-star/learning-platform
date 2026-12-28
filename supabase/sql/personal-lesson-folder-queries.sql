begin;
create function public.dashboard_folder_summary(p_user_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
  'folders',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'count',
    (select count(*) from public.lesson_folder_assignments a join public.lesson_sets l on l.id=a.lesson_id and l.user_id=a.user_id
      where a.user_id=p_user_id and a.folder_id=f.id and l.archived_at is null and l.deleted_at is null)) order by lower(f.name))
   from public.lesson_folders f where f.user_id=p_user_id),'[]'::jsonb),
  'favorites',(select count(*) from public.lesson_sets where user_id=p_user_id and is_favorite and archived_at is null and deleted_at is null),
  'unfiled',(select count(*) from public.lesson_sets l where l.user_id=p_user_id and l.archived_at is null and l.deleted_at is null
    and not exists(select 1 from public.lesson_folder_assignments a where a.user_id=p_user_id and a.lesson_id=l.id))
 );
$$;
create function public.dashboard_scoped_lessons(
 p_user_id uuid,p_scope text,p_folder_id uuid,p_search text,p_filter text,p_sort text,p_page integer,p_size integer
) returns jsonb language sql stable security invoker set search_path='' as $$
 with candidates as (
  select l.* from public.lesson_sets l
  where l.user_id=p_user_id and l.deleted_at is null
   and (case when p_filter='archive' then l.archived_at is not null else l.archived_at is null end)
   and (case p_scope
     when 'unfiled' then not exists(select 1 from public.lesson_folder_assignments a where a.user_id=p_user_id and a.lesson_id=l.id)
     when 'folder' then exists(select 1 from public.lesson_folder_assignments a where a.user_id=p_user_id and a.lesson_id=l.id and a.folder_id=p_folder_id)
     when 'favorites' then l.is_favorite
     when 'recent' then l.last_used is not null
     else true end)
   and (p_filter<>'public' or l.is_public)
   and (p_filter<>'private' or not l.is_public)
   and (p_filter<>'favorites' or l.is_favorite)
   and (p_filter<>'locked' or l.id in (select lesson_id from public.dashboard_locked_lesson_ids(p_user_id)))
   and (coalesce(p_search,'')='' or strpos(lower(l.name),lower(p_search))>0 or exists(
    select 1 from public.cards c where c.lesson_set_id=l.id and strpos(lower(coalesce(c.front,'')),lower(p_search))>0))
 ), ranked as (
  select c.*,case when p_sort='cards' then (select count(*) from public.cards k where k.lesson_set_id=c.id) else 0 end as n
  from candidates c
 ), page as (
  select * from ranked order by
   case when p_sort='name' then lower(name) end asc nulls last,
   case when p_sort='oldest' then created_at end asc nulls last,
   case when p_sort='newest' then created_at end desc nulls last,
   case when p_sort='popular' then use_count end desc nulls last,
   case when p_sort='cards' then n end desc nulls last,
   case when p_sort not in ('name','oldest','newest','popular','cards') then last_used end desc nulls last, id
  limit greatest(1,least(p_size,36)) offset (greatest(1,p_page)-1)*greatest(1,least(p_size,36))
 )
 select jsonb_build_object('total',(select count(*) from candidates),
  'items',coalesce((select jsonb_agg(to_jsonb(page)) from page),'[]'::jsonb))
$$;
revoke all on function public.dashboard_folder_summary(uuid) from public,anon,authenticated;
revoke all on function public.dashboard_scoped_lessons(uuid,text,uuid,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.dashboard_folder_summary(uuid) to service_role;
grant execute on function public.dashboard_scoped_lessons(uuid,text,uuid,text,text,text,integer,integer) to service_role;
commit;
