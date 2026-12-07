"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisTick, tooltipStyle, useChartTheme } from "@/components/dashboard/chart-theme";
import { ChartCard } from "@/components/dashboard/chart-card";
import { EmptyChartState } from "@/components/dashboard/empty-chart-state";
import type { GroupStat } from "@/lib/stats/aggregate";

export function ServiceChart({ data, periodLabel }: { data: GroupStat[]; periodLabel: string }) {
  const theme = useChartTheme();
  const top = data.slice(0, 6);

  return (
    <ChartCard title="Service mix" description={periodLabel} bodyClassName="pb-2">
      {top.length === 0 ? (
        <EmptyChartState label="No leads in this period" height={252} />
      ) : (
        <div className="h-[252px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={top}
              layout="vertical"
              margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
              barCategoryGap={10}
            >
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="label"
                width={102}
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
              <Bar dataKey="count" name="Leads" radius={[0, 5, 5, 0]} barSize={16} animationDuration={650}>
                {top.map((entry, index) => (
                  <Cell
                    key={entry.label}
                    fill={theme.series[index % theme.series.length]}
                    fillOpacity={index === 0 ? 1 : 0.82}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
