import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/validation/env";

type LoginPageProps = { searchParams: Promise<{ error?: string }> };

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: LoginPageProps) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="login-title">
        <Link className="brand" href="/" aria-label="Medivell Labs home"><span className="brand-mark">M</span><span><strong>Medivell Labs</strong><small>AgencyOS workspace</small></span></Link>
        <h1 id="login-title">Welcome back</h1>
        <p>Sign in to your private agency workspace.</p>
        {error && <p className="form-error" role="alert">{error === "invalid" ? "Enter a valid email and password." : "Sign-in failed. Check your details and try again."}</p>}
        <form action={signIn}>
          <div className="form-field"><label htmlFor="email">Email address</label><input autoComplete="username" id="email" name="email" type="email" required maxLength={254} /></div>
          <div className="form-field"><label htmlFor="password">Password</label><input autoComplete="current-password" id="password" name="password" type="password" required maxLength={128} /></div>
          <button className="button button-primary" type="submit">Sign in securely</button>
        </form>
      </section>
    </main>
  );
}
