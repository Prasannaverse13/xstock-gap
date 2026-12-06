// Solana RPC on the server, plus an unsigned Memo transaction builder for the wallet to sign.
import "server-only";
import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";

let conn: Connection | null = null;
export function connection() {
  if (!conn) conn = new Connection(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");
  return conn;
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
