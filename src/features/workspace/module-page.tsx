import { notFound } from "next/navigation";
import { ModuleLanding } from "@/components/workspace/module-landing";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { modulePages } from "./modules";

export function renderModulePage(module: string) {
  const page = modulePages[module];
  if (!page) notFound();
  return <ProtectedWorkspace><ModuleLanding {...page} /></ProtectedWorkspace>;
}
