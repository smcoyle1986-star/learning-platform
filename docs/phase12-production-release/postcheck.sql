DO $check$
DECLARE f oid := to_regprocedure('public.save_lesson_atomic(uuid,uuid,text,boolean,jsonb)');
BEGIN
  IF f IS NULL OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=f AND NOT prosecdef AND proowner=(SELECT oid FROM pg_roles WHERE rolname=current_user) AND proconfig @> ARRAY['search_path=""']) THEN
    RAISE EXCEPTION 'Unexpected function owner or security settings';
  END IF;
  IF has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('authenticated',f,'EXECUTE') OR NOT has_function_privilege('service_role',f,'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected function execution privileges';
  END IF;
END
$check$;
