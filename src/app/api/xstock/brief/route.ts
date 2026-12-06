import { getSession } from "@/lib/session";
import { getBoard, briefFacts } from "@/lib/board";
import { limited, tooMany } from "@/lib/ratelimit";
import { chat, aiEnabled, aiModel } from "@/lib/ai";
import { sendTelegram } from "@/lib/telegram";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const pc = (v: number | null) => (v === null ? "n/a" : `${v > 0 ? "+" : ""}${v.toFixed(2)}%`);

// Cached brief text, shared by all visitors for 5 minutes, so a public page cannot run up AI or CoinGecko cost.
let briefCache: { at: number; out: { text: string; mode: "ai" | "rules"; model: string | null } } | null = null;

// Public: anyone can build the brief. Sending it to Telegram needs a wallet sign in, because it posts to the owner's chat.
export async function POST(req: Request) {
  if (limited(req, "brief", 20)) return tooMany();
  const s = await getSession();
  const b = (await req.json().catch(() => null)) ?? {};
  if (b.telegram && !s) return Response.json({ error: "Sign in with your wallet to send the brief to Telegram." }, { status: 401 });
  try {
    if (briefCache && Date.now() - briefCache.at < 5 * 60_000) {
      let sent = false;
      if (b.telegram) { await sendTelegram(briefCache.out.text); sent = true; }
      return Response.json({ ...briefCache.out, sent, at: briefCache.at });
    }
    const board = await getBoard();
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
    const out = { text, mode, model: mode === "ai" ? aiModel() : null };
    briefCache = { at: Date.now(), out };
    let sent = false;
    if (b.telegram) { await sendTelegram(text); sent = true; }
    return Response.json({ ...out, sent, at: Date.now() });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
