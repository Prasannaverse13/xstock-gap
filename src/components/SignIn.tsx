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
  // Simple geometric fox mark (not the official logo artwork).
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <polygon points="4,6 17,15 14,8" fill="#e2761b" />
      <polygon points="36,6 23,15 26,8" fill="#e4761b" />
      <polygon points="8,26 13,33 20,31 27,33 32,26 30,17 20,20 10,17" fill="#f6851b" />
      <polygon points="17,15 20,20 23,15 20,13" fill="#cd6116" />
      <polygon points="13,33 20,31 20,36" fill="#c0ad9e" />
      <polygon points="27,33 20,31 20,36" fill="#c0ad9e" />
      <polygon points="14,23 17,24 15,26" fill="#233447" />
      <polygon points="26,23 23,24 25,26" fill="#233447" />
      <polygon points="4,6 10,17 17,15" fill="#e4761b" />
      <polygon points="36,6 30,17 23,15" fill="#e4761b" />
    </svg>
  );
}

export function SignIn() {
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
      router.replace("/dashboard");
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
          <b style={{ fontWeight: 500, fontSize: 16 }}>Sign in with MetaMask</b>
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
        MetaMask is the only sign in. No email, no password. Need Solana in MetaMask?{" "}
        <a href="https://metamask.io/download" target="_blank" rel="noreferrer">Get MetaMask</a>
      </p>
    </div>
  );
}
