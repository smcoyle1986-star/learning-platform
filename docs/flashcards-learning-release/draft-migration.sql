-- OBSOLETE DRAFT: DO NOT APPLY. Superseded by migration.sql.
-- DRAFT FOR REVIEW ONLY. Do not apply to staging or production without approval.
-- Service-only storage for consented, validated spelling feedback. This does not
-- enable learning; the server endpoints and operational controls remain required.
BEGIN;
CREATE TABLE public.flashcard_suggestion_votes (
  actor_key text NOT NULL CHECK (actor_key ~ '^[0-9a-f]{64}$'),
  original text NOT NULL CHECK (char_length(original) BETWEEN 3 AND 24),
  suggested text NOT NULL CHECK (char_length(suggested) BETWEEN 3 AND 24 AND original <> suggested),
  decision text NOT NULL CHECK (decision IN ('accept', 'reject')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_key, original, suggested)
);
CREATE INDEX flashcard_suggestion_votes_expiry_idx ON public.flashcard_suggestion_votes (created_at);
CREATE INDEX flashcard_suggestion_votes_pair_idx ON public.flashcard_suggestion_votes (original, suggested);
CREATE TABLE public.flashcard_suggestion_daily_limits (
  actor_key text NOT NULL CHECK (actor_key ~ '^[0-9a-f]{64}$'),
  day date NOT NULL,
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 25),
  PRIMARY KEY (actor_key, day)
);
ALTER TABLE public.flashcard_suggestion_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_suggestion_daily_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.flashcard_suggestion_votes, public.flashcard_suggestion_daily_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flashcard_suggestion_votes, public.flashcard_suggestion_daily_limits TO service_role;
COMMIT;
