// Server side CoinGecko API client. The key never reaches the browser.
//
// Base URL and header follow the Long Tail Builder Kit (KIT.md section 1):
//   https://pro-api.coingecko.com/api/v3  with  x-cg-pro-api-key
// Without a key the app still runs against the public API (low rate limit),
// so the UI can be tried before the hackathon Analyst key arrives.

import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/** Every CoinGecko call made inside cgRecorder.run(fn, ...) is reported to fn. Used for evidence logs. */
export type CgEvent = { path: string; status: number; ms: number; source: "live" | "cache" };
export const cgRecorder = new AsyncLocalStorage<(e: CgEvent) => void>();

type CacheEntry = { at: number; data: unknown };
const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();

export class CgError extends Error {
  status: number;
  path: string;
  constructor(status: number, path: string, body: string) {
    super(status === 0 ? body : `CoinGecko API ${status}${status === 429 ? " (rate limited, try again in a minute)" : ""} on ${path}${body ? `: ${body.slice(0, 160)}` : ""}`);
    this.status = status;
    this.path = path;
  }
}

export function cgConfig() {
  const key = process.env.COINGECKO_API_KEY?.trim();
  const plan = (process.env.COINGECKO_API_PLAN || (key ? "pro" : "public")).toLowerCase();
  // For local tests against a mock server only.
  if (process.env.COINGECKO_BASE_URL) return { base: process.env.COINGECKO_BASE_URL.replace(/\/$/, ""), headers: {} as Record<string, string>, plan };
  if (key && plan === "demo") return { base: "https://api.coingecko.com/api/v3", headers: { "x-cg-demo-api-key": key }, plan };
  if (key) return { base: "https://pro-api.coingecko.com/api/v3", headers: { "x-cg-pro-api-key": key }, plan: "pro" };
  return { base: "https://api.coingecko.com/api/v3", headers: {} as Record<string, string>, plan: "public" };
}

export function qs(params: Record<string, unknown> = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  return entries.length ? "?" + new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString() : "";
}

/**
 * GET a CoinGecko path, e.g. cgGet("/onchain/networks/solana/tokens/<mint>/info").
 * ttl is in seconds; identical calls inside the ttl share one response (saves credits).
 */
export async function cgGet<T = any>(path: string, params: Record<string, unknown> = {}, ttl = 60): Promise<T> {
  const { base, headers } = cgConfig();
  const shown = path + qs(params);
  const report = cgRecorder.getStore();
  const t0 = Date.now();
  const hit = cache.get(shown);
  if (hit && Date.now() - hit.at < ttl * 1000) {
    report?.({ path: shown, status: 200, ms: 0, source: "cache" });
    return hit.data as T;
  }
  let p = inflight.get(shown) as Promise<T> | undefined;
  if (!p) {
    p = (async () => {
      let res: Response;
      try {
        res = await fetch(base + shown, { headers: { accept: "application/json", ...headers }, cache: "no-store" });
      } catch {
        throw new CgError(0, shown, "Could not reach the CoinGecko API. Check your network and COINGECKO_API_KEY.");
      }
      if (!res.ok) throw new CgError(res.status, shown, await res.text().catch(() => ""));
      const data = await res.json();
      cache.set(shown, { at: Date.now(), data });
      if (cache.size > 800) cache.delete(cache.keys().next().value as string);
      return data;
    })();
    inflight.set(shown, p);
    p.finally(() => inflight.delete(shown)).catch(() => {});
  }
  try {
    const data = await p;
    report?.({ path: shown, status: 200, ms: Date.now() - t0, source: "live" });
    return data;
  } catch (e: any) {
    report?.({ path: shown, status: e?.status ?? 0, ms: Date.now() - t0, source: "live" });
    throw e;
  }
}

/** Same as cgGet but returns null instead of throwing (for optional enrichments). */
export async function cgTry<T = any>(path: string, params: Record<string, unknown> = {}, ttl = 60): Promise<T | null> {
  try {
    return await cgGet<T>(path, params, ttl);
  } catch {
    return null;
  }
}

export const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const NATIVE_SOL = "11111111111111111111111111111111";

// ---------- typed helpers for the endpoints the projects use ----------

