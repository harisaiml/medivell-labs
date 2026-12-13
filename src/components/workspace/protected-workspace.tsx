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
          <p className="breadcrumbs">Medivell Labs <span aria-hidden="true"> / </span><strong>AgencyOS</strong></p>
          <SignOutForm email={user.email ?? "Owner"} />
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
