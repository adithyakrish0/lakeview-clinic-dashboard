"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisTick, tooltipStyle, useChartTheme } from "@/components/dashboard/chart-theme";
import { ChartCard } from "@/components/dashboard/chart-card";
import { EmptyChartState } from "@/components/dashboard/empty-chart-state";
import { formatPercent } from "@/lib/utils";
import type { GroupStat } from "@/lib/stats/aggregate";

export function SourcesChart({ data }: { data: GroupStat[] }) {
  const theme = useChartTheme();
  const top = [...data].sort((a, b) => b.count - a.count).slice(0, 5);

  return (
    <ChartCard title="Top sources" description="Where enquiries come from" bodyClassName="pb-2">
      {top.length === 0 ? (
        <EmptyChartState label="No source data in this period" height={252} />
      ) : (
        <div className="flex h-[252px] flex-col">
          <div className="min-h-0 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top}
                layout="vertical"
                margin={{ top: 0, right: 14, bottom: 0, left: 0 }}
                barCategoryGap={9}
              >
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={96}
                  tick={axisTick(theme)}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: theme.dark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)" }}
                  contentStyle={tooltipStyle(theme)}
                  labelStyle={{ color: theme.tooltipText, fontSize: 11, fontWeight: 600 }}
                  itemStyle={{ fontSize: 12, padding: 0 }}
                />
                <Bar
                  dataKey="count"
                  name="Leads"
                  fill={theme.series[0]}
                  radius={[0, 5, 5, 0]}
                  barSize={14}
                  animationDuration={650}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
            {top.slice(0, 3).map((source) => (
              <li key={source.label} className="flex items-center justify-between text-[11px]">
                <span className="truncate text-muted-foreground">{source.label}</span>
                <span className="tabular font-medium">
                  {formatPercent(source.conversionRate, 0)} conv.
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}
