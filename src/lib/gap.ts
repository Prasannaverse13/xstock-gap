// Pure helpers shared by the server (brief) and the browser (board). No server only imports here.
export const THIN_LIQUIDITY_USD = 100_000;
type Liq = { liquidityUsd: number | null };
/** A pool with known liquidity under $100K. */
export const isThin = (r: Liq) => r.liquidityUsd !== null && r.liquidityUsd < THIN_LIQUIDITY_USD;
/** Only pools with known liquidity of at least $100K may rank in gap lists and the brief. */
export const rankable = (r: Liq) => r.liquidityUsd !== null && r.liquidityUsd >= THIN_LIQUIDITY_USD;
