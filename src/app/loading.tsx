import { BrandedLoader } from "@/components/BrandedLoader";

export default function Loading() {
  return <main className="app-loading-screen" aria-busy="true">
    <BrandedLoader message="Preparing your workspace" />
  </main>;
}
