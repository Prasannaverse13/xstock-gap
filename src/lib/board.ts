// Builds the gap board from CoinGecko only:
//  /coins/markets (xStocks and tokenized stock categories, 7d hourly sparkline)
//  /coins/list?include_platform=true (to find each coin's Solana mint)
//  /onchain/simple/networks/solana/token_price (DEX price, liquidity)
//  /rwas/markets (all issuer tokenized price for the same stock)
import "server-only";
import { cgGet, cgTry, n, tokenPrices } from "@/lib/cg";
import { lastUsClose, isUsOpen, nextUsOpen } from "@/lib/market";
import { rankable } from "@/lib/gap";

export type Row = {
  id: string;
  symbol: string;
  ticker: string;
  name: string;
  image: string | null;
  mint: string;
  price: number | null;
  dexPrice: number | null;
  spreadPct: number | null; // DEX vs aggregate
  rwaPrice: number | null;
  rwaSpreadPct: number | null; // aggregate vs all issuer RWA
  change24h: number | null;
  sinceClosePct: number | null;
  closePrice: number | null;
  volume24h: number | null;
  marketCap: number | null;
  liquidityUsd: number | null;
  spark: number[];
  updatedAt: string | null;
};
export type Board = { rows: Row[]; closeAt: string; open: boolean; nextOpen: string; categories: string[]; notes: string[]; at: number };

const CATEGORIES = (process.env.XSTOCK_CATEGORIES || "xstocks-ecosystem,tokenized-stock").split(",").map((s) => s.trim()).filter(Boolean);

/** Underlying ticker: xStocks end in "x" (NVDAx), Ondo tokens end in "on" (NVDAon). */
export const tickerOf = (symbol: string, name = "") => symbol.replace(/Ondo/i.test(name) ? /on$/i : /x$/i, "").toUpperCase();
const gapPct = (a: number | null, b: number | null) => (a !== null && b !== null && b !== 0 ? ((a - b) / b) * 100 : null);

export async function buildBoard(): Promise<Board> {
  const notes: string[] = [];
  const results = await Promise.all(
    CATEGORIES.map((category) =>
      cgTry("/coins/markets", { vs_currency: "usd", category, order: "volume_desc", per_page: 100, page: 1, sparkline: "true", price_change_percentage: "24h" }, 60)
    )
  );
  const coins = new Map<string, any>();
  results.forEach((r) => (r || []).forEach((c: any) => coins.set(c.id, c)));
  if (!coins.size) throw new Error("CoinGecko returned no tokenized stocks. Check COINGECKO_API_KEY and the category ids.");

  const list: any[] = (await cgTry("/coins/list", { include_platform: "true" }, 6 * 3600)) || [];
  const mintOf = new Map<string, string>();
  for (const c of list) if (coins.has(c.id) && c.platforms?.solana) mintOf.set(c.id, c.platforms.solana);
  if (!list.length) notes.push("Could not read the coin list, so Solana mints are unknown.");

  const solCoins = [...coins.values()].filter((c) => mintOf.has(c.id));
  const mints = solCoins.map((c) => mintOf.get(c.id)!);
  const dex: Record<string, { price: number | null; change24h: number | null; reserveUsd: number | null }> = {};
  for (let i = 0; i < mints.length; i += 30) {
    try { Object.assign(dex, await tokenPrices(mints.slice(i, i + 30))); } catch (e: any) { notes.push(`DEX prices: ${String(e?.message || e).slice(0, 100)}`); }
  }

  // ETFs (SPY, QQQ ...) are a separate asset type, and stocks run past one page.
  const rwaPages = await Promise.all(
    ([["stock", 1], ["stock", 2], ["etf", 1]] as const).map(([asset_type, page]) =>
      cgTry<any[]>("/rwas/markets", { asset_type, per_page: 250, page, order: "volume_desc" }, 120)
    )
  );
  const rwa: any[] = rwaPages.flatMap((p) => p || []);
  if (!rwa.length) notes.push("RWA aggregate prices were not available.");
  const rwaBySym = new Map<string, any>();
  for (const r of rwa) rwaBySym.set(String(r.symbol).toUpperCase(), r);

  const now = new Date();
  const close = lastUsClose(now);
  const rows: Row[] = solCoins.map((c) => {
    const mint = mintOf.get(c.id)!;
    const spark: number[] = c.sparkline_in_7d?.price || [];
    const updated = c.last_updated ? new Date(c.last_updated).getTime() : now.getTime();
    let closePrice: number | null = null;
    if (spark.length > 24) {
      const hoursBack = Math.round((updated - close.getTime()) / 3600000);
      const idx = Math.min(spark.length - 1, Math.max(0, spark.length - 1 - hoursBack));
      closePrice = n(spark[idx]);
    }
    const price = n(c.current_price);
    const ticker = tickerOf(c.symbol, c.name);
    const r = rwaBySym.get(ticker);
    // A price 50% or more away is not one token per share (e.g. a split multiplier), so it is not comparable.
    const rwaRaw = n(r?.tokenized_market_data?.current_price);
    const rwaPrice = price !== null && rwaRaw !== null && Math.abs(price / rwaRaw - 1) < 0.5 ? rwaRaw : null;
    const d = dex[mint];
    return {
      id: c.id,
      symbol: String(c.symbol).toUpperCase(),
      ticker,
      name: c.name,
      image: c.image || null,
      mint,
      price,
      dexPrice: d?.price ?? null,
      spreadPct: gapPct(d?.price ?? null, price),
      rwaPrice,
      rwaSpreadPct: gapPct(price, rwaPrice),
      change24h: n(c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h),
      sinceClosePct: gapPct(price, closePrice),
      closePrice,
      volume24h: n(c.total_volume),
      marketCap: n(c.market_cap),
      liquidityUsd: d?.reserveUsd ?? null,
      spark: spark.filter((_, i) => i % 2 === 0).map((x) => Number(x)),
      updatedAt: c.last_updated || null,
    };
  });
  rows.sort((a, b) => Math.abs(b.sinceClosePct ?? 0) - Math.abs(a.sinceClosePct ?? 0));
  return { rows, closeAt: close.toISOString(), open: isUsOpen(now), nextOpen: nextUsOpen(now).toISOString(), categories: CATEGORIES, notes, at: Date.now() };
}

