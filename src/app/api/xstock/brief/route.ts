import { requireSession } from "@/lib/session";
import { buildBoard, briefFacts } from "@/lib/board";
import { chat, aiEnabled, aiModel } from "@/lib/ai";
import { sendTelegram } from "@/lib/telegram";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const pc = (v: number | null) => (v === null ? "n/a" : `${v > 0 ? "+" : ""}${v.toFixed(2)}%`);

export async function POST(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const b = (await req.json().catch(() => null)) ?? {};
  try {
    const board = await buildBoard();
    const f = briefFacts(board);
    const state = board.open ? "US market is open." : `US market is closed. It opens ${new Date(board.nextOpen).toUTCString()}.`;
    const lines = [
      `xStock Gap brief. ${state}`,
      `Tracked: ${f.count} tokenized stocks on Solana. Average move since last US close: ${pc(f.avg)}.`,
      `Biggest gainers: ${f.up.map((r) => `${r.ticker} ${pc(r.sinceClosePct)}`).join(", ") || "none"}.`,
      `Biggest losers: ${f.down.map((r) => `${r.ticker} ${pc(r.sinceClosePct)}`).join(", ") || "none"}.`,
      `Widest DEX vs aggregate spread: ${f.wide.map((r) => `${r.ticker} ${pc(r.spreadPct)}`).join(", ") || "none"}.`,
      "Data: CoinGecko API. Moves are tokenized prices, not the underlying stock.",
    ].filter(Boolean);
    let text = lines.join("\n");
    let mode: "ai" | "rules" = "rules";
    if (aiEnabled()) {
      try {
        const r = await chat(
          [
            { role: "system", content: "You write a short morning brief for tokenized stock traders. Use only the data given. Keep every number exactly as given. Max 120 words. Plain sentences, no hype, no advice. End with: Data: CoinGecko API." },
            { role: "user", content: text },
          ],
          { temperature: 0.2, maxTokens: 400 }
        );
        if (r.content?.trim()) { text = r.content.trim(); mode = "ai"; }
      } catch {}
    }
    let sent = false;
    if (b.telegram) { await sendTelegram(text); sent = true; }
    return Response.json({ text, mode, model: mode === "ai" ? aiModel() : null, sent, at: Date.now() });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
