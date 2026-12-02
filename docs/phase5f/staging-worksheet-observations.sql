-- STAGING ONLY. Permit a verified worksheet save to retain its stable ID.
-- Existing prototype preview rows with NULL resource_id are preserved but
-- must never be counted as confirmed worksheet outcomes.
begin;
alter table public.classendo_product_observations drop constraint product_observation_resource;
alter table public.classendo_product_observations add constraint product_observation_resource
  check (kind = 'worksheet' or resource_id is not null);
commit;
