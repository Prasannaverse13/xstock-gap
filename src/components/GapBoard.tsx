"use client";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RefreshCw, X } from "lucide-react";
import type { Row } from "@/lib/board";
import { isThin, rankable } from "@/lib/gap";
import { TokenCell } from "@/components/TokenCell";
import { CountUp, EASE, Reveal } from "@/components/ui";
import { useBoard } from "@/components/useBoard";
import { api, solscanAccount } from "@/lib/tx";
import { ago, num, pct, usd } from "@/lib/format";

type Detail = { pools: { address: string; name: string; dex: string; reserveUsd: number | null; volume24h: number | null; change24h: number | null }[]; gtScore: number | null; holders: number | null; top10Pct: number | null; mintAuthority: string | null; freezeAuthority: string | null };
type SortKey = "gap" | "liq" | "vol";

const tone = (v: number | null | undefined) => (v === null || v === undefined || v === 0 ? "" : v > 0 ? "pos" : "neg");

export function GapBar({ gap, domain, i, k, dim }: { gap: number | null; domain: number; i: number; k: string | number; dim?: boolean }) {
  const rm = useReducedMotion();
  const half = gap === null ? 0 : Math.min(Math.abs(gap) / domain, 1) * 50;
  return (
    <div className="gapcell" aria-label={gap === null ? "No gap" : `Gap ${pct(gap)}`}>
      <span className="zero" />
      {gap !== null && (
        <motion.span
          key={k}
          className={"bar " + (gap >= 0 ? "p" : "d")}
          style={{ width: `${half}%`, opacity: dim ? 0.6 : 1 }}
          initial={rm ? { opacity: 0 } : { scaleX: 0 }}
          animate={rm ? { opacity: dim ? 0.6 : 1 } : { scaleX: 1 }}
          transition={{ duration: rm ? 0.2 : 0.6, ease: EASE, delay: rm ? 0 : Math.min(i, 10) * 0.03 }}
        />
      )}
      <span className={"gapval " + (dim ? "" : tone(gap))}>{pct(gap)}</span>
    </div>
  );
}

