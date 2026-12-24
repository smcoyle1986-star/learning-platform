-- Follow-up to the applied suggestion-learning migration. Review and approve per environment.
-- Fails closed if either installed function differs from the reviewed original.
BEGIN;
DO $guard$
BEGIN
  IF (SELECT p.prosrc FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.oid=to_regprocedure('public.flashcard_learning_snapshot()')) IS DISTINCT FROM $old_snapshot$
  WITH fresh AS (SELECT * FROM public.flashcard_learning_qualify(now()-interval '30 days',now(),NULL,NULL)),
  combined AS (
    SELECT f.original,f.suggested,f.verdict,f.accounts FROM fresh f
    UNION ALL
    SELECT h.original,h.suggested,h.verdict,0::bigint FROM public.flashcard_learning_outcomes h
    WHERE NOT EXISTS (SELECT 1 FROM fresh f WHERE f.original=h.original AND f.suggested=h.suggested)
  )
  SELECT c.original,c.suggested,c.verdict FROM combined c
  ORDER BY c.accounts DESC,c.original,c.suggested LIMIT 1000;
$old_snapshot$ OR
     (SELECT p.prosrc FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.oid=to_regprocedure('public.flashcard_learning_expire()')) IS DISTINCT FROM $old_expire$
DECLARE cohort record; outcome text; cohort_end timestamptz; last_vote timestamptz;
BEGIN
  -- Record/withdraw share this lock, so a concurrent withdrawal cannot be
  -- incorporated after it has succeeded. The rollup and deletion are atomic.
  PERFORM pg_advisory_xact_lock(hashtextextended('flashcard-learning-maintenance', 0));
  PERFORM public.flashcard_learning_finalize();
  FOR cohort IN SELECT original,suggested,min(created_at) AS first_vote
    FROM public.flashcard_learning_votes WHERE created_at <= now()-interval '30 days'
    GROUP BY original,suggested LOOP
    cohort_end := cohort.first_vote + interval '30 days';
    SELECT q.verdict INTO outcome FROM public.flashcard_learning_qualify(cohort.first_vote,cohort_end,cohort.original,cohort.suggested) q;
    IF outcome IS NOT NULL THEN
      SELECT max(v.created_at) INTO last_vote FROM public.flashcard_learning_votes v
        WHERE v.original=cohort.original AND v.suggested=cohort.suggested AND v.created_at BETWEEN cohort.first_vote AND cohort_end;
      INSERT INTO public.flashcard_learning_pending_outcomes AS p(original,suggested,verdict,evaluated_at,finalize_after)
        VALUES(cohort.original,cohort.suggested,outcome,now(),date_trunc('day',last_vote+interval '31 days'))
        ON CONFLICT(original,suggested) DO UPDATE SET verdict=excluded.verdict,evaluated_at=excluded.evaluated_at,finalize_after=excluded.finalize_after
        WHERE excluded.evaluated_at > p.evaluated_at;
    END IF;
    outcome := NULL;
  END LOOP;
  PERFORM public.flashcard_learning_finalize();
  DELETE FROM public.flashcard_learning_votes WHERE created_at <= now() - interval '30 days';
  DELETE FROM public.flashcard_learning_actor_state WHERE revoked_at <= now() - interval '31 days';
  DELETE FROM public.flashcard_learning_actor_limits WHERE day < (now() AT TIME ZONE 'UTC')::date - 1;
  DELETE FROM public.flashcard_learning_global_limits WHERE day < (now() AT TIME ZONE 'UTC')::date - 1;
END $old_expire$ THEN
    RAISE EXCEPTION 'Expected original learning functions are absent or changed';
  END IF;
END $guard$;
CREATE OR REPLACE FUNCTION public.flashcard_learning_snapshot()
RETURNS TABLE(original text, suggested text, verdict text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  WITH fresh AS (SELECT * FROM public.flashcard_learning_qualify(now()-interval '30 days',now(),NULL,NULL)),
  combined AS (
    SELECT f.original,f.suggested,f.verdict,f.accounts FROM fresh f
    UNION ALL
    SELECT h.original,h.suggested,h.verdict,0::bigint FROM public.flashcard_learning_outcomes h
    WHERE h.evaluated_at > now() - interval '12 months'
      AND NOT EXISTS (SELECT 1 FROM fresh f WHERE f.original=h.original AND f.suggested=h.suggested)
  )
  SELECT c.original,c.suggested,c.verdict FROM combined c
  ORDER BY c.accounts DESC,c.original,c.suggested LIMIT 1000;
$$;
CREATE OR REPLACE FUNCTION public.flashcard_learning_expire()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE cohort record; outcome text; cohort_end timestamptz; last_vote timestamptz;
BEGIN
  -- Record/withdraw share this lock, so a concurrent withdrawal cannot be
  -- incorporated after it has succeeded. The rollup and deletion are atomic.
  PERFORM pg_advisory_xact_lock(hashtextextended('flashcard-learning-maintenance', 0));
  PERFORM public.flashcard_learning_finalize();
  FOR cohort IN SELECT original,suggested,min(created_at) AS first_vote
    FROM public.flashcard_learning_votes WHERE created_at <= now()-interval '30 days'
    GROUP BY original,suggested LOOP
    cohort_end := cohort.first_vote + interval '30 days';
    SELECT q.verdict INTO outcome FROM public.flashcard_learning_qualify(cohort.first_vote,cohort_end,cohort.original,cohort.suggested) q;
    IF outcome IS NOT NULL THEN
      SELECT max(v.created_at) INTO last_vote FROM public.flashcard_learning_votes v
        WHERE v.original=cohort.original AND v.suggested=cohort.suggested AND v.created_at BETWEEN cohort.first_vote AND cohort_end;
      INSERT INTO public.flashcard_learning_pending_outcomes AS p(original,suggested,verdict,evaluated_at,finalize_after)
        VALUES(cohort.original,cohort.suggested,outcome,now(),date_trunc('day',last_vote+interval '31 days'))
        ON CONFLICT(original,suggested) DO UPDATE SET verdict=excluded.verdict,evaluated_at=excluded.evaluated_at,finalize_after=excluded.finalize_after
        WHERE excluded.evaluated_at > p.evaluated_at;
    END IF;
    outcome := NULL;
  END LOOP;
  PERFORM public.flashcard_learning_finalize();
  -- Sealed outcomes expire 12 calendar months after their last qualifying evaluation.
  DELETE FROM public.flashcard_learning_outcomes WHERE evaluated_at <= now() - interval '12 months';
  DELETE FROM public.flashcard_learning_votes WHERE created_at <= now() - interval '30 days';
  DELETE FROM public.flashcard_learning_actor_state WHERE revoked_at <= now() - interval '31 days';
  DELETE FROM public.flashcard_learning_actor_limits WHERE day < (now() AT TIME ZONE 'UTC')::date - 1;
  DELETE FROM public.flashcard_learning_global_limits WHERE day < (now() AT TIME ZONE 'UTC')::date - 1;
END $$;
COMMIT;
