import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { AiSettings } from "@/features/settings/components/ai-settings";
import { WorkspaceProfileSettings } from "@/features/settings/components/workspace-profile-settings";
import { loadAiSettings } from "@/features/settings/queries";

export const metadata = { title: "Settings" };

export default async function Page() {
  const settings = await loadAiSettings();
  return <ProtectedWorkspace><main className="settings-page">
    <header className="crm-page-heading"><div><p className="crm-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1>Workspace settings</h1><p className="crm-subheading">Manage your profile defaults and AI gateway configuration.</p></div></header>
    <WorkspaceProfileSettings profile={settings.profile} email={settings.email} />
    <AiSettings {...settings} />
  </main></ProtectedWorkspace>;
}
