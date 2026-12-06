import { cookies, headers } from "next/headers";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { NONCE_COOKIE, createSession, verifyToken } from "@/lib/session";
import { parseSiwsMessage } from "@/lib/siws";

export const dynamic = "force-dynamic";

// Step 2 of sign in: check the wallet's ed25519 signature over the SIWS message,
// the nonce from step 1, the domain and the age of the message. Then open a session.
export async function POST(req: Request) {
  let body: { message?: string; signature?: string; address?: string; wallet?: string };
  try {
    body = (await req.json()) ?? {};
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  const { message, signature, address } = body;
  if (!message || !signature || !address) return Response.json({ error: "Missing fields" }, { status: 400 });

  const jar = await cookies();
  const nonceToken = await verifyToken<{ nonce?: string }>(jar.get(NONCE_COOKIE)?.value);
  if (!nonceToken?.nonce) return Response.json({ error: "Sign in expired. Try again." }, { status: 401 });

  const fields = parseSiwsMessage(message);
  const host = (await headers()).get("host") || "";
  if (fields.nonce !== nonceToken.nonce) return Response.json({ error: "Nonce mismatch" }, { status: 401 });
  if (fields.address !== address) return Response.json({ error: "Address mismatch" }, { status: 401 });
  if (fields.domain !== host) return Response.json({ error: `Domain mismatch (${fields.domain} vs ${host})` }, { status: 401 });
  const age = Date.now() - new Date(fields.issuedAt || 0).getTime();
  if (!(age >= -60_000 && age < 10 * 60_000)) return Response.json({ error: "Message too old" }, { status: 401 });

  let ok = false;
  try {
    const pub = bs58.decode(address);
    const sig = bs58.decode(signature);
    ok = pub.length === 32 && nacl.sign.detached.verify(new TextEncoder().encode(message), sig, pub);
  } catch {
    ok = false;
  }
  if (!ok) return Response.json({ error: "Signature check failed" }, { status: 401 });

  jar.delete(NONCE_COOKIE);
  await createSession(address, body.wallet || "MetaMask");
  return Response.json({ ok: true, address });
}
