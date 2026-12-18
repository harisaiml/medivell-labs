import { randomUUID } from "node:crypto";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { AssistantWorkspace } from "@/features/assistant/components/assistant-workspace";
import { loadAssistantLeadOptions, loadAssistantProjectOptions } from "@/features/assistant/queries";

export const metadata = { title: "Assistant" };

export default async function Page() {
  const [leadOptions, projectOptions] = await Promise.all([loadAssistantLeadOptions(), loadAssistantProjectOptions()]);
  return <ProtectedWorkspace><AssistantWorkspace initialIdempotencyKey={randomUUID()} leadOptions={leadOptions.leads} leadOptionsError={leadOptions.error} projectOptions={projectOptions.projects} projectOptionsError={projectOptions.error} /></ProtectedWorkspace>;
}
