import { randomUUID } from "node:crypto";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { AssistantWorkspace } from "@/features/assistant/components/assistant-workspace";

export default function Page() {
  return <ProtectedWorkspace><AssistantWorkspace initialIdempotencyKey={randomUUID()} /></ProtectedWorkspace>;
}
