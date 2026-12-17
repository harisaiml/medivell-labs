import { randomUUID } from "node:crypto";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { AssistantWorkspace } from "@/features/assistant/components/assistant-workspace";
import { loadAssistantLeadOptions } from "@/features/assistant/queries";

export default async function Page() {
  const leadOptions = await loadAssistantLeadOptions();
  return <ProtectedWorkspace><AssistantWorkspace initialIdempotencyKey={randomUUID()} leadOptions={leadOptions.leads} leadOptionsError={leadOptions.error} /></ProtectedWorkspace>;
}
