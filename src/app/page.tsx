import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/validation/env";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!hasSupabaseEnv(process.env)) {
    return (
      <main className="setup-screen">
        <section className="setup-card" aria-labelledby="setup-title">
          <Link className="brand" href="/" aria-label="Medivell Labs home"><span className="brand-mark">M</span><span><strong>Medivell Labs</strong><small>AgencyOS workspace</small></span></Link>
          <h1 id="setup-title">Connect your workspace</h1>
          <p>Set the Supabase project URL and publishable key to enable private sign-in. Business data will live in Supabase, not this browser.</p>
          <ol className="setup-list">
            <li>Copy <code>.env.example</code> to <code>.env.local</code>.</li>
            <li>Add your Supabase project URL and publishable key.</li>
            <li>Apply the migrations and create your owner login.</li>
            <li>Restart the development server.</li>
          </ol>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  redirect(user ? "/dashboard" : "/login");
}
