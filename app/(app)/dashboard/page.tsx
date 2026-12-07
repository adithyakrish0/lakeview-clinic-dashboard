"use client";

import { PageHeader } from "@/components/layout/page-header";
import { useLeads } from "@/components/providers/leads-provider";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { KpiCards, KpiCardsSkeleton } from "@/components/dashboard/kpi-cards";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { ServiceChart } from "@/components/dashboard/service-chart";
import { FunnelChart } from "@/components/dashboard/funnel-chart";
import { SourcesChart } from "@/components/dashboard/sources-chart";
import { EmptyWorkspace } from "@/components/dashboard/empty-workspace";
import { SummaryPanel } from "@/components/ai/summary-panel";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function ChartsSkeleton() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        <Card className="space-y-4 p-5 xl:col-span-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-[232px] w-full" />
        </Card>
        <Card className="space-y-4 p-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-[252px] w-full" />
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-[252px] w-full" />
        </Card>
        <Card className="space-y-4 p-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-[252px] w-full" />
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { leads, metrics, loading } = useLeads();

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Pipeline overview"
        description="Patient enquiries, conversions and referral performance across every service line — cleaned and aggregated in one place."
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-[58px] w-full rounded-lg" />
          <KpiCardsSkeleton />
          <ChartsSkeleton />
        </div>
      ) : leads.length === 0 ? (
        <EmptyWorkspace />
      ) : (
        <div className="space-y-3">
          <FilterBar />
          <KpiCards metrics={metrics} />

          <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <TrendChart
                data={metrics.trend}
                granularity={metrics.granularity}
                periodLabel={metrics.periodLabel}
              />
            </div>
            <ServiceChart data={metrics.services} periodLabel={metrics.periodLabel} />
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <FunnelChart data={metrics.funnel} />
            <SourcesChart data={metrics.sources} />
          </div>

          <SummaryPanel />
        </div>
      )}
    </div>
  );
}
