import { getInitialDashboardData } from "@/lib/nexis/queries";
import { NexisDashboard } from "@/components/nexis/nexis-dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { articles, clusters, sources, runs } = await getInitialDashboardData();

  return (
    <NexisDashboard
      initialArticles={articles}
      initialClusters={clusters}
      initialSources={sources}
      initialRuns={runs}
    />
  );
}
