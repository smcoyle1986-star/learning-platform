-- Preserve the existing copy's folder when deduplication returns an existing set.
begin;
create function public.copy_community_lesson_to_folder(p_original_set uuid,p_folder_id uuid)
returns table(lesson_set_id uuid,outcome text)
language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); copied_id uuid; copy_outcome text;
begin
 if actor is null then raise exception 'Sign in to copy a lesson' using errcode='28000'; end if;
 if p_folder_id is not null then
  perform 1 from public.lesson_folders where id=p_folder_id and user_id=actor for key share;
  if not found then raise exception 'Folder not found' using errcode='P0002'; end if;
 end if;
 select c.lesson_set_id,c.outcome into copied_id,copy_outcome from public.copy_lesson_set_once(p_original_set) c;
 if copy_outcome='copied' and p_folder_id is not null then
  perform public.set_lesson_folder(actor,copied_id,p_folder_id);
 end if;
 return query select copied_id,copy_outcome;
end $$;
revoke all on function public.copy_community_lesson_to_folder(uuid,uuid) from public,anon;
grant execute on function public.copy_community_lesson_to_folder(uuid,uuid) to authenticated;
commit;
