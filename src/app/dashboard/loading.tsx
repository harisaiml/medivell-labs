import { BrandedLoader } from "@/components/BrandedLoader";

export default function DashboardLoading() {
  return <section className="executive-dashboard" aria-busy="true" aria-label="Loading workspace overview">
    <div className="executive-loading-heading"><BrandedLoader message="Preparing your workspace overview" compact /></div>
    <div className="executive-loading-metrics" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <div key={index} />)}</div>
    <div className="executive-loading-panels" aria-hidden="true"><div /><div /></div>
  </section>;
}
