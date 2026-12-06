import { requireSession } from "@/lib/session";
import { walletBalances, SOL_MINT } from "@/lib/cg";
import { buildBoard } from "@/lib/board";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The signed in wallet's tokenized stock exposure, from CoinGecko wallet balances.
export async function GET() {
  const s = await requireSession();
  if (s instanceof Response) return s;
  try {
    const [bal, board] = await Promise.all([walletBalances(s.address), buildBoard()]);
    const byMint = new Map(board.rows.map((r) => [r.mint, r]));
    const stocks = bal.rows
      .filter((r) => byMint.has(r.mint))
      .map((r) => {
        const row = byMint.get(r.mint)!;
        const value = r.valueUsd ?? (r.priceUsd ?? row.price ?? 0) * r.amount;
        const sinceUsd = row.sinceClosePct !== null && row.sinceClosePct > -100 ? value - value / (1 + row.sinceClosePct / 100) : null;
        return { mint: r.mint, symbol: row.symbol, ticker: row.ticker, name: row.name, image: row.image, amount: r.amount, valueUsd: value, sinceClosePct: row.sinceClosePct, sinceCloseUsd: sinceUsd, spreadPct: row.spreadPct, liquidityUsd: row.liquidityUsd };
      })
      .sort((a, b) => b.valueUsd - a.valueUsd);
    const stockTotal = stocks.reduce((x, y) => x + y.valueUsd, 0);
    const sinceTotal = stocks.reduce((x, y) => x + (y.sinceCloseUsd || 0), 0);
    return Response.json({ address: s.address, totalUsd: bal.totalUsd, stockTotal, sinceTotal, sharePct: bal.totalUsd ? (stockTotal / bal.totalUsd) * 100 : 0, stocks, open: board.open, closeAt: board.closeAt, otherTokens: bal.rows.filter((r) => !byMint.has(r.mint) && r.mint !== SOL_MINT).length });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
