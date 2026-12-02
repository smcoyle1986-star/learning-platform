-- STAGING ONLY. Paginated, service-role-only account event union.
begin;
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
