"use client";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { Prism } from "./Prism";
import { Reveal } from "./ui";
import { APP } from "@/app.config";

const SAMPLE = [
  { sym: "NVDAx", px: "$187.42", gap: 0.62 },
  { sym: "TSLAx", px: "$412.08", gap: -0.48 },
  { sym: "AAPLx", px: "$231.55", gap: 0.18 },
];

function Plane({ d, mx, my, i }: { d: (typeof SAMPLE)[number]; mx: ReturnType<typeof useSpring>; my: ReturnType<typeof useSpring>; i: number }) {
  const depth = 0.6 + i * 0.2;
  const ry = useTransform(mx, (v) => v * 6 * depth);
  const rx = useTransform(my, (v) => -v * 6 * depth);
  const half = Math.min(Math.abs(d.gap) / 1, 1) * 50;
  return (
    <motion.div className="plane" style={{ rotateY: ry, rotateX: rx, y: i === 1 ? -14 : 0, rotateZ: (i - 1) * 1.5 }}>
      <div className="sym">{d.sym} · sample</div>
      <div className="px">{d.px}</div>
      <div style={{ fontSize: 13, color: "rgba(199,220,254,0.7)", marginBottom: 12 }}>stock price</div>
      <div style={{ position: "relative", height: 12 }}>
        <span style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 1, background: "rgba(199,220,254,0.45)" }} />
        <span style={{ position: "absolute", top: 2, height: 8, borderRadius: 999, width: `${half}%`, [d.gap >= 0 ? "left" : "right"]: "50%", background: d.gap >= 0 ? "#18c29c" : "#ff6b5b" } as React.CSSProperties} />
      </div>
      <div className="mono" style={{ fontSize: 12, marginTop: 8, color: d.gap >= 0 ? "#18c29c" : "#ff6b5b" }}>{d.gap > 0 ? "+" : ""}{d.gap.toFixed(2)}% onchain gap</div>
    </motion.div>
  );
}

/** Tilted module hero: three dark stock planes with mouse parallax (max 6deg) over a two line promise. */
export function Cover({ children }: { children: React.ReactNode }) {
  const rm = useReducedMotion();
  const x = useMotionValue(0), y = useMotionValue(0);
  const mx = useSpring(x, { stiffness: 90, damping: 20 }), my = useSpring(y, { stiffness: 90, damping: 20 });
  return (
    <section className="chapter chapter-indigo hero-in top-pad" data-tone="indigo"
      onMouseMove={(e) => { if (rm) return; const r = e.currentTarget.getBoundingClientRect(); x.set(((e.clientX - r.left) / r.width - 0.5) * 2); y.set(((e.clientY - r.top) / r.height - 0.5) * 2); }}>
      <Prism style={{ opacity: 0.7 }} />
      <div className="wrap" style={{ position: "relative" }}>
        <Reveal><div className="planes">{SAMPLE.map((d, i) => <Plane key={d.sym} d={d} mx={mx} my={my} i={i} />)}</div></Reveal>
        <Reveal delay={0.1}>
          <h1 className="statement">{APP.headline[0]}<br /><span style={{ color: "#c7dcfe" }}>{APP.headline[1]}</span></h1>
        </Reveal>
        <Reveal delay={0.18}><p className="body" style={{ maxWidth: 560, margin: "24px auto 0", color: "rgba(255,255,255,0.82)" }}>{APP.tagline}</p></Reveal>
        <Reveal delay={0.26}>{children}</Reveal>
      </div>
    </section>
  );
}