/** Onchain price, 24h change and liquidity for up to 30 Solana mints (one call). */
export async function tokenPrices(mints: string[]) {
  const list = [...new Set(mints.map((m) => (m === NATIVE_SOL ? SOL_MINT : m)))].slice(0, 30);
  if (!list.length) return {} as Record<string, { price: number | null; change24h: number | null; reserveUsd: number | null }>;
  const d = await cgGet(`/onchain/simple/networks/solana/token_price/${list.join(",")}`, {
    include_24hr_price_change: "true",
    include_total_reserve_in_usd: "true",
  }, 20);
  const a = d?.data?.attributes || {};
  const out: Record<string, { price: number | null; change24h: number | null; reserveUsd: number | null }> = {};
  for (const m of list) {
    const key = Object.keys(a.token_prices || {}).find((k) => k.toLowerCase() === m.toLowerCase()) || m;
    out[m] = {
      price: n(a.token_prices?.[key]),
      change24h: n(a.h24_price_change_percentage?.[key]),
      reserveUsd: n(a.total_reserve_in_usd?.[key]),
    };
  }
  // The onchain SOL price can come from an off market pool (seen: MONERO / SOL, about 3.6% high),
  // which makes fair quotes look bad. Use CoinGecko's aggregate price for SOL when it answers.
  if (out[SOL_MINT]) {
    const s = (await cgTry("/simple/price", { ids: "solana", vs_currencies: "usd", include_24hr_change: "true" }, 20))?.solana;
    if (n(s?.usd) !== null) out[SOL_MINT] = { ...out[SOL_MINT], price: n(s.usd), change24h: n(s.usd_24h_change) };
  }
  return out;
}

export type TokenInfo = {
  address: string;
  name: string;
  symbol: string;
  image: string | null;
  coinId: string | null;
  gtScore: number | null;
  gtVerified: boolean;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isHoneypot: string | null;
  holdersCount: number | null;
  top10Pct: number | null;
  devHoldingPct: number | null;
  categories: string[];
  websites: string[];
  description: string | null;
};

/** CoinGecko sends flags as "yes" | "no" | "unknown" (or booleans). "no" is a truthy string, so normalise here. */
function yesNo(v: unknown): "yes" | "no" | null {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s || s === "unknown") return null;
  return s === "no" || s === "false" ? "no" : "yes";
}

export async function tokenInfo(mint: string): Promise<TokenInfo> {
  const d = await cgGet(`/onchain/networks/solana/tokens/${mint}/info`, {}, 300);
  const a = d?.data?.attributes || {};
  return {
    address: a.address || mint,
    name: a.name || "Unknown",
    symbol: a.symbol || "?",
    image: a.image_url && a.image_url !== "missing.png" ? a.image_url : a.image?.small || null,
    coinId: a.coingecko_coin_id || null,
    gtScore: n(a.gt_score),
    gtVerified: !!a.gt_verified,
    mintAuthority: yesNo(a.mint_authority),
    freezeAuthority: yesNo(a.freeze_authority),
    isHoneypot: yesNo(a.is_honeypot),
    holdersCount: n(a.holders?.count),
    top10Pct: n(a.holders?.distribution_percentage?.top_10),
    devHoldingPct: n(a.developer_holding_percentage),
    categories: a.categories || [],
    websites: a.websites || [],
    description: a.description || null,
  };
}

export type PoolRow = {
  address: string;
  name: string;
  dex: string;
  priceUsd: number | null;
  reserveUsd: number | null;
  volume24h: number | null;
  change24h: number | null;
  createdAt: string | null;
  buys24h: number | null;
  sells24h: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
};

export function poolRow(p: any): PoolRow {
  const a = p?.attributes || {};
  return {
    address: a.address,
    name: a.name,
    dex: p?.relationships?.dex?.data?.id || "",
    priceUsd: n(a.base_token_price_usd),
    reserveUsd: n(a.reserve_in_usd),
    volume24h: n(a.volume_usd?.h24),
    change24h: n(a.price_change_percentage?.h24),
    createdAt: a.pool_created_at || null,
    buys24h: n(a.transactions?.h24?.buys),
    sells24h: n(a.transactions?.h24?.sells),
    fdvUsd: n(a.fdv_usd),
    marketCapUsd: n(a.market_cap_usd),
  };
}

/** Token market data with its top pools (one call). */
export async function tokenWithPools(mint: string) {
  const d = await cgGet(`/onchain/networks/solana/tokens/${mint}`, { include: "top_pools" }, 30);
  const a = d?.data?.attributes || {};
  const pools = (d?.included || []).filter((x: any) => x.type === "pool").map(poolRow);
  return {
    address: a.address || mint,
    name: a.name as string,
    symbol: a.symbol as string,
    image: (a.image_url && a.image_url !== "missing.png" ? a.image_url : null) as string | null,
    coinId: (a.coingecko_coin_id || null) as string | null,
    priceUsd: n(a.price_usd),
    fdvUsd: n(a.fdv_usd),
    marketCapUsd: n(a.market_cap_usd),
    reserveUsd: n(a.total_reserve_in_usd),
    volume24h: n(a.volume_usd?.h24),
    decimals: n(a.decimals),
    pools,
  };
}

export async function topHolders(mint: string, holders = 20) {
  const d = await cgGet(`/onchain/networks/solana/tokens/${mint}/top_holders`, { holders }, 300);
  return ((d?.data?.attributes?.holders || []) as any[]).map((h) => ({
    rank: h.rank as number,
    address: h.address as string,
    label: (h.label || null) as string | null,
    pct: n(h.percentage),
    valueUsd: n(h.value),
  }));
}

