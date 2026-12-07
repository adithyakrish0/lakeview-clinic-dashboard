import {
  BOOKED_STATUSES,
  FUNNEL_STAGES,
  type AggregateSummary,
  type DashboardFilters,
  type DateRangePreset,
  type Lead,
  type LeadStatus,
  type ServiceLine,
} from "@/lib/types";
import { addDays, formatShortDate, toISODate } from "@/lib/utils";

export interface GroupStat {
  label: string;
  count: number;
  converted: number;
  conversionRate: number;
  value: number;
}

export interface TrendPoint {
  key: string;
  label: string;
  leads: number;
  converted: number;
}

export interface FunnelPoint {
  status: LeadStatus;
  label: string;
  count: number;
  share: number;
}

export interface DashboardMetrics {
  totalLeads: number;
  previousTotalLeads: number;
  converted: number;
  conversionRate: number;
  previousConversionRate: number;
  bookedRate: number;
  previousBookedRate: number;
  averageValue: number;
  previousAverageValue: number;
  pipelineValue: number;
  previousPipelineValue: number;
  lostLeads: number;
  openLeads: number;
  trend: TrendPoint[];
  services: GroupStat[];
  sources: GroupStat[];
  funnel: FunnelPoint[];
  periodLabel: string;
  granularity: "day" | "week";
}

export interface ResolvedWindow {
  start: Date;
  end: Date;
  previousStart: Date;
  previousEnd: Date;
  label: string;
  granularity: "day" | "week";
}

const PRESET_DAYS: Record<Exclude<DateRangePreset, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "180d": 180,
};

export const PRESET_LABELS: Record<DateRangePreset, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "180d": "Last 6 months",
  all: "All time",
};

