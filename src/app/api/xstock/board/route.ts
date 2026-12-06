import { getBoard } from "@/lib/board";
import { limited, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Public. No sign in. One cached CoinGecko build serves everyone (server cache 60s, CDN cache 60s).
export async function GET(req: Request) {
  if (limited(req, "board", 120)) return tooMany();
  try {
    return Response.json(await getBoard(), { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
