import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { AiSettings } from "@/features/settings/components/ai-settings";
import { loadAiSettings } from "@/features/settings/queries";

export default async function Page() {
  const settings = await loadAiSettings();
  return <ProtectedWorkspace><AiSettings {...settings} /></ProtectedWorkspace>;
}
