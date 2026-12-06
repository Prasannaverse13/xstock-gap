import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

// Every page under /dashboard needs a wallet session. No session, back to sign in.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/");
  return <AppShell address={s.address}>{children}</AppShell>;
}
