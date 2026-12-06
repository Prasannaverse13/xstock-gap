// Solana RPC on the server, plus an unsigned Memo transaction builder for the wallet to sign.
import "server-only";
import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";

let conn: Connection | null = null;
export function connection() {
  if (!conn) conn = new Connection(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");
  return conn;
}

export const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const TOKEN_2022_PROGRAM = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");

/**
 * Real onchain token holdings of a wallet, read straight from Solana (SPL Token and Token-2022 accounts).
 * Returns the total balance per mint. Tokenized stocks (xStocks, Ondo) are Token-2022 mints, so both programs are read.
 */
export async function onchainTokenBalances(owner: string): Promise<Map<string, number>> {
  const pk = new PublicKey(owner);
  const c = connection();
  const [a, b] = await Promise.all([
    c.getParsedTokenAccountsByOwner(pk, { programId: TOKEN_PROGRAM }),
    c.getParsedTokenAccountsByOwner(pk, { programId: TOKEN_2022_PROGRAM }),
  ]);
  const out = new Map<string, number>();
  for (const { account } of [...a.value, ...b.value]) {
    const info = (account.data as any)?.parsed?.info;
    const amt = Number(info?.tokenAmount?.uiAmountString ?? info?.tokenAmount?.uiAmount ?? 0);
    if (info?.mint && amt > 0) out.set(info.mint, (out.get(info.mint) || 0) + amt);
  }
  return out;
}

export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

/** Unsigned legacy transaction with one Memo instruction, fee payer = the signed in wallet. Returns base64. */
export async function buildMemoTx(payer: string, memo: string): Promise<string> {
  if (new TextEncoder().encode(memo).length > 500) throw new Error("Memo too long");
  const pk = new PublicKey(payer);
  const { blockhash, lastValidBlockHeight } = await connection().getLatestBlockhash("confirmed");
  const tx = new Transaction({ feePayer: pk, blockhash, lastValidBlockHeight });
  tx.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: pk, isSigner: true, isWritable: false }], data: Buffer.from(memo, "utf8") }));
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}
