-- Target: production Supabase project tsccyjrniiamnwgrtvpw; verify dashboard/connection before execution.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
-- Production correction, approved after staging validation.
DO $guard$
DECLARE p pg_proc%ROWTYPE;
BEGIN
 IF current_user <> 'postgres' OR current_database() <> 'postgres' OR current_setting('server_version_num')::int / 10000 <> 17 THEN RAISE EXCEPTION 'Unexpected role, database or version'; END IF;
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

-- Production correction, approved after staging validation.
DO $guard$
DECLARE p pg_proc%ROWTYPE;
BEGIN
 IF current_user <> 'postgres' OR current_database() <> 'postgres' OR current_setting('server_version_num')::int / 10000 <> 17 THEN RAISE EXCEPTION 'Unexpected role, database or version'; END IF;
 SELECT * INTO p FROM pg_proc WHERE oid='public.complete_classendo_google_signup(uuid,text,text,text,text,jsonb)'::regprocedure;
 IF md5(pg_get_functiondef(p.oid)) <> 'bf1cb81ac8951bcca8385abd77ab986c' OR pg_get_userbyid(p.proowner) <> 'postgres' OR p.proacl::text <> '{postgres=X/postgres,service_role=X/postgres}' OR NOT p.prosecdef OR p.proconfig <> ARRAY['search_path=""']::text[] THEN RAISE EXCEPTION 'Function definition, owner, ACL or security settings have changed'; END IF;
END $guard$;

