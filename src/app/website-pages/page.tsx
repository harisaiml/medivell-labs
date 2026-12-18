import { redirect } from "next/navigation";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { WebsitePagesWorkspace } from "@/features/website-pages/components/website-pages";
import { loadWebsitePages } from "@/features/website-pages/queries";
import { hasSupabaseEnv } from "@/lib/validation/env";

type PageProps = { searchParams: Promise<{ q?: string; status?: string; type?: string; page?: string }> };

export const metadata = { title: "Website & Pages" };

export default async function Page({ searchParams }: PageProps) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const data = await loadWebsitePages(await searchParams);
  return <ProtectedWorkspace><WebsitePagesWorkspace {...data} /></ProtectedWorkspace>;
}