// Public board cache. One CoinGecko build is shared by every visitor for BOARD_TTL, so traffic never multiplies API calls.
const BOARD_TTL = 60_000;
const STALE_MAX = 15 * 60_000;
let boardCache: { at: number; board: Board } | null = null;
let boardInflight: Promise<Board> | null = null;

/** Cached board for public routes. Serves the last good board (up to 15 min old) if CoinGecko fails. */
export async function getBoard(): Promise<Board> {
  if (boardCache && Date.now() - boardCache.at < BOARD_TTL) return boardCache.board;
  if (!boardInflight) {
    boardInflight = buildBoard()
      .then((board) => { boardCache = { at: Date.now(), board }; return board; })
      .finally(() => { boardInflight = null; });
  }
  try {
    return await boardInflight;
  } catch (e) {
    if (boardCache && Date.now() - boardCache.at < STALE_MAX) return { ...boardCache.board, notes: [...boardCache.board.notes, "Showing the last good data. CoinGecko did not answer just now."] };
    throw e;
  }
}

export function briefFacts(b: Board) {
  // Pools under $100K (or with unknown liquidity) never rank and are never named in the brief.
  const withMove = b.rows.filter((r) => r.sinceClosePct !== null && rankable(r));
  const up = withMove.filter((r) => (r.sinceClosePct || 0) > 0).sort((a, b2) => (b2.sinceClosePct ?? 0) - (a.sinceClosePct ?? 0)).slice(0, 3);
  const down = withMove.filter((r) => (r.sinceClosePct || 0) < 0).sort((a, b2) => (a.sinceClosePct ?? 0) - (b2.sinceClosePct ?? 0)).slice(0, 3);
  const wide = b.rows.filter((r) => r.spreadPct !== null && rankable(r)).sort((a, b2) => Math.abs(b2.spreadPct ?? 0) - Math.abs(a.spreadPct ?? 0)).slice(0, 3);
  const avg = withMove.length ? withMove.reduce((s, r) => s + (r.sinceClosePct || 0), 0) / withMove.length : null;
  return { up, down, wide, avg, count: b.rows.length };
}
