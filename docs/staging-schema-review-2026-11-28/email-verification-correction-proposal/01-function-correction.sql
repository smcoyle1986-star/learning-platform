-- Staging correction proposal: execute only after explicit approval.
DO $guard$
DECLARE p pg_proc%ROWTYPE;
BEGIN
 IF current_user <> 'postgres' OR current_database() <> 'postgres' OR current_setting('server_version_num')::int / 10000 <> 17 THEN RAISE EXCEPTION 'Unexpected staging role, database or version'; END IF;
 SELECT * INTO p FROM pg_proc WHERE oid='public.complete_classendo_email_verification(text)'::regprocedure;
 IF md5(pg_get_functiondef(p.oid)) <> 'b4e519cf50e24848d82f9b3baf9ace9b' OR pg_get_userbyid(p.proowner) <> 'postgres' OR p.proacl::text <> '{postgres=X/postgres,service_role=X/postgres}' OR NOT p.prosecdef OR p.proconfig::text <> '{search_path=public}' THEN RAISE EXCEPTION 'Function definition, owner, ACL or security settings have changed'; END IF;
END $guard$;

CREATE OR REPLACE FUNCTION public.complete_classendo_email_verification(p_token_hash text) RETURNS TABLE(user_id uuid, verified boolean, trial_started boolean, signup_conversion_id uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  token_row public.classendo_email_verification_tokens%rowtype;
  claimed_email text;
  conversion_receipt uuid;
  trial_granted boolean := false;
begin
  select * into token_row
  from public.classendo_email_verification_tokens
  where token_hash = p_token_hash and used_at is null and invalidated_at is null and expires_at > now()
  for update;
  if not found then
    return query select null::uuid, false, false, null::uuid;
    return;
  end if;

  -- An older token cannot verify a different current Auth email or start a trial.
  if not exists (
    select 1 from auth.users u where u.id = token_row.user_id
      and lower(trim(coalesce(u.email, ''))) = token_row.normalized_email
  ) then
    return query select null::uuid, false, false, null::uuid;
    return;
  end if;

  update public.classendo_email_verification_tokens set used_at = now() where token_hash = p_token_hash;
  update public.classendo_email_verifications as verification
  set normalized_email = token_row.normalized_email, verified_at = now(), updated_at = now()
  where verification.user_id = token_row.user_id;

  insert into public.user_subscriptions (user_id, subscription_status, subscription_tier, premium_trial_used, created_at, updated_at)
  values (token_row.user_id, 'free', 'free', false, now(), now())
  on conflict on constraint user_subscriptions_pkey do nothing;

  insert into public.classendo_verified_trial_emails (normalized_email, first_verified_user_id)
  values (token_row.normalized_email, token_row.user_id)
  on conflict (normalized_email) do nothing
  returning normalized_email into claimed_email;

  if claimed_email is not null then
    update public.user_subscriptions as subscription
    set premium_trial_started_at = now(), premium_trial_ends_at = now() + interval '14 days',
        premium_trial_used = true, updated_at = now()
    where subscription.user_id = token_row.user_id
      and not coalesce(premium_trial_used, false)
      and stripe_subscription_id is null
      and not (lower(coalesce(subscription_tier, 'free')) = 'premium'
               and lower(coalesce(subscription_status, '')) in ('trialing', 'active', 'past_due'));
    trial_granted := found;
  end if;

  -- Release the fresh-signup receipt exactly once. A later email change and
  -- re-verification cannot create a second Google Ads signup conversion.
  update public.classendo_email_verifications as verification
  set signup_conversion_claimed_at = now(), updated_at = now()
  where verification.user_id = token_row.user_id
    and verification.signup_conversion_id is not null
    and verification.signup_conversion_claimed_at is null
  returning verification.signup_conversion_id into conversion_receipt;

  return query select token_row.user_id, true, trial_granted, conversion_receipt;
end;
$$;

DO $guard$
DECLARE p pg_proc%ROWTYPE;
BEGIN
 SELECT * INTO p FROM pg_proc WHERE oid='public.complete_classendo_email_verification(text)'::regprocedure;
 IF pg_get_userbyid(p.proowner) <> 'postgres' OR p.proacl::text <> '{postgres=X/postgres,service_role=X/postgres}' OR NOT p.prosecdef OR p.proconfig::text <> '{search_path=public}' THEN RAISE EXCEPTION 'Function owner, ACL or security settings changed'; END IF;
END $guard$;