CREATE OR REPLACE FUNCTION public.complete_classendo_google_signup(p_user_id uuid, p_username text, p_country_region text, p_user_type text, p_legal_version text, p_signup_attribution jsonb DEFAULT NULL::jsonb) RETURNS TABLE(completed boolean, trial_started boolean, signup_conversion_id uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
<<complete_fn>>
declare
  intent public.classendo_google_signup_intents%rowtype;
  user_row auth.users%rowtype;
  profile_row public.profiles%rowtype;
  v_email text;
  claimed_email text;
  claim_owner uuid;
  claim_created boolean := false;
  subscription_row public.user_subscriptions%rowtype;
  conversion_receipt uuid;
  conversion_eligible boolean := true;
  trial_granted boolean := false;
begin
  select * into user_row from auth.users where id = p_user_id for update;
  v_email := lower(trim(coalesce(user_row.email, '')));
  if user_row.id is null or user_row.email_confirmed_at is null
    or user_row.raw_app_meta_data ->> 'provider' is distinct from 'google'
    or v_email = '' then
    return query select false, false, null::uuid; return;
  end if;

  select * into intent from public.classendo_google_signup_intents where user_id = p_user_id for update;
  if not found then
    conversion_eligible := false;
    select * into profile_row from public.profiles where id = p_user_id;
    if user_row.raw_user_meta_data ->> 'classendo_onboarding_completed_at' is not null
      or (profile_row.id is not null
        and nullif(trim(profile_row.username), '') is not null
        and nullif(trim(profile_row.country_region), '') is not null
        and profile_row.user_type in ('Teacher', 'Online tutor', 'Student', 'Parent', 'Other')
        and user_row.raw_user_meta_data ->> 'age_confirmed' = 'true'
        and nullif(user_row.raw_user_meta_data ->> 'terms_accepted_at', '') is not null
        and nullif(user_row.raw_user_meta_data ->> 'terms_version', '') is not null
        and nullif(user_row.raw_user_meta_data ->> 'privacy_notice_version', '') is not null) then
      return query select false, false, null::uuid; return;
    end if;
    insert into public.classendo_google_signup_intents(user_id) values (p_user_id)
      on conflict (user_id) do nothing;
    select * into intent from public.classendo_google_signup_intents where user_id = p_user_id for update;
  end if;
  if intent.completed_at is not null then return query select true, false, null::uuid; return; end if;

  if p_username is null or p_username !~ '^[a-z0-9_-]{3,24}$'
    or nullif(trim(p_country_region), '') is null
    or p_user_type is null or p_user_type not in ('Teacher', 'Online tutor', 'Student', 'Parent', 'Other')
    or p_legal_version is null then
    return query select false, false, null::uuid; return;
  end if;
  if exists (select 1 from public.profiles p where lower(p.username) = lower(p_username) and p.id <> p_user_id) then
    raise exception 'That username is already taken.' using errcode = '23505';
  end if;

  update public.profiles set username = p_username, display_name = p_username,
    country_region = trim(p_country_region), user_type = p_user_type where id = p_user_id;
  if not found then
    insert into public.profiles(id, username, display_name, country_region, user_type, created_at)
    values (p_user_id, p_username, p_username, trim(p_country_region), p_user_type, now());
  end if;

  update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) ||
    jsonb_build_object('username', p_username, 'country_region', trim(p_country_region),
      'user_type', p_user_type, 'age_confirmed', true, 'terms_accepted_at', now(),
      'terms_version', p_legal_version, 'privacy_notice_version', p_legal_version,
      'classendo_onboarding_completed_at', now(),
      'signup_attribution', coalesce(p_signup_attribution, 'null'::jsonb)) where id = p_user_id;

  insert into public.classendo_email_verifications(user_id, normalized_email, verified_at, updated_at)
  values (p_user_id, v_email, user_row.email_confirmed_at, now())
  on conflict (user_id) do update set normalized_email = excluded.normalized_email,
    verified_at = case
      when public.classendo_email_verifications.normalized_email = excluded.normalized_email
        then coalesce(public.classendo_email_verifications.verified_at, excluded.verified_at)
      else excluded.verified_at
    end,
    updated_at = now();

  insert into public.user_subscriptions(user_id, subscription_status, subscription_tier, premium_trial_used, created_at, updated_at)
  values (p_user_id, 'free', 'free', false, now(), now()) on conflict (user_id) do nothing;
  select * into subscription_row from public.user_subscriptions
  where user_id = p_user_id for update;

  if coalesce(subscription_row.premium_trial_used, false)
    or subscription_row.premium_trial_started_at is not null
    or subscription_row.premium_trial_ends_at is not null
    or subscription_row.stripe_subscription_id is not null
    or (lower(coalesce(subscription_row.subscription_tier, 'free')) = 'premium'
      and lower(coalesce(subscription_row.subscription_status, '')) in ('trialing', 'active', 'past_due')) then
    insert into public.classendo_verified_trial_emails(normalized_email, first_verified_user_id)
    values (v_email, p_user_id) on conflict (normalized_email) do nothing;
  else
    insert into public.classendo_verified_trial_emails(normalized_email, first_verified_user_id)
    values (v_email, p_user_id) on conflict (normalized_email) do nothing
    returning normalized_email into claimed_email;
    claim_created := claimed_email is not null;
    if claimed_email is null then
      select first_verified_user_id into claim_owner
      from public.classendo_verified_trial_emails c where c.normalized_email = complete_fn.v_email;
      if claim_owner = p_user_id then claimed_email := v_email; end if;
    end if;
  end if;

  if claimed_email is not null then
    update public.user_subscriptions set premium_trial_started_at = now(),
      premium_trial_ends_at = now() + interval '14 days', premium_trial_used = true, updated_at = now()
    where user_id = p_user_id and not coalesce(premium_trial_used, false)
      and premium_trial_started_at is null and premium_trial_ends_at is null
      and stripe_subscription_id is null
      and not (lower(coalesce(subscription_tier, 'free')) = 'premium'
        and lower(coalesce(subscription_status, '')) in ('trialing', 'active', 'past_due'));
    trial_granted := found;
    if not trial_granted and claim_created then
      delete from public.classendo_verified_trial_emails
      where normalized_email = complete_fn.v_email
        and first_verified_user_id = p_user_id;
    end if;
  end if;

  if conversion_eligible then
    update public.classendo_email_verifications as verification set
      signup_conversion_id = coalesce(verification.signup_conversion_id, intent.conversion_id),
      signup_conversion_claimed_at = now(), updated_at = now()
      where verification.user_id = p_user_id and verification.signup_conversion_claimed_at is null
      returning verification.signup_conversion_id into conversion_receipt;
  end if;
  update public.classendo_google_signup_intents set completed_at = now() where user_id = p_user_id;
  return query select true, trial_granted, conversion_receipt;
end;
$_$;

DO $guard$
DECLARE p pg_proc%ROWTYPE;
BEGIN
 SELECT * INTO p FROM pg_proc WHERE oid='public.complete_classendo_google_signup(uuid,text,text,text,text,jsonb)'::regprocedure;
 IF pg_get_userbyid(p.proowner) <> 'postgres' OR p.proacl::text <> '{postgres=X/postgres,service_role=X/postgres}' OR NOT p.prosecdef OR p.proconfig <> ARRAY['search_path=""']::text[] THEN RAISE EXCEPTION 'Function owner, ACL or security settings changed'; END IF;
END $guard$;

commit;
