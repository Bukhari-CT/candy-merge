// "Double coins (ad)" on the Quest win screen (flag questDoubleReward). Coins only; stars, gems and reward formulas are untouched.
// One offer object per cleared level. The reward is granted only when the SDK reports a completed rewarded ad.
export function questDoubleOffer(coinsPaid, { flag, win }) {
  const available = Boolean(flag && win && coinsPaid > 0);
  let granted = false;
  return {
    get visible() { return available && !granted; },
    amount: available ? coinsPaid : 0, // the extra coins, equal to what the level already paid (so a reduced repeat reward doubles the reduced amount)
    // completed === true only after the SDK reports a finished ad. Returns the coins to add (0 on failure, close, or a second claim).
    settle(completed) { if (!available || granted || completed !== true) return 0; granted = true; return coinsPaid; },
  };
}
