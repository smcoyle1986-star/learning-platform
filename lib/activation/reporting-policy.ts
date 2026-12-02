/** Reward cache remains UTC-based; optional reporting independently deduplicates KST days. */
export function planActivationRequest(input:{rewardReported:boolean; analyticsReported:boolean; consent:boolean; doNotTrack:boolean}) {
  const analyticsConsent=input.consent && !input.doNotTrack && !input.analyticsReported;
  return {send:!input.rewardReported || analyticsConsent, analyticsOnly:input.rewardReported, analyticsConsent};
}