export async function tokenTrades(mint: string) {
  const d = await cgGet(`/onchain/networks/solana/tokens/${mint}/trades`, {}, 20);
  return ((d?.data || []) as any[]).map((t) => {
    const a = t.attributes || {};
    return {
      kind: a.kind as string,
      volumeUsd: n(a.volume_in_usd),
      at: a.block_timestamp as string,
      tx: a.tx_hash as string,
      from: a.tx_from_address as string,
    };
  });
}

/** Wallet holdings priced by CoinGecko (Analyst plan). */
export async function walletBalances(address: string) {
  const d = await cgGet(`/onchain/wallets/${address}/balances`, { networks: "solana", per_page: 100, value_usd_min: 0.5 }, 30);
  const a = d?.data?.attributes || {};
  const rows = ((a.balances || []) as any[]).map((b) => ({
    mint: (b.address === NATIVE_SOL ? SOL_MINT : b.address) as string,
    native: b.address === NATIVE_SOL,
    symbol: (b.symbol || "?") as string,
    name: (b.name || "") as string,
    coinId: (b.coingecko_coin_id || null) as string | null,
    amount: n(b.balance) ?? (n(b.balance_raw) ?? 0) / 10 ** (b.decimals || 0),
    priceUsd: n(b.price_usd),
    valueUsd: n(b.value_usd),
    change24h: n(b.h24_price_change_percentage),
    image: (b.image_url || null) as string | null,
  }));
  rows.sort((x, y) => (y.valueUsd || 0) - (x.valueUsd || 0));
  return { totalUsd: n(a.total_value_usd) ?? rows.reduce((s, r) => s + (r.valueUsd || 0), 0), rows };
}

export async function walletPnl(address: string) {
  const d = await cgGet(`/onchain/wallets/${address}/pnl`, { networks: "solana", per_page: 50 }, 120);
  const a = d?.data?.attributes || {};
  return {
    realized: n(a.total_realized_pnl_usd),
    unrealized: n(a.total_unrealized_pnl_usd),
    tokens: ((a.token_stats || []) as any[]).map((t) => ({
      mint: t.address as string,
      symbol: t.symbol as string,
      realized: n(t.realized_pnl_usd),
      unrealized: n(t.unrealized_pnl_usd),
      buys: n(t.total_buy_count),
      sells: n(t.total_sell_count),
    })),
  };
}

/** Logos and names for many mints in one call. */
export async function tokensMulti(mints: string[]) {
  const list = [...new Set(mints)].slice(0, 30);
  if (!list.length) return {} as Record<string, { symbol: string; name: string; image: string | null; priceUsd: number | null }>;
  const d = await cgGet(`/onchain/networks/solana/tokens/multi/${list.join(",")}`, {}, 300);
  const out: Record<string, { symbol: string; name: string; image: string | null; priceUsd: number | null }> = {};
  for (const t of (d?.data || []) as any[]) {
    const a = t.attributes || {};
    out[a.address] = { symbol: a.symbol, name: a.name, image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null, priceUsd: n(a.price_usd) };
  }
  return out;
}

/** Pool candles: timeframe day|hour|minute, aggregate e.g. 1, 4, 12. Returns [ts, o, h, l, c, v] rows oldest first. */
export async function poolOhlcv(pool: string, timeframe: "day" | "hour" | "minute" = "hour", aggregate = 1, limit = 168) {
  const d = await cgGet(`/onchain/networks/solana/pools/${pool}/ohlcv/${timeframe}`, { aggregate, limit, currency: "usd" }, 120);
  const list = ((d?.data?.attributes?.ohlcv_list || []) as number[][]).slice().sort((a, b) => a[0] - b[0]);
  return list;
}

export function attributionNote() {
  return "Data from CoinGecko API";
}

/** Search Solana tokens by name, symbol or address (onchain pool search), best liquidity first. */
export async function searchTokens(query: string) {
  const d = await cgTry("/onchain/search/pools", { query, network: "solana", include: "base_token" }, 120);
  const seen = new Map<string, { mint: string; symbol: string; name: string; image: string | null; liquidityUsd: number | null }>();
  for (const inc of (d?.included || []) as any[]) {
    if (inc.type !== "token") continue;
    const a = inc.attributes || {};
    if (!seen.has(a.address)) seen.set(a.address, { mint: a.address, symbol: a.symbol, name: a.name, image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null, liquidityUsd: null });
  }
  for (const p of (d?.data || []) as any[]) {
    const base = (p.relationships?.base_token?.data?.id || "").replace(/^solana_/, "");
    const t = seen.get(base);
    if (t) t.liquidityUsd = Math.max(t.liquidityUsd || 0, Number(p.attributes?.reserve_in_usd || 0));
  }
  return [...seen.values()].sort((a, b) => (b.liquidityUsd || 0) - (a.liquidityUsd || 0)).slice(0, 12);
}
