"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { axisTick, tooltipStyle, useChartTheme } from "@/components/dashboard/chart-theme";
import { ChartCard } from "@/components/dashboard/chart-card";
import { Badge } from "@/components/ui/badge";
import type { TrendPoint } from "@/lib/stats/aggregate";

export function TrendChart({
  data,
  granularity,
  periodLabel,
}: {
  data: TrendPoint[];
  granularity: "day" | "week";
  periodLabel: string;
}) {
  const theme = useChartTheme();
  const totalLeads = data.reduce((sum, point) => sum + point.leads, 0);

  return (
    <ChartCard
      title="Enquiry volume"
      description={periodLabel}
      action={
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: theme.series[0] }} />
            Leads
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: theme.series[1] }} />
            Converted
          </span>
        </div>
      }
      bodyClassName="pb-2"
    >
      <div className="mb-3 flex items-end gap-2">
        <span className="tabular text-2xl font-semibold tracking-tight">{totalLeads}</span>
        <Badge variant="muted" className="mb-1">
          {granularity === "day" ? "Daily" : "Weekly"} buckets
        </Badge>
      </div>
      <div className="h-[232px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={theme.series[0]} stopOpacity={0.28} />
                <stop offset="100%" stopColor={theme.series[0]} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={theme.grid} strokeDasharray="3 5" vertical={false} />
            <XAxis
              dataKey="label"
              tick={axisTick(theme)}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
              dy={6}
            />
            <YAxis
              tick={axisTick(theme)}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: theme.grid, strokeWidth: 1 }}
              contentStyle={tooltipStyle(theme)}
              labelStyle={{ color: theme.tooltipText, fontSize: 11, fontWeight: 600 }}
              itemStyle={{ fontSize: 12, padding: 0 }}
            />
            <Area
              type="monotone"
              dataKey="leads"
              name="Leads"
              stroke={theme.series[0]}
              strokeWidth={2}
              fill="url(#trendFill)"
              animationDuration={650}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: theme.tooltipBg }}
            />
            <Line
              type="monotone"
              dataKey="converted"
              name="Converted"
              stroke={theme.series[1]}
              strokeWidth={2}
              dot={false}
              strokeDasharray="4 3"
              animationDuration={650}
              activeDot={{ r: 3.5, strokeWidth: 2, stroke: theme.tooltipBg }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
