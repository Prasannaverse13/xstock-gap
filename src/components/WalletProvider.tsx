"use client";

// MetaMask only Solana wallet layer.
// Uses MetaMask Connect Solana (@metamask/connect-solana), which exposes MetaMask as a
// Wallet Standard wallet: the browser extension on desktop, or the MetaMask mobile app by QR.
// We talk to the Wallet Standard features directly: connect, signMessage,
// signAndSendTransaction and disconnect. No other wallet is offered.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import bs58 from "bs58";

export const SOLANA_CHAIN = "solana:mainnet";

type Ctx = {
  ready: boolean;
  initError: string | null;
  account: WalletAccount | null;
  address: string | null;
  connecting: boolean;
  connect: (silent?: boolean) => Promise<string>;
  signMessage: (message: Uint8Array, account?: WalletAccount) => Promise<Uint8Array>;
  connectAccount: (silent?: boolean) => Promise<WalletAccount>;
  signAndSendTransaction: (serialized: Uint8Array) => Promise<string>;
  disconnect: () => Promise<void>;
};

const WalletCtx = createContext<Ctx | null>(null);

export function useWallet() {
  const c = useContext(WalletCtx);
  if (!c) throw new Error("useWallet must be used inside <WalletProvider>");
  return c;
}

export function WalletProvider({ children, appName }: { children: React.ReactNode; appName: string }) {
  const clientRef = useRef<any>(null);
  const walletRef = useRef<Wallet | null>(null);
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [account, setAccount] = useState<WalletAccount | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { createSolanaClient } = await import("@metamask/connect-solana");
        const rpc = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
        const client = await createSolanaClient({
          dapp: { name: appName, url: window.location.origin },
          api: { supportedNetworks: { mainnet: rpc } },
        });
        if (cancelled) return;
        clientRef.current = client;
        walletRef.current = client.getWallet();
        setReady(true);
      } catch (e: any) {
        if (!cancelled) {
          setInitError(e?.message || "Could not start MetaMask Connect");
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [appName]);

  const feature = useCallback(<T,>(name: string): T => {
    const w = walletRef.current;
    if (!w) throw new Error("MetaMask is still loading. Try again in a second.");
    const f = (w.features as Record<string, unknown>)[name];
    if (!f) throw new Error(`MetaMask does not support ${name} here.`);
    return f as T;
  }, []);

  const connectAccount = useCallback(
    async (silent = false): Promise<WalletAccount> => {
      setConnecting(true);
      try {
        const c = feature<{ connect: (i?: { silent?: boolean }) => Promise<{ accounts: readonly WalletAccount[] }> }>("standard:connect");
        const { accounts } = await c.connect(silent ? { silent: true } : undefined);
        const acc = accounts.find((a) => a.chains.some((ch) => ch.startsWith("solana:"))) || accounts[0];
        if (!acc) throw new Error("MetaMask returned no Solana account.");
        setAccount(acc);
        return acc;
      } finally {
        setConnecting(false);
      }
    },
    [feature]
  );

  const connect = useCallback(async (silent = false) => (await connectAccount(silent)).address, [connectAccount]);

  const signMessage = useCallback(
    async (message: Uint8Array, acct?: WalletAccount) => {
      const account2 = acct || account;
      if (!account2) throw new Error("Connect MetaMask first.");
      const f = feature<{ signMessage: (...i: { account: WalletAccount; message: Uint8Array }[]) => Promise<{ signature: Uint8Array }[]> }>("solana:signMessage");
      const [out] = await f.signMessage({ account: account2, message });
      return out.signature;
    },
    [account, feature]
  );

  const signAndSendTransaction = useCallback(
    async (serialized: Uint8Array) => {
      let acc = account;
      if (!acc) acc = await connectAccount(true).catch(() => connectAccount(false));
      const f = feature<{
        signAndSendTransaction: (...i: { account: WalletAccount; transaction: Uint8Array; chain: string }[]) => Promise<{ signature: Uint8Array }[]>;
      }>("solana:signAndSendTransaction");
      const [out] = await f.signAndSendTransaction({ account: acc, transaction: serialized, chain: SOLANA_CHAIN });
      return bs58.encode(out.signature);
    },
    [account, connectAccount, feature]
  );

  const disconnect = useCallback(async () => {
    try {
      const f = (walletRef.current?.features as any)?.["standard:disconnect"];
      if (f) await f.disconnect();
    } catch {}
    try {
      await clientRef.current?.disconnect?.();
    } catch {}
    setAccount(null);
  }, []);

  const value = useMemo<Ctx>(
    () => ({ ready, initError, account, address: account?.address || null, connecting, connect, connectAccount, signMessage, signAndSendTransaction, disconnect }),
    [ready, initError, account, connecting, connect, connectAccount, signMessage, signAndSendTransaction, disconnect]
  );

  return <WalletCtx.Provider value={value}>{children}</WalletCtx.Provider>;
}