export function startOfToday(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function resolveWindow(
  preset: DateRangePreset,
  service: ServiceLine | "all",
  leads: Lead[],
  now = new Date(),
): ResolvedWindow {
  const today = startOfToday(now);
  let start: Date;
  let granularity: "day" | "week" = "day";

  if (preset === "all") {
    const earliest = leads.reduce<Date | null>((earliestDate, lead) => {
      const date = new Date(`${lead.inquiryDate}T00:00:00`);
      if (Number.isNaN(date.getTime())) return earliestDate;
      if (!earliestDate || date < earliestDate) return date;
      return earliestDate;
    }, null);
    start = earliest ?? addDays(today, -29);
    granularity = "week";
  } else {
    const days = PRESET_DAYS[preset];
    start = addDays(today, -(days - 1));
    granularity = days <= 30 ? "day" : "week";
  }

  const spanDays = Math.max(
    1,
    Math.round((today.getTime() - start.getTime()) / 86_400_000) + 1,
  );
  const previousEnd = addDays(start, -1);
  const previousStart = addDays(previousEnd, -(spanDays - 1));

  const label =
    preset === "all"
      ? `All time · ${formatShortDate(toISODate(start))} – ${formatShortDate(toISODate(today))}`
      : `${PRESET_LABELS[preset]}${service === "all" ? "" : ` · ${service}`}`;

  return { start, end: today, previousStart, previousEnd, label, granularity };
}

function inRange(lead: Lead, start: Date, end: Date): boolean {
  const date = new Date(`${lead.inquiryDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return false;
  return date >= start && date <= end;
}

function percent(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return part / whole;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function groupBy(
  leads: Lead[],
  keyOf: (lead: Lead) => string,
): GroupStat[] {
  const groups = new Map<string, { count: number; converted: number; value: number }>();
  for (const lead of leads) {
    const key = keyOf(lead);
    const current = groups.get(key) ?? { count: 0, converted: 0, value: 0 };
    current.count += 1;
    current.value += lead.estimatedValue;
    if (lead.status === "converted") current.converted += 1;
    groups.set(key, current);
  }
  return [...groups.entries()]
    .map(([label, value]) => ({
      label,
      count: value.count,
      converted: value.converted,
      conversionRate: percent(value.converted, value.count),
      value: value.value,
    }))
    .sort((a, b) => b.count - a.count);
}

function buildTrend(
  leads: Lead[],
  window: ResolvedWindow,
): TrendPoint[] {
  const points: TrendPoint[] = [];
  const cursor = new Date(window.start);

  if (window.granularity === "day") {
    while (cursor <= window.end) {
      const key = toISODate(cursor);
      points.push({ key, label: formatShortDate(key), leads: 0, converted: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
    const index = new Map(points.map((point) => [point.key, point]));
    for (const lead of leads) {
      const point = index.get(lead.inquiryDate);
      if (!point) continue;
      point.leads += 1;
      if (lead.status === "converted") point.converted += 1;
    }
    return points;
  }

  while (cursor <= window.end) {
    const bucketStart = new Date(cursor);
    const bucketEnd = addDays(bucketStart, 6);
    const key = toISODate(bucketStart);
    const bucket = leads.filter((lead) => inRange(lead, bucketStart, bucketEnd));
    points.push({
      key,
      label: formatShortDate(key),
      leads: bucket.length,
      converted: bucket.filter((lead) => lead.status === "converted").length,
    });
    cursor.setDate(cursor.getDate() + 7);
  }
  return points;
}

function buildFunnel(leads: Lead[]): FunnelPoint[] {
  const active = leads.filter((lead) => lead.status !== "lost");
  const rank: Record<LeadStatus, number> = {
    new: 0,
    contacted: 1,
    booked: 2,
    attended: 3,
    converted: 4,
    lost: -1,
  };
  const total = active.length;
  return FUNNEL_STAGES.map(({ status, label }) => {
    const count = active.filter((lead) => rank[lead.status] >= rank[status]).length;
    return { status, label, count, share: percent(count, total) };
  });
}

export function computeMetrics(
  allLeads: Lead[],
  filters: DashboardFilters,
  now = new Date(),
): DashboardMetrics {
  const window = resolveWindow(filters.preset, filters.service, allLeads, now);
  const scoped = allLeads.filter(
    (lead) => filters.service === "all" || lead.service === filters.service,
  );
  const current = scoped.filter((lead) => inRange(lead, window.start, window.end));
  const previous = scoped.filter((lead) => inRange(lead, window.previousStart, window.previousEnd));

  const converted = current.filter((lead) => lead.status === "converted").length;
  const previousConverted = previous.filter((lead) => lead.status === "converted").length;
  const booked = current.filter((lead) => BOOKED_STATUSES.includes(lead.status)).length;
  const previousBooked = previous.filter((lead) => BOOKED_STATUSES.includes(lead.status)).length;

  const services = groupBy(current, (lead) => lead.service);
  const sources = groupBy(current, (lead) => lead.source);
  const openValue = (rows: Lead[]) =>
    rows
      .filter((lead) => lead.status !== "converted" && lead.status !== "lost")
      .reduce((sum, lead) => sum + lead.estimatedValue, 0);

  return {
    totalLeads: current.length,
    previousTotalLeads: previous.length,
    converted,
    conversionRate: percent(converted, current.length),
    previousConversionRate: percent(previousConverted, previous.length),
    bookedRate: percent(booked, current.length),
    previousBookedRate: percent(previousBooked, previous.length),
    averageValue: average(current.map((lead) => lead.estimatedValue)),
    previousAverageValue: average(previous.map((lead) => lead.estimatedValue)),
    pipelineValue: openValue(current),
    previousPipelineValue: openValue(previous),
    lostLeads: current.filter((lead) => lead.status === "lost").length,
    openLeads: current.filter((lead) => lead.status === "new" || lead.status === "contacted").length,
    trend: buildTrend(current, window),
    services,
    sources,
    funnel: buildFunnel(current),
    periodLabel: window.label,
    granularity: window.granularity,
  };
}

/**
 * Compresses the dashboard into the aggregate payload the AI route accepts.
 * Raw patient rows never leave the browser.
 */
export function buildAggregateSummary(metrics: DashboardMetrics): AggregateSummary {
  return {
    periodLabel: metrics.periodLabel,
    totalLeads: metrics.totalLeads,
    previousTotalLeads: metrics.previousTotalLeads,
    conversionRate: Number(metrics.conversionRate.toFixed(4)),
    previousConversionRate: Number(metrics.previousConversionRate.toFixed(4)),
    bookedRate: Number(metrics.bookedRate.toFixed(4)),
    averageValue: Math.round(metrics.averageValue),
    pipelineValue: Math.round(metrics.pipelineValue),
    byService: metrics.services.map((group) => ({
      label: group.label,
      count: group.count,
      converted: group.converted,
    })),
    bySource: metrics.sources.slice(0, 8).map((group) => ({
      label: group.label,
      count: group.count,
      converted: group.converted,
      conversionRate: Number(group.conversionRate.toFixed(4)),
    })),
    funnel: metrics.funnel.map((point) => ({ stage: point.label, count: point.count })),
    weeklyTrend: metrics.trend.slice(-12).map((point) => ({
      week: point.label,
      leads: point.leads,
      converted: point.converted,
    })),
    lostLeads: metrics.lostLeads,
    unresolvedLeads: metrics.openLeads,
  };
}

export function deltaPercent(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}

export function serviceOptions(leads: Lead[]): ServiceLine[] {
  const present = new Set(leads.map((lead) => lead.service));
  return [...present]
    .filter((service): service is ServiceLine => service !== "Other")
    .sort((a, b) => a.localeCompare(b));
}
