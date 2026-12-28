-- Run against an isolated database with the minimal fixture and migrations installed.
-- All test rows are rolled back.
begin;
do $$
declare
 a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
 la uuid := gen_random_uuid(); lb uuid := gen_random_uuid();
 fa uuid := gen_random_uuid(); fb uuid := gen_random_uuid();
 result jsonb;
begin
 insert into auth.users(id) values(a),(b);
 insert into public.lesson_sets(id,user_id,name,is_favorite,last_used) values
  (la,a,'Animals',true,now()),(lb,b,'Private B',true,now());
 insert into public.lesson_folders(id,user_id,name) values(fa,a,'First'),(fb,b,'Second');
 perform public.set_lesson_folder(a,la,fa);
 begin
  perform public.set_lesson_folder(a,la,fb);
  raise exception 'Cross-account folder accepted';
 exception when no_data_found then null; end;
 begin
  perform public.set_lesson_folder(a,lb,fa);
  raise exception 'Cross-account lesson accepted';
 exception when no_data_found then null; end;
 begin
  insert into public.lesson_folders(user_id,name) values(a,'FIRST');
  raise exception 'Duplicate folder accepted';
 exception when unique_violation then null; end;
 begin
  insert into public.lesson_folder_assignments(lesson_id,user_id,folder_id) values(lb,a,fa);
  raise exception 'Forged assignment accepted';
 exception when foreign_key_violation then null; end;
 result:=public.dashboard_folder_summary(a);
 if (result->>'favorites')::int<>1 or (result->'folders'->0->>'count')::int<>1 then raise exception 'Incorrect counts'; end if;
 result:=public.dashboard_scoped_lessons(a,'unfiled',null,'','all','recent',1,12);
 if (result->>'total')::int<>0 then raise exception 'Filed lesson appeared in unfiled'; end if;
 result:=public.dashboard_scoped_lessons(a,'favorites',null,'','all','recent',1,12);
 if (result->>'total')::int<>1 then raise exception 'Incorrect favorites'; end if;
 update public.lesson_sets set is_favorite=false where id=la;
 result:=public.dashboard_scoped_lessons(a,'favorites',null,'','all','recent',1,12);
 if (result->>'total')::int<>0 or not exists(select 1 from public.lesson_folder_assignments where lesson_id=la and folder_id=fa) then raise exception 'Unfavorite moved lesson'; end if;
 delete from public.lesson_folders where id=fa;
 if not exists(select 1 from public.lesson_sets where id=la) or exists(select 1 from public.lesson_folder_assignments where lesson_id=la) then raise exception 'Folder deletion changed lesson'; end if;
 result:=public.dashboard_scoped_lessons(a,'unfiled',null,'','all','recent',1,12);
 if (result->>'total')::int<>1 then raise exception 'Unfiled lesson missing'; end if;
 if has_table_privilege('anon','public.lesson_folders','SELECT') or has_table_privilege('authenticated','public.lesson_folders','SELECT')
    or has_function_privilege('authenticated','public.set_lesson_folder(uuid,uuid,uuid)','EXECUTE')
 then raise exception 'Private grants exposed'; end if;
end $$;
rollback;
