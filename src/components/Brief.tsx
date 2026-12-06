"use client";
import { useState } from "react";
import { Send, Copy } from "lucide-react";
import { api } from "@/lib/tx";
import { useAddress, useToast } from "@/components/AppShell";
import { Prism } from "@/components/Prism";
import { CountUp, Reveal } from "@/components/ui";
import { useBoard } from "@/components/useBoard";
import { rankable } from "@/lib/gap";
import { pct } from "@/lib/format";

export function Brief() {
  const toast = useToast();
  const signedIn = !!useAddress();
  const { b } = useBoard(5 * 60_000);
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<{ text: string; mode: string; model: string | null } | null>(null);
  const [err, setErr] = useState("");
  async function go(telegram = false) {
    setBusy(true); setErr("");
    try {
      const x = await api<{ text: string; mode: string; model: string | null; sent: boolean }>("/api/xstock/brief", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ telegram }) });
      setR(x); if (x.sent) toast("Sent to Telegram");
    } catch (e: any) { setErr(e.message); toast(e.message, true); } finally { setBusy(false); }
  }
  const ok = (b?.rows || []).filter((x) => rankable(x) && x.spreadPct !== null);
  const prem = [...ok].sort((a, c) => (c.spreadPct ?? 0) - (a.spreadPct ?? 0))[0];
  const disc = [...ok].sort((a, c) => (a.spreadPct ?? 0) - (c.spreadPct ?? 0))[0];

  return (
    <>
      <section className="chapter chapter-wash fan-head top-pad" data-tone="ice" style={{ paddingBottom: 72 }}>
        <Prism style={{ opacity: 0.55, bottom: -260 }} />
        <div className="wrap">
          <Reveal>
            <h1 className="display" style={{ maxWidth: 760, color: "#01001f" }}>One short note. <span style={{ color: "#2e21de" }}>Every number from CoinGecko.</span></h1>
            <p className="body" style={{ maxWidth: 560, color: "#656578", marginTop: 16 }}>Builds a brief from the live gap board: market state, biggest movers since the last US close, widest venue gaps. Pools under $100K are never included.</p>
          </Reveal>
          <Reveal delay={0.08} className="figs" style={{ borderTopColor: "rgba(1,0,31,0.12)" }}>
            <div><div className="figure" style={{ color: "#2e21de" }}>{b ? <CountUp value={b.rows.length} format={(n) => String(Math.round(n))} /> : "—"}</div><div className="caption">stocks tracked</div></div>
            <div><div className="figure" style={{ color: "#2e21de" }}>{prem ? <CountUp value={prem.spreadPct!} format={(n) => pct(n)} /> : "—"}</div><div className="caption">{prem ? `${prem.ticker} widest premium` : "widest premium"}</div></div>
            <div><div className="figure" style={{ color: "#2e21de" }}>{disc ? <CountUp value={disc.spreadPct!} format={(n) => pct(n)} /> : "—"}</div><div className="caption">{disc ? `${disc.ticker} widest discount` : "widest discount"}</div></div>
          </Reveal>
        </div>
      </section>
      <section className="chapter chapter-ice" data-tone="ice" style={{ paddingTop: 48 }}>
        <div className="wrap">
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 32 }}>
            <button className="pill pill-primary" onClick={() => go(false)} disabled={busy}>{busy ? "Building…" : "Build brief"}</button>
            {signedIn
              ? <button className="pill pill-ghost" onClick={() => go(true)} disabled={busy}><Send className="icn" aria-hidden />Build and send to Telegram</button>
              : <span className="caption" style={{ alignSelf: "center" }}>Connect a wallet (My exposure) to send the brief to Telegram.</span>}
          </div>
          {err && <div className="notice notice-error" role="alert">{err}</div>}
          {busy && <div style={{ display: "grid", gap: 14, maxWidth: 680 }}>{[96, 100, 84, 92, 60].map((w, i) => <span key={i} className="skel" style={{ width: `${w}%`, height: 18, background: "rgba(1,0,31,0.08)" }} />)}</div>}
          {!r && !busy && !err && <div className="panel-light empty" style={{ color: "#656578" }}>Your brief appears here.</div>}
          {r && !busy && (
            <Reveal>
              <div className="caption" style={{ marginBottom: 16 }}>{r.mode === "ai" ? `Written by ${r.model}` : "Rule based, set AI_API_KEY for a written version"}</div>
              {r.text.split("\n").map((l, i) => <p key={i} className="briefp">{l}</p>)}
              <button className="pill pill-ghost pill-sm" style={{ marginTop: 12 }} onClick={() => { navigator.clipboard.writeText(r.text); toast("Copied"); }}><Copy className="icn" aria-hidden />Copy</button>
            </Reveal>
          )}
        </div>
      </section>
    </>
  );
}
