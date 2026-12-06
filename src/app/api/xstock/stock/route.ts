import { requireSession } from "@/lib/session";
import { tokenWithPools, topHolders, tokenInfo, cgTry } from "@/lib/cg";
import { isMint } from "@/lib/format";

export const dynamic = "force-dynamic";

// Detail for one tokenized stock: pools, safety fields, top holders.
export async function GET(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const mint = new URL(req.url).searchParams.get("mint") || "";
  if (!isMint(mint)) return Response.json({ error: "Bad mint" }, { status: 400 });
  const [t, info, holders] = await Promise.all([
    tokenWithPools(mint).catch(() => null),
    tokenInfo(mint).catch(() => null),
    topHolders(mint, 5).catch(() => []),
  ]);
  void cgTry;
  if (!t && !info) return Response.json({ error: "CoinGecko returned nothing for this token." }, { status: 502 });
  return Response.json({
    pools: (t?.pools || []).slice(0, 5),
    reserveUsd: t?.reserveUsd ?? null,
    gtScore: info?.gtScore ?? null,
    holders: info?.holdersCount ?? null,
    top10Pct: info?.top10Pct ?? null,
    mintAuthority: info?.mintAuthority ?? null,
    freezeAuthority: info?.freezeAuthority ?? null,
    topHolders: holders,
  });
}
