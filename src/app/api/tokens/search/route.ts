import { requireSession } from "@/lib/session";
import { searchTokens, tokensMulti } from "@/lib/cg";
import { isMint } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const q = new URL(req.url).searchParams.get("q")?.trim() || "";
  if (q.length < 2) return Response.json({ results: [] });
  try {
    if (isMint(q)) {
      const t = (await tokensMulti([q]))[q];
      return Response.json({ results: [{ mint: q, symbol: t?.symbol || q.slice(0, 4), name: t?.name || "Custom mint", image: t?.image || null, liquidityUsd: null }] });
    }
    return Response.json({ results: await searchTokens(q) });
  } catch (e: any) {
    return Response.json({ results: [], error: e?.message });
  }
}
