import { redirect } from "next/navigation";
import { Sidebar } from "@/components/workspace/sidebar";
import { SignOutForm } from "@/components/workspace/sign-out-form";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/validation/env";

export async function ProtectedWorkspace({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <div className="workspace-shell">
      <Sidebar />
      <div className="workspace-main">
        <header className="topbar">
          <div className="topbar-heading"><p className="topbar-kicker">MEDIVELL LABS <span aria-hidden="true">/</span> OWNER WORKSPACE</p><p className="breadcrumbs"><strong>Operations, made visible.</strong></p></div>
          <SignOutForm email={user.email ?? "Owner"} />
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
