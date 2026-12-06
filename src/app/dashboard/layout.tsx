import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

// The board, stock detail, brief and method pages are public. A wallet session is only needed for My exposure.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  return <AppShell address={s?.address ?? ""}>{children}</AppShell>;
}
