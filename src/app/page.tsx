import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { SignIn } from "@/components/SignIn";
import { Brand, Capsule, Footer } from "@/components/AppShell";
import { Cover } from "@/components/Cover";
import { APP } from "@/app.config";

export const dynamic = "force-dynamic";

// Landing page. The board is public (/dashboard); MetaMask sign in is only for My exposure. Signed in users go straight to the dashboard.
export default async function Home() {
  const s = await getSession();
  if (s) redirect("/dashboard");
  return (
    <>
      <Capsule>
        <Brand />
        <div className="cap-r"><a href="/dashboard" className="npill npill-out">Open the board</a><span style={{ fontSize: 13, padding: "0 12px", opacity: 0.7 }}>{APP.track}</span></div>
      </Capsule>
      <Cover><SignIn /></Cover>
      <section className="chapter chapter-ice" data-tone="ice">
        <div className="wrap feat">
          {APP.features.map((f) => (
            <div key={f.title}>
              <h2 className="display" style={{ fontSize: 28 }}>{f.title}</h2>
              <p className="body" style={{ color: "#656578", marginTop: 12 }}>{f.text}</p>
            </div>
          ))}
        </div>
      </section>
      <Footer />
    </>
  );
}
