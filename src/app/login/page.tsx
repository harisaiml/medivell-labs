import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/validation/env";

type LoginPageProps = { searchParams: Promise<{ error?: string }> };

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand-panel">
          <Link className="brand" href="/" aria-label="Medivell Labs home"><span className="brand-mark">M<span>.</span></span><span className="brand-copy"><strong>Medivell Labs</strong><small>AGENCY OPERATING SYSTEM</small></span></Link>
          <div><p className="auth-kicker">ONE OWNER · ONE CLEAR VIEW</p><h2>Make good<br />work <span>happen.</span></h2><p className="auth-tagline">The private workspace for building a thoughtful, high-performing agency.</p></div>
          <p className="auth-side-note">PRIVATE BY DESIGN <span aria-hidden="true">·</span> MEDIVELL LABS</p>
        </div>
        <div className="auth-form-panel">
          <p className="eyebrow">OWNER ACCESS</p>
          <h1 id="login-title">Welcome back.</h1>
          <p>Sign in to your private agency workspace.</p>
          {error && <p className="form-error" role="alert">{error === "invalid" ? "Enter a valid email and password." : "Sign-in failed. Check your details and try again."}</p>}
          <form action={signIn}>
            <div className="form-field"><label htmlFor="email">Email address</label><input autoComplete="username" id="email" name="email" type="email" required maxLength={254} /></div>
            <div className="form-field"><label htmlFor="password">Password</label><input autoComplete="current-password" id="password" name="password" type="password" required maxLength={128} /></div>
            <button className="button button-primary" type="submit">Sign in securely <span aria-hidden="true">↗</span></button>
          </form>
        </div>
      </section>
    </main>
  );
}
