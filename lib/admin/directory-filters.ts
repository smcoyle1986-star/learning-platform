const choose=(value:string,allowed:readonly string[],fallback:string)=>allowed.includes(value) ? value : fallback;
export function directoryFilters(input:{provider:string;segment:string;sort:string}) {
 return {
  provider:choose(input.provider,["all","google","email"],"all"),
  segment:choose(input.segment,["all","recent","trial_expiring","observed_engaged","observed_core","observed_expired_trial"],"all"),
  sort:choose(input.sort,["newest","oldest","name","last_sign_in"],"newest"),
 };
}
