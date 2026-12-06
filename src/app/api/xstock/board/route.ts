import { requireSession } from "@/lib/session";
import { buildBoard } from "@/lib/board";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const s = await requireSession();
  if (s instanceof Response) return s;
  try {
    return Response.json(await buildBoard());
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
