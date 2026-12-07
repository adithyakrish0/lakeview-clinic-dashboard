"use client";

import {
  Cell,
  Funnel,
  FunnelChart as RechartsFunnel,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { tooltipStyle, useChartTheme } from "@/components/dashboard/chart-theme";
import { ChartCard } from "@/components/dashboard/chart-card";
import { EmptyChartState } from "@/components/dashboard/empty-chart-state";
import { formatPercent } from "@/lib/utils";
import type { FunnelPoint } from "@/lib/stats/aggregate";

/**
 * Recharts funnel paired with an aligned stage list. The list acts as the
 * legend so the funnel stays legible at narrow widths.
 */
export function FunnelChart({ data }: { data: FunnelPoint[] }) {
  const theme = useChartTheme();
  const hasData = data.some((point) => point.count > 0);

  return (
    <ChartCard title="Status funnel" description="Leads reaching each stage or beyond" bodyClassName="pb-2">
      {!hasData ? (
        <EmptyChartState label="No pipeline activity yet" height={252} />
      ) : (
        <div className="flex h-[252px] items-center gap-3">
          <div className="h-full min-w-0 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <RechartsFunnel margin={{ top: 4, bottom: 4, left: 0, right: 0 }}>
                <Tooltip
                  contentStyle={tooltipStyle(theme)}
                  labelStyle={{ color: theme.tooltipText, fontSize: 11, fontWeight: 600 }}
                  itemStyle={{ color: theme.tooltipText, fontSize: 12, padding: 0 }}
                />
                <Funnel
                  data={data}
                  dataKey="count"
                  nameKey="label"
                  isAnimationActive
                  animationDuration={700}
                  stroke={theme.tooltipBg}
                  strokeWidth={1}
                  lastShapeType="rectangle"
                >
                  {data.map((point, index) => (
                    <Cell key={point.status} fill={theme.series[index % theme.series.length]} />
                  ))}
                </Funnel>
              </RechartsFunnel>
            </ResponsiveContainer>
          </div>
          <ul className="w-[128px] shrink-0 space-y-2.5">
            {data.map((point, index) => (
              <li key={point.status} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: theme.series[index % theme.series.length] }}
                  />
                  <span className="truncate text-[12px] text-muted-foreground">{point.label}</span>
                </span>
                <span className="tabular text-right text-[12px] font-medium">
                  {point.count}
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                    {formatPercent(point.share, 0)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}