export function GapBoard() {
  const { b, err, loading, load } = useBoard();
  const rm = useReducedMotion();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("gap");
  const [pick, setPick] = useState<Row | null>(null);

  const rows = useMemo(() => {
    const r = (b?.rows || []).filter((x) => !q || (x.ticker + x.name).toLowerCase().includes(q.toLowerCase()));
    const key = { gap: (x: Row) => Math.abs(x.spreadPct ?? 0), liq: (x: Row) => x.liquidityUsd ?? 0, vol: (x: Row) => x.volume24h ?? 0 }[sort];
    // Thin pools (under $100K) always sort after every other row, so they never top any list.
    const grp = (x: Row) => (isThin(x) ? 2 : rankable(x) ? 0 : 1);
    return [...r].sort((a, c) => grp(a) - grp(c) || key(c) - key(a));
  }, [b, q, sort]);

  const domain = useMemo(() => Math.max(1, Math.min(5, ...[Math.max(0, ...(b?.rows || []).filter(rankable).map((x) => Math.abs(x.spreadPct ?? 0)))])), [b]);

  const stats = useMemo(() => {
    const ok = (b?.rows || []).filter((x) => rankable(x) && x.spreadPct !== null);
    const prem = [...ok].filter((x) => (x.spreadPct ?? 0) > 0).sort((a, c) => (c.spreadPct ?? 0) - (a.spreadPct ?? 0))[0];
    const disc = [...ok].filter((x) => (x.spreadPct ?? 0) < 0).sort((a, c) => (a.spreadPct ?? 0) - (c.spreadPct ?? 0))[0];
    return { prem, disc, top: [...ok].sort((a, c) => Math.abs(c.spreadPct ?? 0) - Math.abs(a.spreadPct ?? 0)).slice(0, 8) };
  }, [b]);

  return (
    <>
      <section className="chapter chapter-indigo top-pad" data-tone="indigo" style={{ paddingBottom: 0 }}>
        <div className="wrap">
          <Reveal>
            {b && <span className={"market" + (b.open ? " open" : "")}><i />{b.open ? "NYSE open" : "NYSE closed"} · last close {new Date(b.closeAt).toUTCString().slice(5, 22)} UTC</span>}
            <h1 className="display" style={{ marginTop: 20, maxWidth: 820 }}>
              {b?.open ? "US market is open." : "US market is shut."} <span style={{ color: "#c7dcfe" }}>{b?.open ? "Gaps are live." : "Tokenized stocks keep trading."}</span>
            </h1>
          </Reveal>
          <Reveal delay={0.08} className="figs">
            <div>
              <div className="figure">{b ? <CountUp value={b.rows.length} format={(n) => String(Math.round(n))} /> : <span className="skel" style={{ display: "block", width: 90, height: 36 }} />}</div>
              <div className="caption">stocks tracked on Solana</div>
            </div>
            <div>
              <div className="figure">{!b ? <span className="skel" style={{ display: "block", width: 150, height: 36 }} /> : stats.prem ? <CountUp value={stats.prem.spreadPct!} format={(n) => pct(n)} /> : "—"}</div>
              <div className="caption">{stats.prem ? `${stats.prem.ticker} widest premium, onchain above aggregate` : "widest premium, pools of $100K or more"}</div>
            </div>
            <div>
              <div className="figure">{!b ? <span className="skel" style={{ display: "block", width: 150, height: 36 }} /> : stats.disc ? <CountUp value={stats.disc.spreadPct!} format={(n) => pct(n)} /> : "—"}</div>
              <div className="caption">{stats.disc ? `${stats.disc.ticker} widest discount, onchain below aggregate` : "widest discount, pools of $100K or more"}</div>
            </div>
          </Reveal>
        </div>
        <div className="strip" style={{ marginTop: 48 }} aria-label="Top gaps, pools of $100K or more">
          <div className="strip-track">
            {[0, 1].map((k) => (
              <span key={k} style={{ display: "inline-flex" }} aria-hidden={k === 1 || undefined}>
                {stats.top.length === 0 && <span className="strip-item">Top gaps appear here</span>}
                {stats.top.map((r) => <span className="strip-item" key={r.id}>{r.ticker} <span className={tone(r.spreadPct)}>{pct(r.spreadPct)}</span></span>)}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="chapter chapter-midnight" data-tone="midnight" style={{ paddingTop: 48 }}>
        <div className="wrap">
          <Reveal className="">
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 20 }}>
              <h2 className="display" style={{ fontSize: 32, marginRight: "auto", color: "#fff" }}>Gap board</h2>
              <input className="search" placeholder="Filter by ticker" aria-label="Filter by ticker" value={q} onChange={(e) => setQ(e.target.value)} />
              {(["gap", "liq", "vol"] as const).map((k) => (
                <button key={k} className={"pill pill-ghost pill-sm" + (sort === k ? " on" : "")} aria-pressed={sort === k} onClick={() => setSort(k)}>{{ gap: "Top gap", liq: "Liquidity", vol: "Volume" }[k]}</button>
              ))}
              <button className="pill pill-ghost pill-sm" onClick={load} disabled={loading}><RefreshCw className="icn" aria-hidden />Refresh</button>
            </div>
          </Reveal>
          {err && <div className="notice notice-error" role="alert" style={{ marginBottom: 12 }}>{err}</div>}
          {b?.notes.map((n2) => <div key={n2} className="notice" style={{ marginBottom: 12 }}>{n2}</div>)}
          <div className="board">
            <table>
              <colgroup><col style={{ width: "19%" }} /><col style={{ width: "11%" }} /><col style={{ width: "11%" }} /><col style={{ width: "26%" }} /><col style={{ width: "11%" }} /><col style={{ width: "11%" }} /></colgroup>
              <thead><tr><th>Stock</th><th className="r">Stock price</th><th className="r">Onchain price</th><th>Gap (onchain vs stock)</th><th className="r">Liquidity</th><th className="r">24h volume</th></tr></thead>
              <tbody>
                {!b && !err && [0, 1, 2, 3, 4, 5].map((i) => <tr key={i}><td colSpan={6}><span className="skel" style={{ display: "block", width: `${70 - i * 6}%` }} /></td></tr>)}
                {rows.map((r, i) => {
                  const thin = isThin(r);
                  return (
                    <motion.tr
                      key={r.id}
                      layout={rm ? false : "position"}
                      transition={{ duration: 0.45, ease: EASE }}
                      className={(pick?.id === r.id ? "pick " : "") + (thin ? "thin" : "")}
                      tabIndex={0}
                      role="button"
                      aria-label={`${r.ticker}, open details`}
                      onClick={() => setPick(r)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPick(r); } }}
                    >
                      <td className="c-tk keep"><div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}><div style={{ opacity: thin ? 0.45 : 1, minWidth: 0 }}><TokenCell image={r.image} symbol={r.ticker} name={r.name} /></div>{thin && <span className="chip-thin">thin pool</span>}</div></td>
                      <td className="r num" data-label="Stock price">{usd(r.price)}</td>
                      <td className="r num" data-label="Onchain price">{usd(r.dexPrice)}</td>
                      <td className="c-gap"><GapBar gap={r.spreadPct} domain={domain} i={i} k={`${b?.at}-${r.id}`} dim={thin} /></td>
                      <td className="r num" data-label="Liquidity">{usd(r.liquidityUsd, { compact: true })}</td>
                      <td className="r num" data-label="24h volume">{usd(r.volume24h, { compact: true })}</td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
            {b && !rows.length && <div className="empty">No tokenized stocks match.</div>}
          </div>
          <p className="attr" style={{ marginTop: 16 }}>Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>. Moves are tokenized prices, not the underlying stock. Gaps are computed by xStock Gap. Pools under $100K are dimmed and never rank.</p>
        </div>
      </section>

      <StockSheet row={pick} onClose={() => setPick(null)} />
    </>
  );
}

function PairChart({ r }: { r: Row }) {
  const pts = r.spark;
  if (pts.length < 2) return <div className="empty" style={{ padding: 24 }}>No 7 day chart.</div>;
  const refs = [r.dexPrice, r.closePrice].filter((x): x is number => x !== null);
  const all = [...pts, ...refs];
  const min = Math.min(...all), max = Math.max(...all), span = max - min || 1;
  const W = 420, H = 150;
  const y = (v: number) => H - 8 - ((v - min) / span) * (H - 16);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${((i / (pts.length - 1)) * W).toFixed(1)},${y(p).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${r.ticker} 7 day aggregate price with the onchain price and last close`}>
      <path d={d} fill="none" stroke="#c7dcfe" strokeWidth="1.5" />
      {r.closePrice !== null && <g><line x1="0" x2={W} y1={y(r.closePrice)} y2={y(r.closePrice)} stroke="#4655ff" strokeDasharray="4 4" /><text x="4" y={y(r.closePrice) - 4} fill="#8c9bff" fontSize="10" fontFamily="monospace">last close</text></g>}
      {r.dexPrice !== null && <g><line x1="0" x2={W} y1={y(r.dexPrice)} y2={y(r.dexPrice)} stroke={(r.spreadPct ?? 0) >= 0 ? "#18c29c" : "#ff6b5b"} strokeDasharray="2 3" /><text x={W - 4} y={y(r.dexPrice) - 4} textAnchor="end" fill="#c7dcfe" fontSize="10" fontFamily="monospace">onchain</text></g>}
    </svg>
  );
}

function StockSheet({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const rm = useReducedMotion();
  const [det, setDet] = useState<Detail | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!row) return;
    setDet(null); setErr("");
    api<Detail>(`/api/xstock/stock?mint=${row.mint}`).then(setDet).catch((e) => setErr(e.message));
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [row, onClose]);
  return (
    <AnimatePresence>
      {row && (
        <>
          <motion.div className="sheet-back" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE }} />
          <motion.aside className="sheet" role="dialog" aria-modal="true" aria-label={`${row.ticker} detail`} initial={rm ? { opacity: 0 } : { x: "100%" }} animate={rm ? { opacity: 1 } : { x: 0 }} exit={rm ? { opacity: 0 } : { x: "100%" }} transition={{ duration: 0.5, ease: EASE }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <TokenCell image={row.image} symbol={row.ticker} name={row.name} />
              <button className="pill pill-ghost pill-sm" onClick={onClose} autoFocus aria-label="Close detail"><X className="icn" aria-hidden />Close</button>
            </div>
            <div className="figure" style={{ marginTop: 8 }}>{usd(row.price)}</div>
            <div className="caption">{pct(row.sinceClosePct)} since the last US close</div>
            <div style={{ margin: "20px 0" }}><PairChart r={row} /></div>
            <div>
              <div className="kv"><span className="k">Stock price (aggregate)</span><span className="v">{usd(row.price)}</span></div>
              <div className="kv"><span className="k">Onchain price</span><span className="v">{usd(row.dexPrice)} <span className={tone(row.spreadPct)}>({pct(row.spreadPct)})</span></span></div>
              <div className="kv"><span className="k">Last US close</span><span className="v">{usd(row.closePrice)}</span></div>
              <div className="kv"><span className="k">All issuer price</span><span className="v">{usd(row.rwaPrice)} ({pct(row.rwaSpreadPct)})</span></div>
              <div className="kv"><span className="k">24h volume</span><span className="v">{usd(row.volume24h, { compact: true })}</span></div>
              <div className="kv"><span className="k">Market cap</span><span className="v">{usd(row.marketCap, { compact: true })}</span></div>
              <div className="kv"><span className="k">Updated</span><span className="v">{ago(row.updatedAt)}</span></div>
            </div>
            <h3 style={{ fontWeight: 500, fontSize: 18, margin: "24px 0 4px" }}>Solana pools</h3>
            {!det && !err && <div style={{ display: "grid", gap: 10, padding: "8px 0" }}>{[0, 1, 2].map((i) => <span key={i} className="skel" style={{ display: "block" }} />)}</div>}
            {err && <div className="notice">{err}</div>}
            {det && (
              <div>
                {det.pools.map((p) => {
                  const thin = p.reserveUsd !== null && p.reserveUsd < 100_000;
                  return (
                    <div key={p.address} className={"kv poolrow" + (thin ? " thin" : "")}>
                      <span className="k">{p.name} · {p.dex} {thin && <span className="chip-thin" style={{ marginLeft: 6 }}>thin pool</span>}</span>
                      <span className="v">{usd(p.reserveUsd, { compact: true })}</span>
                    </div>
                  );
                })}
                <div className="kv"><span className="k">GT Score (CoinGecko)</span><span className="v">{det.gtScore ?? "—"}</span></div>
                <div className="kv"><span className="k">Holders</span><span className="v">{num(det.holders)}</span></div>
                <div className="kv"><span className="k">Mint authority</span><span className="v">{det.mintAuthority === "yes" ? "active" : det.mintAuthority === "no" ? "revoked" : "—"}</span></div>
              </div>
            )}
            <p style={{ marginTop: 16 }}><a href={solscanAccount(row.mint)} target="_blank" rel="noreferrer" style={{ color: "#c7dcfe" }}>Mint on Solscan</a></p>
            <p className="attr">Data from CoinGecko API.</p>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
