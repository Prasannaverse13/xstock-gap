"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LogOut } from "lucide-react";
import { useWallet } from "./WalletProvider";
import { MetaMaskFox } from "./SignIn";
import { APP } from "@/app.config";
import { shortAddr } from "@/lib/format";

type Toast = { id: number; text: string; err?: boolean };
const ToastCtx = createContext<(text: string, err?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

const SessionCtx = createContext<string>("");
/** The signed in wallet address (from the server session). */
export const useAddress = () => useContext(SessionCtx);

export function Brand() {
  return (
    <Link href="/" className="cap-brand">
      <span className="cap-mark">{APP.mark}</span>
      <span>{APP.name}</span>
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="footer" data-tone="midnight">
      <div className="wrap">
        <span>{APP.name} · {APP.track} · Long Tail hackathon</span>
        <span>Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a></span>
      </div>
    </footer>
  );
}

/** Floating capsule. Shrinks 52 to 44px after 40px of scroll and switches glass tone over midnight chapters. */
export function Capsule({ children, tone0 = "light" }: { children: React.ReactNode; tone0?: "light" | "dark" }) {
  const [small, setSmall] = useState(false);
  const [tone, setTone] = useState<"light" | "dark">(tone0);
  useEffect(() => {
    let raf = 0;
    const run = () => {
      setSmall(window.scrollY > 40);
      const els = document.elementsFromPoint(window.innerWidth / 2, 34);
      const hit = els.map((e) => e.closest("[data-tone]")).find(Boolean) as HTMLElement | undefined;
      if (hit) setTone(hit.dataset.tone === "midnight" ? "dark" : "light");
    };
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run); };
    run();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return <header className={`capsule ${tone === "dark" ? "t-dark" : "t-light"} ${small ? "small" : ""}`}>{children}</header>;
}

/** address is "" for a visitor who has not signed in. The board is public, only My exposure needs a wallet. */
export function AppShell({ address, children }: { address: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const w = useWallet();
  const rm = useReducedMotion();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [leaving, setLeaving] = useState(false);

  const toast = useCallback((text: string, err?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, err }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  // No automatic wallet popup here. Pages call w.connect(true) only when a signature is needed.

  async function disconnect() {
    setLeaving(true);
    await w.disconnect();
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/dashboard");
    router.refresh();
  }

  const mismatch = !!address && w.address && w.address !== address;

  return (
    <SessionCtx.Provider value={address}>
      <ToastCtx.Provider value={toast}>
        <Capsule>
          <Brand />
          <nav className="cap-nav" aria-label="Main">
            {APP.nav.map((n) => (
              <Link key={n.href} href={n.href} className={pathname === n.href ? "active" : ""} aria-current={pathname === n.href ? "page" : undefined}>{n.label}</Link>
            ))}
          </nav>
          <div className="cap-r">
            {!address && <Link href="/dashboard/wallet" className="npill npill-out"><MetaMaskFox size={14} />Connect wallet</Link>}
            {address && <><span className="npill" title={address}>
              <MetaMaskFox size={14} />
              {shortAddr(address)}
              <span className={`tick ${w.address ? "on" : ""}`} title={w.address ? "MetaMask connected" : "MetaMask not connected in this tab"} />
            </span>
            <button className="npill npill-out" onClick={disconnect} disabled={leaving}>
              <LogOut className="icn" aria-hidden />
              {leaving ? "Leaving…" : "Disconnect wallet"}
            </button></>}
          </div>
        </Capsule>
        {mismatch && (
          <div className="wrap" style={{ position: "relative", zIndex: 5, paddingTop: 84, marginBottom: -70 }}>
            <div className="notice notice-error">MetaMask switched to {shortAddr(w.address!)}. You are signed in as {shortAddr(address)}. Disconnect and sign in again to use the new account.</div>
          </div>
        )}
        <main>{children}</main>
        <Footer />
        <div className="toast-wrap" role="status" aria-live="polite">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div key={t.id} className={`toast ${t.err ? "err" : ""}`} initial={rm ? { opacity: 0 } : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: [0.19, 1, 0.22, 1] }}>{t.text}</motion.div>
            ))}
          </AnimatePresence>
        </div>
      </ToastCtx.Provider>
    </SessionCtx.Provider>
  );
}
