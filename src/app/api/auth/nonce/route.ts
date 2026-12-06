import { cookies } from "next/headers";
import { NONCE_COOKIE, signToken } from "@/lib/session";

export const dynamic = "force-dynamic";

// Step 1 of sign in: a one time nonce, kept in a short lived signed cookie.
export async function GET() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const token = await signToken({ nonce }, 300);
  const jar = await cookies();
  jar.set(NONCE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 300,
  });
  return Response.json({ nonce, issuedAt: new Date().toISOString() });
}
