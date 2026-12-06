export function usd(n: number | null | undefined, opts: { compact?: boolean; digits?: number } = {}) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  const v = Number(n);
  if (opts.compact && Math.abs(v) >= 1000) {
    return "$" + Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v);
  }
  const d = opts.digits ?? (Math.abs(v) >= 1 ? 2 : Math.abs(v) >= 0.01 ? 4 : Math.abs(v) >= 0.0001 ? 6 : 10);
  return (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
}

export function pct(n: number | null | undefined, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  const v = Number(n);
  return (v > 0 ? "+" : "") + v.toFixed(digits) + "%";
}

export function num(n: number | null | undefined, compact = true) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  return Intl.NumberFormat("en-US", compact ? { notation: "compact", maximumFractionDigits: 2 } : { maximumFractionDigits: 6 }).format(Number(n));
}

export function shortAddr(a = "", n = 4) {
  return a.length > n * 2 + 2 ? `${a.slice(0, n)}…${a.slice(-n)}` : a;
}

export function tone(n: number | null | undefined) {
  if (n === null || n === undefined || Number.isNaN(Number(n)) || Number(n) === 0) return "";
  return Number(n) > 0 ? "up" : "down";
}

export function ago(iso: string | number | null | undefined) {
  if (!iso) return "—";
  const t = typeof iso === "number" ? iso : new Date(iso).getTime();
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export const isMint = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
