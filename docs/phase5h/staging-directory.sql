-- STAGING ONLY: service-role directory, filtered and sorted in PostgreSQL.
-- Missing behavioural events cannot establish absence, inactivity or payment.
begin;
create or replace function public.classendo_admin_directory(
  p_search text default '', p_role text default 'all', p_tier text default 'all',
  p_status text default 'all', p_country text default '', p_user_type text default '',
  p_provider text default 'all', p_segment text default 'all', p_sort text default 'newest',
  p_size integer default 25, p_offset integer default 0
) returns jsonb language sql stable security definer set search_path = '' as $$
with base as (
 select u.id,u.email,u.created_at,u.last_sign_in_at,u.banned_until,p.username,p.display_name,p.avatar_url,p.user_type,p.country_region,
 coalesce(am.role,'user') account_role,us.subscription_tier,us.subscription_status,us.current_period_end,
 us.premium_trial_used,us.premium_trial_started_at,us.premium_trial_ends_at,
 (lower(coalesce(us.subscription_tier,'free'))='premium' and lower(coalesce(us.subscription_status,'')) in ('trialing','active','past_due')) has_stripe_premium,
 (aue.user_id is not null and aue.revoked_at is null and (aue.expires_at is null or aue.expires_at>now())) has_complimentary_premium,
 aue.expires_at complimentary_expires_at,coalesce(u.raw_app_meta_data->>'provider','unknown') provider,
 (us.premium_trial_used is true and us.premium_trial_started_at is not null and us.premium_trial_ends_at>now()) has_trial
 from auth.users u left join public.profiles p on p.id=u.id left join public.admin_memberships am on am.user_id=u.id
 left join public.user_subscriptions us on us.user_id=u.id left join public.admin_user_entitlements aue on aue.user_id=u.id
), filtered as (
 select *,case when has_stripe_premium or has_complimentary_premium or has_trial then 'premium' else 'free' end effective_tier,
 case when banned_until>now() then 'suspended' when has_stripe_premium then lower(coalesce(subscription_status,'active'))
 when has_complimentary_premium then 'complimentary' when has_trial then 'welcome_trial' else 'free' end effective_status
 from base b where
 (coalesce(trim(p_search),'')='' or lower(coalesce(email,'')) like '%'||lower(trim(p_search))||'%' or lower(coalesce(username,'')) like '%'||lower(trim(p_search))||'%' or lower(coalesce(display_name,'')) like '%'||lower(trim(p_search))||'%')
 and (p_role='all' or account_role=p_role)
 and (coalesce(trim(p_country),'')='' or lower(coalesce(country_region,''))=lower(trim(p_country)))
 and (coalesce(trim(p_user_type),'')='' or lower(coalesce(user_type,''))=lower(trim(p_user_type)))
 and (p_provider='all' or provider=p_provider)
 and (p_segment='all' or (p_segment='recent' and created_at>=now()-interval '30 days')
 or (p_segment='trial_expiring' and has_trial and premium_trial_ends_at<=now()+interval '7 days')
 or (p_segment='observed_engaged' and (select count(distinct o.kst_day) from public.classendo_product_observations o where o.user_id=b.id and o.occurred_at>=now()-interval '30 days' and o.resource_id is not null)>=4)
 or (p_segment='observed_core' and exists(select 1 from public.classendo_product_observations o join public.analytics_events e on e.user_id=o.user_id and e.item_key=o.resource_id::text and e.event_type='lesson_set_created' and e.created_at<=o.occurred_at where o.user_id=b.id and o.kind in ('classroom','game')))
 or (p_segment='observed_expired_trial' and premium_trial_used is true and premium_trial_ends_at<=now() and exists(select 1 from public.classendo_product_observations o where o.user_id=b.id and o.occurred_at>=now()-interval '30 days' and o.resource_id is not null)))
), qualified as (
 select * from filtered where (p_tier='all' or effective_tier=p_tier) and (p_status='all' or effective_status=p_status or (p_status='stripe' and has_stripe_premium))
), paged as (
 select * from qualified order by
 case when p_sort='oldest' then created_at end asc,
 case when p_sort='name' then lower(coalesce(username,display_name,email,'')) end asc,
 case when p_sort='last_sign_in' then last_sign_in_at end desc nulls last,
 case when p_sort not in ('oldest','name','last_sign_in') then created_at end desc,id
 limit least(greatest(coalesce(p_size,25),1),100) offset greatest(coalesce(p_offset,0),0)
)
select jsonb_build_object('users',coalesce((select jsonb_agg(to_jsonb(paged) order by
 case when p_sort='oldest' then created_at end asc,
 case when p_sort='name' then lower(coalesce(username,display_name,email,'')) end asc,
 case when p_sort='last_sign_in' then last_sign_in_at end desc nulls last,
 case when p_sort not in ('oldest','name','last_sign_in') then created_at end desc,id) from paged),'[]'::jsonb),'total',(select count(*) from qualified),'limit',least(greatest(coalesce(p_size,25),1),100),'offset',greatest(coalesce(p_offset,0),0));
$$;
revoke all on function public.classendo_admin_directory(text,text,text,text,text,text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.classendo_admin_directory(text,text,text,text,text,text,text,text,text,integer,integer) to service_role;
commit;
