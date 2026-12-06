// Jupiter swap API (server side). Free tier: https://lite-api.jup.ag
// Set JUPITER_API_URL=https://api.jup.ag and JUPITER_API_KEY for the keyed tier.
import "server-only";

function base() {
  return (process.env.JUPITER_API_URL || "https://lite-api.jup.ag").replace(/\/$/, "");
}
function headers(): Record<string, string> {
  const k = process.env.JUPITER_API_KEY?.trim();
  return k ? { "x-api-key": k } : {};
}

export type JupQuote = {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  slippageBps: number;
  priceImpactPct: string;
  routePlan: { swapInfo: { label?: string; ammKey: string; inputMint: string; outputMint: string }; percent: number }[];
  [k: string]: unknown;
};

export async function jupQuote(p: { inputMint: string; outputMint: string; amount: string; slippageBps?: number }): Promise<JupQuote> {
  const url = `${base()}/swap/v1/quote?` + new URLSearchParams({
    inputMint: p.inputMint,
    outputMint: p.outputMint,
    amount: p.amount,
    slippageBps: String(p.slippageBps ?? 50),
    restrictIntermediateTokens: "true",
  });
  const res = await fetch(url, { headers: headers(), cache: "no-store" }).catch(() => {
    throw new Error("Could not reach the Jupiter API. Check your network.");
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(`Jupiter quote failed: ${body.error || res.status}`);
  return body as JupQuote;
}

/** Builds an unsigned swap transaction (base64) for the user's wallet to sign. */
export async function jupSwapTx(quote: JupQuote, userPublicKey: string): Promise<string> {
  const res = await fetch(`${base()}/swap/v1/swap`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers() },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      dynamicSlippage: false,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: "medium" } },
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.swapTransaction) throw new Error(`Jupiter swap build failed: ${body.error || res.status}`);
  return body.swapTransaction as string;
}

export function routeLabel(q: JupQuote) {
  return q.routePlan.map((r) => r.swapInfo.label || "AMM").join(" → ");
}
