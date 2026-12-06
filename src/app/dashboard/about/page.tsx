import { Reveal } from "@/components/ui";

export default function Page() {
  const rows: [string, string][] = [
    ["Tokenized stocks", "GET /coins/markets with category xstocks-ecosystem and tokenized-stock, 7 day hourly sparkline"],
    ["Solana mints", "GET /coins/list?include_platform=true, kept when the coin has a solana platform"],
    ["DEX price and liquidity", "GET /onchain/simple/networks/solana/token_price"],
    ["All issuer price", "GET /rwas/markets?asset_type=stock"],
    ["Pools and safety", "GET /onchain/networks/solana/tokens/{mint} and /info and /top_holders"],
    ["Your exposure", "Solana RPC getParsedTokenAccountsByOwner (SPL Token and Token-2022), priced from the board. GET /onchain/wallets/{address}/balances for wallet total and as fallback"],
  ];
  return (
    <>
      <section className="chapter chapter-indigo top-pad" data-tone="indigo">
        <div className="wrap"><Reveal><h1 className="display" style={{ maxWidth: 760 }}>How the gap <span style={{ color: "#c7dcfe" }}>is measured.</span></h1></Reveal></div>
      </section>
      <section className="chapter chapter-ice" data-tone="ice">
        <div className="wrap" style={{ display: "grid", gap: 48, gridTemplateColumns: "minmax(0,1fr)" }}>
          <Reveal>
            <div style={{ maxWidth: 680, display: "grid", gap: 16, fontSize: 18, lineHeight: 1.4 }}>
              <p style={{ margin: 0 }}><b style={{ fontWeight: 500 }}>Gap</b> is the onchain pool price against the aggregate price, shown as a bar from a zero line: right is a premium, left is a discount. Pools under $100K liquidity are dimmed with a thin pool chip and never rank in the gap list or the brief.</p>
              <p style={{ margin: 0 }}><b style={{ fontWeight: 500 }}>Since close</b> compares the latest aggregate price with the price at the last 16:00 New York close, read from the hourly sparkline. It shows how a tokenized stock traded while the underlying market was shut.</p>
              <p style={{ margin: 0, color: "#656578" }}>These are tokenized prices, not the underlying stock price. US holidays are not modelled. All gaps and moves are computed by xStock Gap, not by CoinGecko.</p>
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <h2 className="display" style={{ fontSize: 32, marginBottom: 16 }}>CoinGecko endpoints used</h2>
            {rows.map(([k, v]) => <div key={k} className="mrow"><span className="k">{k}</span><span className="v">{v}</span></div>)}
            <p className="attr" style={{ marginTop: 16 }}>Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>.</p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
