// Tiny leaf module so sdk.js can ask "is a boss pending or being fought?" without importing game state.
let adBlock = false;
export const bossBlocksAds = () => adBlock;
export const setBossAdBlock = (on) => { adBlock = Boolean(on); };
