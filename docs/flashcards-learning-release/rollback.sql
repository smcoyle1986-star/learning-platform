-- DESTRUCTIVE: removes suggestion feedback and limits. Do not run without a
-- separately approved retention/backup decision and an independently verified target.
-- Disable collection first and ensure no application instance calls these RPCs.
BEGIN;
DROP FUNCTION public.flashcard_learning_record(text,text,text,text,text,timestamptz);
DROP FUNCTION public.flashcard_learning_snapshot();
DROP FUNCTION public.flashcard_learning_withdraw(text[],boolean);
DROP FUNCTION public.flashcard_learning_expire();
DROP FUNCTION public.flashcard_learning_finalize();
DROP FUNCTION public.flashcard_learning_qualify(timestamptz,timestamptz,text,text);
DROP TABLE public.flashcard_learning_votes;
DROP TABLE public.flashcard_learning_outcomes;
DROP TABLE public.flashcard_learning_pending_outcomes;
DROP TABLE public.flashcard_learning_actor_limits;
DROP TABLE public.flashcard_learning_global_limits;
DROP TABLE public.flashcard_learning_actor_state;
COMMIT;
