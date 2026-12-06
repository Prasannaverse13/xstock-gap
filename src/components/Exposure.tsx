"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { isThin } from "@/lib/gap";
import { TokenCell } from "@/components/TokenCell";
import { CountUp, EASE, Reveal } from "@/components/ui";
import { api } from "@/lib/tx";
import { num, pct, usd } from "@/lib/format";

type Stock = { mint: string; symbol: string; ticker: string; name: string; image: string | null; amount: number; valueUsd: number; sinceClosePct: number | null; sinceCloseUsd: number | null; spreadPct: number | null; liquidityUsd: number | null };
type Res = { source: "solana-rpc" | "coingecko"; totalUsd: number; stockTotal: number; sinceTotal: number; sharePct: number; open: boolean; otherTokens: number; stocks: Stock[] };
const RAMP = ["#2e21de", "#4655ff", "#7a89ff", "#a4b4ff", "#c7dcfe", "#e5efff"];
const tone = (v: number | null | undefined) => (!v ? "" : v > 0 ? "pos" : "neg");

export function Exposure() {
  const rm = useReducedMotion();
  const [r, setR] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api<Res>("/api/xstock/wallet").then(setR).catch((e) => setErr(e.message)); }, []);
  const total = r?.stocks.reduce((s, x) => s + x.valueUsd, 0) || 0;

  return (
    <>
      <section className="chapter chapter-indigo top-pad" data-tone="indigo">
        <div className="wrap">
          <Reveal><h1 className="display" style={{ maxWidth: 760 }}>Your tokenized stocks. <span style={{ color: "#c7dcfe" }}>Read from your wallet.</span></h1></Reveal>
          <Reveal delay={0.08} className="figs" >
            {[
              { v: r ? <CountUp value={r.totalUsd} format={(n) => usd(n, { compact: true })} /> : null, c: "wallet value" },
              { v: r ? <CountUp value={r.stockTotal} format={(n) => usd(n, { compact: true })} /> : null, c: r ? `tokenized stocks, ${r.sharePct.toFixed(1)}% of wallet` : "tokenized stocks" },
              { v: r ? <CountUp value={r.sinceTotal} format={(n) => usd(n)} /> : null, c: "since the last US close" },
            ].map((f, i) => (
              <div key={i}><div className="figure">{f.v ?? <span className="skel" style={{ display: "block", width: 130, height: 36 }} />}</div><div className="caption">{f.c}</div></div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="chapter chapter-ice" data-tone="ice" style={{ paddingTop: 48 }}>
        <div className="wrap">
          {err && <div className="notice notice-error" role="alert">{err}</div>}
          {!r && !err && <div className="stack-bar" aria-busy="true"><span className="skel" style={{ width: "100%", height: "100%", borderRadius: 16, background: "rgba(1,0,31,0.08)" }} /></div>}
          {r && !r.stocks.length && <div className="panel-light empty" style={{ color: "#656578" }}>No tokenized stocks found in this wallet. {r.otherTokens} other tokens were read.</div>}
          {r && r.stocks.length > 0 && (
            <>
              <div className="stack-bar" role="img" aria-label="Share of tokenized stock value by holding">
                {r.stocks.map((s, i) => (
                  <motion.div key={s.mint} title={`${s.ticker} ${((s.valueUsd / total) * 100).toFixed(1)}%`} style={{ flex: Math.max(s.valueUsd, total * 0.01), background: RAMP[Math.min(i, RAMP.length - 1)] }}
                    initial={rm ? { opacity: 0 } : { scaleX: 0 }} animate={rm ? { opacity: 1 } : { scaleX: 1 }} transition={{ duration: rm ? 0.2 : 0.6, ease: EASE, delay: rm ? 0 : Math.min(i, 10) * 0.03 }} />
                ))}
              </div>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", margin: "12px 0 28px", fontSize: 13, color: "#656578" }}>
                {r.stocks.slice(0, 6).map((s, i) => <span key={s.mint} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: RAMP[Math.min(i, RAMP.length - 1)], border: "1px solid rgba(1,0,31,0.15)" }} />{s.ticker} {((s.valueUsd / total) * 100).toFixed(1)}%</span>)}
              </div>
              <div className="panel-light" style={{ overflow: "hidden" }}>
                <div className="row-card head"><span>Stock</span><span className="r">Amount</span><span className="r">Value</span><span className="r">Since close</span><span className="r">Gap</span></div>
                {r.stocks.map((s) => {
                  const thin = isThin(s);
                  return (
                    <div key={s.mint} className={"row-card" + (thin ? " thin" : "")}>
                      <div className="keep" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}><div style={{ opacity: thin ? 0.45 : 1 }}><TokenCell image={s.image} symbol={s.ticker} name={s.name} /></div>{thin && <span className="chip-thin">thin pool</span>}</div>
                      <span className="r num">{num(s.amount)}</span>
                      <span className="r num">{usd(s.valueUsd)}</span>
                      <span className={"r num " + tone(s.sinceClosePct)}>{pct(s.sinceClosePct)}{s.sinceCloseUsd !== null ? <span style={{ color: "#656578" }}> ({usd(s.sinceCloseUsd)})</span> : null}</span>
                      <span className="r num">{pct(s.spreadPct)}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          <p className="attr" style={{ marginTop: 16 }}>{r?.source === "coingecko" ? "Holdings from CoinGecko wallet balances (the Solana RPC did not answer)." : "Holdings read onchain from your Solana token accounts (SPL Token and Token-2022)."} Prices and gaps from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>. Pools under $100K are dimmed.</p>
        </div>
      </section>
    </>
  );
}
