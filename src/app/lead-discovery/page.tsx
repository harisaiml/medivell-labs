import { randomUUID } from "node:crypto";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { LeadDiscoveryWorkspace } from "@/features/lead-discovery/components/lead-discovery-workspace";

export default function Page() {
  return <ProtectedWorkspace><LeadDiscoveryWorkspace initialIdempotencyKey={randomUUID()} /></ProtectedWorkspace>;
}
