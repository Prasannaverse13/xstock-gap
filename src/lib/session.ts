// Wallet session: a signed JWT in an httpOnly cookie. The wallet address is the user id.
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "lt_session";
export const NONCE_COOKIE = "lt_nonce";
const SESSION_DAYS = 7;

// Without SESSION_SECRET, production uses a random per process secret: a fallback written in the source
// would let anyone forge a session for any wallet. Sessions then end on restart.
let fallback: string | null = null;
function secret() {
  let s = process.env.SESSION_SECRET?.trim();
  if (!s) {
    if (!fallback) {
      const prod = process.env.NODE_ENV === "production";
      fallback = prod ? crypto.randomUUID() + crypto.randomUUID() : "dev-only-secret-change-me-dev-only-secret-change-me";
      if (prod) console.warn("SESSION_SECRET is not set. Using a temporary random secret. Set a long random value in production.");
    }
    s = fallback;
  }
  return new TextEncoder().encode(s);
}

export async function signToken(payload: Record<string, unknown>, ttlSeconds: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSeconds)
    .sign(secret());
}

export async function verifyToken<T = Record<string, unknown>>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as T;
  } catch {
    return null;
  }
}

export type Session = { address: string; wallet: string };

/** Current signed in wallet, or null. Use in server components and route handlers. */
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const p = await verifyToken<{ sub?: string; wallet?: string }>(jar.get(SESSION_COOKIE)?.value);
  if (!p?.sub) return null;
  return { address: p.sub, wallet: p.wallet || "MetaMask" };
}

export async function createSession(address: string, wallet: string) {
  const token = await signToken({ sub: address, wallet }, SESSION_DAYS * 86400);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(NONCE_COOKIE);
}

/** Route handler guard: returns the session or a 401 response. */
export async function requireSession(): Promise<Session | Response> {
  const s = await getSession();
  if (!s) return Response.json({ error: "Sign in with your wallet first." }, { status: 401 });
  return s;
}
