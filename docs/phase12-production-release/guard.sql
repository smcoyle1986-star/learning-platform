-- Catalog-only preflight. Used again inside the migration transaction.
DO $check$
DECLARE missing text;
BEGIN
  IF current_database() <> 'postgres' OR current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Unexpected database or role';
  END IF;
  IF current_setting('server_version_num')::integer / 10000 <> 17 THEN
    RAISE EXCEPTION 'Unexpected PostgreSQL major version';
  END IF;
  IF to_regclass('public.lesson_sets') IS NULL OR to_regclass('public.cards') IS NULL THEN
    RAISE EXCEPTION 'Required lesson tables are missing';
  END IF;
  SELECT string_agg(v.tbl || '.' || v.col, ', ') INTO missing
  FROM (VALUES ('lesson_sets','id'),('lesson_sets','user_id'),('lesson_sets','name'),('lesson_sets','is_public'),('lesson_sets','last_used'),('cards','lesson_set_id'),('cards','front'),('cards','back'),('cards','creator_image_id'),('cards','content_type'),('cards','position')) v(tbl,col)
  WHERE NOT EXISTS (SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=v.tbl AND a.attname=v.col AND a.attnum>0 AND NOT a.attisdropped);
  IF missing IS NOT NULL THEN RAISE EXCEPTION 'Missing expected columns: %', missing; END IF;
  IF to_regprocedure('public.save_lesson_atomic(uuid,uuid,text,boolean,jsonb)') IS NOT NULL THEN
    RAISE EXCEPTION 'Atomic save function already exists; do not overwrite';
  END IF;
  IF NOT has_schema_privilege(current_user,'public','CREATE') OR NOT has_schema_privilege('service_role','public','USAGE') OR NOT has_table_privilege('service_role','public.lesson_sets','SELECT') OR NOT has_table_privilege('service_role','public.lesson_sets','INSERT') OR NOT has_table_privilege('service_role','public.lesson_sets','UPDATE') OR NOT has_table_privilege('service_role','public.cards','SELECT') OR NOT has_table_privilege('service_role','public.cards','INSERT') OR NOT has_table_privilege('service_role','public.cards','DELETE') THEN
    RAISE EXCEPTION 'Required function creator or service-role privileges are missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role' AND rolbypassrls) THEN
    RAISE EXCEPTION 'Service role does not have expected row-security bypass';
  END IF;
END
$check$;
