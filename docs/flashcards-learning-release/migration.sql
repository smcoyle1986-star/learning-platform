-- Reviewed candidate: apply only to an approved staging project after backup.
-- No production/staging connection or migration is performed by this file.
BEGIN;
CREATE TABLE public.flashcard_learning_votes (
  actor_key text NOT NULL CHECK (actor_key ~ '^[0-9a-f]{64}$'),
  actor_kind text NOT NULL CHECK (actor_kind IN ('account', 'guest')),
  original text NOT NULL CHECK (char_length(original) BETWEEN 3 AND 24),
  suggested text NOT NULL CHECK (char_length(suggested) BETWEEN 3 AND 24 AND original <> suggested),
  decision text NOT NULL CHECK (decision IN ('accept', 'reject')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_key, original, suggested)
);
CREATE INDEX flashcard_learning_votes_expiry_idx ON public.flashcard_learning_votes (created_at);
CREATE INDEX flashcard_learning_votes_pair_idx ON public.flashcard_learning_votes (original, suggested);
CREATE TABLE public.flashcard_learning_actor_limits (
  actor_key text NOT NULL CHECK (actor_key ~ '^[0-9a-f]{64}$'),
  day date NOT NULL,
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 25),
  PRIMARY KEY (actor_key, day)
);
CREATE TABLE public.flashcard_learning_actor_state (
  actor_key text PRIMARY KEY CHECK (actor_key ~ '^[0-9a-f]{64}$'),
  revoked_at timestamptz NOT NULL
);
CREATE TABLE public.flashcard_learning_global_limits (
  day date PRIMARY KEY,
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 5000)
);
ALTER TABLE public.flashcard_learning_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_learning_actor_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_learning_global_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_learning_actor_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.flashcard_learning_votes, public.flashcard_learning_actor_limits, public.flashcard_learning_global_limits, public.flashcard_learning_actor_state FROM PUBLIC, anon, authenticated, service_role;

-- Each RPC call records at most one pair; caller authenticates and validates it.
-- Conditional upserts serialize both per-actor and global limits across instances.
CREATE FUNCTION public.flashcard_learning_record(p_actor text, p_kind text, p_original text, p_suggested text, p_decision text, p_granted timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE current_day date := (now() AT TIME ZONE 'UTC')::date; allowed integer;
BEGIN
  IF p_actor !~ '^[0-9a-f]{64}$' OR p_kind NOT IN ('account','guest') OR p_decision NOT IN ('accept','reject') OR char_length(p_original) NOT BETWEEN 3 AND 24 OR char_length(p_suggested) NOT BETWEEN 3 AND 24 OR p_original = p_suggested THEN RETURN false; END IF;
  IF p_granted IS NULL OR p_granted > now() + interval '1 minute' OR p_granted < now() - interval '30 days' THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_actor, 0));
  IF EXISTS (SELECT 1 FROM public.flashcard_learning_actor_state WHERE actor_key = p_actor AND revoked_at >= p_granted) THEN RETURN false; END IF;
  INSERT INTO public.flashcard_learning_actor_limits AS limits(actor_key, day, attempts) VALUES (p_actor,current_day,1)
    ON CONFLICT (actor_key, day) DO UPDATE SET attempts = limits.attempts + 1 WHERE limits.attempts < 25 RETURNING attempts INTO allowed;
  IF allowed IS NULL THEN RETURN false; END IF;
  allowed := NULL;
  INSERT INTO public.flashcard_learning_global_limits AS limits(day, attempts) VALUES (current_day,1)
    ON CONFLICT (day) DO UPDATE SET attempts = limits.attempts + 1 WHERE limits.attempts < 5000 RETURNING attempts INTO allowed;
  IF allowed IS NULL THEN RETURN false; END IF;
  INSERT INTO public.flashcard_learning_votes(actor_key,actor_kind,original,suggested,decision)
    VALUES(p_actor,p_kind,p_original,p_suggested,p_decision)
    ON CONFLICT (actor_key,original,suggested) DO UPDATE SET actor_kind=excluded.actor_kind;
  RETURN true;
