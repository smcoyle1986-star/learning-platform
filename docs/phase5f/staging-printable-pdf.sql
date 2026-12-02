-- STAGING ONLY. Preserve the existing event set when adding one outcome.
begin;
do $$ declare e text; begin
  select pg_get_expr(conbin,conrelid) into e from pg_constraint
    where conrelid='public.analytics_events'::regclass and conname='analytics_events_type_check';
  if e is null or position('worksheet_saved' in e)=0 or position('printable_pdf_exported' in e)>0 then
    raise exception 'Unexpected analytics type constraint';
  end if;
  alter table public.analytics_events drop constraint analytics_events_type_check;
  execute format('alter table public.analytics_events add constraint analytics_events_type_check check ((%s) or event_type = %L)',e,'printable_pdf_exported');
end $$;
commit;
