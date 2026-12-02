-- STAGING ONLY. Extend the existing event-type check without replacing any
-- existing permitted event types. Apply production separately after review.
begin;
do $$
declare existing_expression text;
begin
  select pg_get_expr(conbin,conrelid) into existing_expression from pg_constraint
    where conrelid='public.analytics_events'::regclass and conname='analytics_events_type_check';
  if existing_expression is null or position('worksheet_saved' in existing_expression)=0
     or position('worksheet_pdf_exported' in existing_expression)>0 then
    raise exception 'Unexpected analytics type constraint';
  end if;
  alter table public.analytics_events drop constraint analytics_events_type_check;
  execute format('alter table public.analytics_events add constraint analytics_events_type_check check ((%s) or event_type = %L)',existing_expression,'worksheet_pdf_exported');
end $$;
commit;
