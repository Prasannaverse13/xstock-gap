import { getSession } from "@/lib/session";
import { SignIn } from "@/components/SignIn";
import { Exposure } from "@/components/Exposure";

export const dynamic = "force-dynamic";

// My exposure is the only page that needs a wallet. Everyone else sees the sign in card.
export default async function Page() {
  const s = await getSession();
  if (!s) {
    return (
      <section className="chapter chapter-indigo top-pad" data-tone="indigo" style={{ minHeight: "70vh" }}>
        <div className="wrap" style={{ display: "grid", gap: 24, maxWidth: 560 }}>
          <h1 className="display">Your tokenized stocks. <span style={{ color: "#c7dcfe" }}>Read from your wallet.</span></h1>
          <p className="body" style={{ margin: 0 }}>Connect MetaMask to read your Solana wallet and see what your tokenized stocks did since the last US close.</p>
          <SignIn next="/dashboard/wallet" />
        </div>
      </section>
    );
  }
  return <Exposure />;
}
