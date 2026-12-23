-- Read-only checks. Confirm the target project independently before connecting.
SELECT c.relname, c.relrowsecurity,
       has_table_privilege('anon',c.oid,'SELECT') AS anon_can_read,
       has_table_privilege('authenticated',c.oid,'SELECT') AS account_can_read,
       has_table_privilege('service_role',c.oid,'SELECT') AS service_can_read
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relname IN ('flashcard_learning_votes','flashcard_learning_outcomes','flashcard_learning_pending_outcomes','flashcard_learning_actor_limits','flashcard_learning_global_limits','flashcard_learning_actor_state')
ORDER BY c.relname;
SELECT p.proname, p.prosecdef,
       has_function_privilege('anon',p.oid,'EXECUTE') AS anon_can_execute,
       has_function_privilege('authenticated',p.oid,'EXECUTE') AS account_can_execute,
       has_function_privilege('service_role',p.oid,'EXECUTE') AS service_can_execute
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN ('flashcard_learning_finalize','flashcard_learning_qualify','flashcard_learning_record','flashcard_learning_snapshot','flashcard_learning_withdraw','flashcard_learning_expire')
ORDER BY p.proname;