END $$;

-- Guests jointly have at most one vote per side and cannot establish a result
-- without three distinct authenticated accounts. No vote or actor IDs are returned.
CREATE FUNCTION public.flashcard_learning_snapshot()
RETURNS TABLE(original text, suggested text, verdict text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  WITH counts AS (
    SELECT v.original, v.suggested,
      count(*) FILTER (WHERE v.actor_kind='account') AS accounts,
      count(*) FILTER (WHERE v.actor_kind='account' AND v.decision='accept') AS account_accept,
      count(*) FILTER (WHERE v.actor_kind='account' AND v.decision='reject') AS account_reject,
      least(1, count(*) FILTER (WHERE v.actor_kind='guest' AND v.decision='accept')) AS guest_accept,
      least(1, count(*) FILTER (WHERE v.actor_kind='guest' AND v.decision='reject')) AS guest_reject
    FROM public.flashcard_learning_votes v WHERE v.created_at > now() - interval '30 days'
    GROUP BY v.original, v.suggested
  )
  , eligible AS (
    SELECT c.*,
      (c.account_accept >= 3 AND (c.account_accept*5 >= c.accounts*4 OR (c.account_accept+c.guest_accept)*5 >= (c.accounts+c.guest_accept+c.guest_reject)*4)) AS promote,
      (c.account_reject >= 3 AND (c.account_reject*5 >= c.accounts*4 OR (c.account_reject+c.guest_reject)*5 >= (c.accounts+c.guest_accept+c.guest_reject)*4)) AS suppress
    FROM counts c WHERE c.accounts >= 3
  )
  SELECT c.original, c.suggested, CASE WHEN c.promote THEN 'promote' WHEN c.suppress THEN 'suppress' END AS verdict
  FROM eligible c WHERE c.promote OR c.suppress
  ORDER BY c.accounts DESC, c.original, c.suggested LIMIT 1000;
$$;
CREATE FUNCTION public.flashcard_learning_withdraw(p_actors text[], p_has_grant boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE actor text;
BEGIN
  IF coalesce(array_length(p_actors,1),0) > 2 THEN RAISE EXCEPTION 'invalid actor count'; END IF;
  FOR actor IN SELECT unnest(p_actors) ORDER BY 1 LOOP
    IF actor !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid actor'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(actor, 0));
    IF coalesce(p_has_grant, false) OR EXISTS (SELECT 1 FROM public.flashcard_learning_votes WHERE actor_key = actor)
       OR EXISTS (SELECT 1 FROM public.flashcard_learning_actor_state WHERE actor_key = actor) THEN
      INSERT INTO public.flashcard_learning_actor_state AS state(actor_key,revoked_at) VALUES(actor,clock_timestamp())
        ON CONFLICT(actor_key) DO UPDATE SET revoked_at=greatest(state.revoked_at,excluded.revoked_at);
      DELETE FROM public.flashcard_learning_votes WHERE actor_key = actor;
    END IF;
  END LOOP;
END $$;
CREATE FUNCTION public.flashcard_learning_expire()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  DELETE FROM public.flashcard_learning_votes WHERE created_at <= now() - interval '30 days';
  DELETE FROM public.flashcard_learning_actor_state WHERE revoked_at <= now() - interval '31 days';
  DELETE FROM public.flashcard_learning_actor_limits WHERE day < (now() AT TIME ZONE 'UTC')::date - 1;
  DELETE FROM public.flashcard_learning_global_limits WHERE day < (now() AT TIME ZONE 'UTC')::date - 1;
END $$;
REVOKE ALL ON FUNCTION public.flashcard_learning_record(text,text,text,text,text,timestamptz), public.flashcard_learning_snapshot(), public.flashcard_learning_withdraw(text[],boolean), public.flashcard_learning_expire() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.flashcard_learning_record(text,text,text,text,text,timestamptz), public.flashcard_learning_snapshot(), public.flashcard_learning_withdraw(text[],boolean), public.flashcard_learning_expire() TO service_role;
COMMIT;
