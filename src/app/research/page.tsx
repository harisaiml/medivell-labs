import { randomUUID } from "node:crypto";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { ResearchWorkspace } from "@/features/research/components/research-workspace";

export const metadata = { title: "Research" };

export default function Page() {
  return <ProtectedWorkspace><ResearchWorkspace initialIdempotencyKey={randomUUID()} /></ProtectedWorkspace>;
}
