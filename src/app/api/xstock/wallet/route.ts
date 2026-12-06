import { requireSession } from "@/lib/session";
import { walletBalances, cgTry, SOL_MINT } from "@/lib/cg";
import { getBoard } from "@/lib/board";
import { onchainTokenBalances } from "@/lib/rpc";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The signed in wallet's tokenized stock exposure. Needs a wallet session.
// Holdings are read onchain from Solana (SPL Token and Token-2022 accounts) and priced from the gap board (CoinGecko).
// If the Solana RPC fails, it falls back to CoinGecko wallet balances and says so in `source`.
export async function GET() {
  const s = await requireSession();
  if (s instanceof Response) return s;
  try {
    const board = await getBoard();
    const byMint = new Map(board.rows.map((r) => [r.mint, r]));

    let source: "solana-rpc" | "coingecko" = "solana-rpc";
    let held: { mint: string; amount: number; valueUsd: number | null; priceUsd: number | null }[] = [];
    let totalUsd: number | null = null;
    let otherTokens = 0;
    try {
      const chain = await onchainTokenBalances(s.address);
      held = [...chain].filter(([m]) => byMint.has(m)).map(([mint, amount]) => ({ mint, amount, valueUsd: null, priceUsd: null }));
      otherTokens = [...chain.keys()].filter((m) => !byMint.has(m) && m !== SOL_MINT).length;
      // Whole wallet value is optional context from CoinGecko. The stock rows do not depend on it.
      totalUsd = (await cgTry<any>(`/onchain/wallets/${s.address}/balances`, { networks: "solana", per_page: 100, value_usd_min: 0.5 }, 30))?.data?.attributes?.total_value_usd ?? null;
      totalUsd = totalUsd === null ? null : Number(totalUsd);
    } catch {
      source = "coingecko";
      const bal = await walletBalances(s.address);
      held = bal.rows.filter((r) => byMint.has(r.mint)).map((r) => ({ mint: r.mint, amount: r.amount, valueUsd: r.valueUsd, priceUsd: r.priceUsd }));
      totalUsd = bal.totalUsd;
      otherTokens = bal.rows.filter((r) => !byMint.has(r.mint) && r.mint !== SOL_MINT).length;
    }

    const stocks = held
      .map((r) => {
        const row = byMint.get(r.mint)!;
        const value = r.valueUsd ?? (r.priceUsd ?? row.price ?? 0) * r.amount;
        const sinceUsd = row.sinceClosePct !== null && row.sinceClosePct > -100 ? value - value / (1 + row.sinceClosePct / 100) : null;
        return { mint: r.mint, symbol: row.symbol, ticker: row.ticker, name: row.name, image: row.image, amount: r.amount, valueUsd: value, sinceClosePct: row.sinceClosePct, sinceCloseUsd: sinceUsd, spreadPct: row.spreadPct, liquidityUsd: row.liquidityUsd };
      })
      .sort((a, b) => b.valueUsd - a.valueUsd);
    const stockTotal = stocks.reduce((x, y) => x + y.valueUsd, 0);
    const sinceTotal = stocks.reduce((x, y) => x + (y.sinceCloseUsd || 0), 0);
    const walletTotal = totalUsd !== null && totalUsd >= stockTotal ? totalUsd : stockTotal;
    return Response.json({ address: s.address, source, totalUsd: walletTotal, stockTotal, sinceTotal, sharePct: walletTotal ? (stockTotal / walletTotal) * 100 : 0, stocks, open: board.open, closeAt: board.closeAt, otherTokens });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
