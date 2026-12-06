import { tokenWithPools, topHolders, tokenInfo } from "@/lib/cg";
import { getBoard } from "@/lib/board";
import { isMint } from "@/lib/format";
import { limited, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const cache = new Map<string, { at: number; body: unknown }>();
const TTL = 120_000;

// Public. Detail for one tokenized stock: pools, safety fields, top holders.
// Only mints that are on the board are served, so the route cannot be used to spend CoinGecko quota on arbitrary tokens.
export async function GET(req: Request) {
  if (limited(req, "stock", 60)) return tooMany();
  const mint = new URL(req.url).searchParams.get("mint") || "";
  if (!isMint(mint)) return Response.json({ error: "Bad mint" }, { status: 400 });
  const hit = cache.get(mint);
  const headers = { "cache-control": "public, s-maxage=120, stale-while-revalidate=300" };
  if (hit && Date.now() - hit.at < TTL) return Response.json(hit.body, { headers });
  const board = await getBoard().catch(() => null);
  if (!board || !board.rows.some((r) => r.mint === mint)) return Response.json({ error: "This token is not on the board." }, { status: 404 });
  const [t, info, holders] = await Promise.all([
    tokenWithPools(mint).catch(() => null),
    tokenInfo(mint).catch(() => null),
    topHolders(mint, 5).catch(() => []),
  ]);
  if (!t && !info) return Response.json({ error: "CoinGecko returned nothing for this token." }, { status: 502 });
  const body = {
    pools: (t?.pools || []).slice(0, 5),
    reserveUsd: t?.reserveUsd ?? null,
    gtScore: info?.gtScore ?? null,
    holders: info?.holdersCount ?? null,
    top10Pct: info?.top10Pct ?? null,
    mintAuthority: info?.mintAuthority ?? null,
    freezeAuthority: info?.freezeAuthority ?? null,
    topHolders: holders,
  };
  cache.set(mint, { at: Date.now(), body });
  if (cache.size > 200) cache.delete(cache.keys().next().value as string);
  return Response.json(body, { headers });
}
