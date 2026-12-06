"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import bs58 from "bs58";
import { useWallet } from "./WalletProvider";
import { buildSiwsMessage } from "@/lib/siws";
import { ArrowRight } from "lucide-react";
import { APP } from "@/app.config";

type Step = "idle" | "connect" | "sign" | "verify" | "done";

export function MetaMaskFox({ size = 40 }: { size?: number }) {
  // Official MetaMask fox (public/metamask-fox.png, 171x148). The PNG has a black background,
  // so it sits on a dark rounded tile with clear space. Aspect ratio is kept (height:auto).
  const pad = Math.max(1, Math.round(size * 0.1));
  return (
    <span
      style={{
        display: "inline-grid",
        placeItems: "center",
        flex: "none",
        width: size,
        height: size,
        padding: pad,
        boxSizing: "border-box",
        background: "#000",
        borderRadius: Math.round(size * 0.24),
        lineHeight: 0,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/metamask-fox.png" alt="MetaMask" width={171} height={148} style={{ width: "100%", height: "auto", display: "block" }} />
    </span>
  );
}

export function SignIn({ next = "/dashboard" }: { next?: string }) {
  const w = useWallet();
  const router = useRouter();
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setError(null);
    try {
      setStep("connect");
      const acct = await w.connectAccount(false);
      setStep("sign");
      const nonceRes = await fetch("/api/auth/nonce", { cache: "no-store" });
      const { nonce, issuedAt } = await nonceRes.json();
      const message = buildSiwsMessage({
        domain: window.location.host,
        address: acct.address,
        statement: `Sign in to ${APP.name}. This request will not trigger a transaction or cost any fees.`,
        uri: window.location.origin,
        nonce,
        issuedAt,
        chainId: "mainnet",
      });
      const sig = await w.signMessage(new TextEncoder().encode(message), acct);
      setStep("verify");
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, signature: bs58.encode(sig), address: acct.address, wallet: "MetaMask" }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "Sign in failed");
      setStep("done");
      router.replace(next);
      router.refresh();
    } catch (e: any) {
      const msg = String(e?.message || e);
      setError(/reject|denied|cancel/i.test(msg) ? "You cancelled the request in MetaMask." : msg);
      setStep("idle");
    }
  }

  const busy = step !== "idle";
  const stepIndex = { idle: 0, connect: 1, sign: 2, verify: 3, done: 3 }[step];

  return (
    <div className="signcard glass">
      <button className="wallet-btn" onClick={signIn} disabled={busy || !w.ready}>
        <MetaMaskFox size={32} />
        <span style={{ flex: 1 }}>
          <b style={{ fontWeight: 500, fontSize: 16 }}>Connect with MetaMask</b>
          <br />
          <span style={{ fontSize: 13, color: "#656578" }}>
            {!w.ready
              ? "Loading MetaMask Connect…"
              : step === "connect"
              ? "Approve the connection in MetaMask"
              : step === "sign"
              ? "Sign the message in MetaMask. No fees."
              : step === "verify"
              ? "Checking your signature…"
              : "Extension on desktop, or scan with MetaMask mobile"}
          </span>
        </span>
        {busy ? <span className="spin" /> : <ArrowRight className="icn" aria-hidden />}
      </button>
      {w.initError && <p className="notice notice-error" style={{ margin: 0 }}>{w.initError}</p>}
      {error && <p className="notice notice-error" style={{ margin: 0 }} role="alert">{error}</p>}
      <div className="steps">
        <div className={stepIndex >= 1 ? "on" : ""}><b>1 Connect</b>Pick your account</div>
        <div className={stepIndex >= 2 ? "on" : ""}><b>2 Sign</b>Prove you own it</div>
        <div className={stepIndex >= 3 ? "on" : ""}><b>3 Enter</b>Open the board</div>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: "rgba(199,220,254,0.75)" }}>
        The gap board, stock detail and brief are public. <a href="/dashboard">Open the board without signing in</a>. Sign in is only for My exposure.<br />
        MetaMask is the only sign in. No email, no password. Need Solana in MetaMask?{" "}
        <a href="https://metamask.io/download" target="_blank" rel="noreferrer">Get MetaMask</a>
      </p>
    </div>
  );
}
