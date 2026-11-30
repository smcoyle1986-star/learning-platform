-- REVIEW DRAFT ONLY: do not apply without explicit approval.
-- The application service must authenticate the user and enforce billing,
-- verification and creator-image permissions before calling this function.
create or replace function public.save_lesson_atomic(
  p_user_id uuid, p_lesson_id uuid, p_name text, p_is_public boolean, p_cards jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare v_id uuid;
begin
  if p_user_id is null or nullif(btrim(p_name), '') is null or jsonb_typeof(p_cards) is distinct from 'array' then
    raise exception 'Invalid lesson save input' using errcode = '22023';
  end if;
  if p_lesson_id is null then
    insert into public.lesson_sets(user_id, name, is_public, last_used)
    values (p_user_id, btrim(p_name), coalesce(p_is_public, false), now())
    returning id into v_id;
  else
    update public.lesson_sets set name = btrim(p_name), is_public = coalesce(p_is_public, false), last_used = now()
    where id = p_lesson_id and user_id = p_user_id returning id into v_id;
    if v_id is null then raise exception 'Lesson not found or does not belong to this account' using errcode = 'P0002'; end if;
  end if;
  delete from public.cards where lesson_set_id = v_id;
  insert into public.cards(lesson_set_id, front, back, creator_image_id, content_type, position)
  select v_id, value->>'front', value->>'back', nullif(value->>'creator_image_id', '')::uuid,
         value->>'content_type', (ordinality - 1)::integer
  from jsonb_array_elements(p_cards) with ordinality as cards(value, ordinality);
  return v_id;
end;
$$;
revoke all on function public.save_lesson_atomic(uuid, uuid, text, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.save_lesson_atomic(uuid, uuid, text, boolean, jsonb) to service_role;
