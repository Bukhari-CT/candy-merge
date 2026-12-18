// Pure interstitial rules (shared by both SDK adapters through sdk.js), so the timeline can be simulated in Node.
// An interstitial is allowed only when ALL hold: the session is old enough, the last interstitial was long enough ago,
// and the last completed rewarded ad was long enough ago.
export function interstitialEligible({ now, sessionStartedAt, lastInterstitialAt, lastRewardedDoneAt }, features) {
  if (!features.sharedInterstitialLimiter) return true;
  return now - sessionStartedAt >= features.interstitialSessionDelayMs
    && now - lastInterstitialAt >= features.interstitialCooldownMs
    && now - lastRewardedDoneAt >= features.interstitialAfterRewardedMs;
}
