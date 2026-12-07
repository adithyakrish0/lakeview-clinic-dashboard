"use client";

import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import { deltaPercent, type DashboardMetrics } from "@/lib/stats/aggregate";

interface Kpi {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  delta: number | null;
  deltaLabel: string;
  goodDirection: "up" | "down";
}

function buildKpis(metrics: DashboardMetrics): Kpi[] {
  const conversionDelta =
    metrics.conversionRate - metrics.previousConversionRate === 0
      ? 0
      : (metrics.conversionRate - metrics.previousConversionRate) * 100;

  return [
    {
      label: "Total leads",
      value: formatNumber(metrics.totalLeads),
      hint: `${formatNumber(metrics.previousTotalLeads)} previous period`,
      icon: ArrowRight,
      delta: deltaPercent(metrics.totalLeads, metrics.previousTotalLeads),
      deltaLabel: "vs prev.",
      goodDirection: "up",
    },
    {
      label: "Conversion rate",
      value: formatPercent(metrics.conversionRate),
      hint: `${formatNumber(metrics.converted)} converted`,
      icon: ArrowUpRight,
      delta: conversionDelta,
      deltaLabel: "pts",
      goodDirection: "up",
    },
    {
      label: "Pipeline value",
      value: formatCurrency(metrics.pipelineValue),
      hint: "Open + in-progress leads",
      icon: ArrowDownRight,
      delta: deltaPercent(metrics.pipelineValue, metrics.previousPipelineValue),
      deltaLabel: "vs prev.",
      goodDirection: "up",
    },
    {
      label: "Avg. lead value",
      value: formatCurrency(metrics.averageValue),
      hint: `${formatNumber(metrics.openLeads)} awaiting first contact`,
      icon: ArrowRight,
      delta: deltaPercent(metrics.averageValue, metrics.previousAverageValue),
      deltaLabel: "vs prev.",
      goodDirection: "up",
    },
  ];
}

export function KpiCards({ metrics }: { metrics: DashboardMetrics }) {
  const kpis = buildKpis(metrics);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi) => {
        const isPointDelta = kpi.deltaLabel === "pts";
        const hasDelta = kpi.delta !== null && Math.abs(kpi.delta) > 0.0001;
        const positive = (kpi.delta ?? 0) > 0;
        const good = kpi.goodDirection === "up" ? positive : !positive;
        const DeltaIcon = positive ? ArrowUpRight : ArrowDownRight;

        return (
          <Card key={kpi.label} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-wide text-muted-foreground">
                  {kpi.label}
                </p>
                <p className="tabular mt-2.5 text-[26px] font-semibold leading-none tracking-tight">
                  {kpi.value}
                </p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-muted text-primary">
                <kpi.icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-[11px]">
              {hasDelta ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular",
                    good
                      ? "bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]"
                      : "bg-[hsl(var(--destructive)/0.1)] text-destructive",
                  )}
                >
                  <DeltaIcon className="h-3 w-3" />
                  {isPointDelta
                    ? `${Math.abs(kpi.delta ?? 0).toFixed(1)} pts`
                    : formatPercent(Math.abs(kpi.delta ?? 0), 0)}
                </span>
              ) : (
                <span className="rounded-full bg-muted px-1.5 py-0.5 font-medium text-muted-foreground">
                  New
                </span>
              )}
              <span className="truncate text-muted-foreground">{kpi.hint}</span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export function KpiCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <Card key={index} className="space-y-4 p-5">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-24" />
            </div>
            <Skeleton className="h-8 w-8 rounded-md" />
          </div>
          <Skeleton className="h-3 w-32" />
        </Card>
      ))}
    </div>
  );
}
