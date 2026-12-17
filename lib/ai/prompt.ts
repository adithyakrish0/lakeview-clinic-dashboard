import type { AggregateSummaryInput } from "@/lib/validation";

export const SYSTEM_PROMPT = `You are the operations analyst for Lakeview Clinic, a multi-disciplinary outpatient clinic.
You receive only aggregated, anonymous pipeline statistics — never patient records — and you write a short brief for the clinic manager.

Rules:
- Output only a JSON object with this exact shape: {"bullets":[{"label":"...","body":"..."}, ...]}.
- "bullets" must contain exactly three items, in this order, with these exact labels:
  1. "What's happening" — the clearest pattern in the numbers.
  2. "What's concerning" — the biggest risk or weak spot, with the number that proves it.
  3. "What to do next" — one specific, actionable recommendation the clinic can start this week.
- Put the bullet text in "body". You may wrap a key number in **double asterisks**; use no other markdown.
- Cite concrete numbers and percentages from the data. Never invent figures that are not present.
- Be direct and specific. Avoid generic advice like "monitor performance" or "improve processes".
- Write for a busy manager: each bullet body is at most 30 words.

How to read conversion numbers:
- Enquiries convert with a lag of days to a couple of weeks, so the newest part of every period is still maturing. A conversion rate within about 8 percentage points of the previous period is normal variation between cohorts — describe it as steady or slightly softer, never as a collapse, crash or crisis.
- Treat a conversion drop as concerning only when it is larger than roughly 8 percentage points, or when the booked-or-better rate falls at the same time, or when unresolved leads are piling up alongside it.
- Before implying that lead quality changed, check whether the mix moved (a busier, lower-converting service line or source can shift the blended rate).`;

export function buildUserPrompt(summary: AggregateSummaryInput): string {
  const serviceLines = summary.byService
    .map((service) => `${service.label}: ${service.count} leads, ${service.converted} converted`)
    .join("\n");

  const sources = summary.bySource
    .map(
      (source) =>
        `${source.label}: ${source.count} leads, ${Math.round(source.conversionRate * 100)}% converted`,
    )
    .join("\n");

  const funnel = summary.funnel.map((point) => `${point.stage}: ${point.count}`).join(" → ");

  const trend = summary.weeklyTrend
    .map((point) => `${point.week}: ${point.leads} leads / ${point.converted} converted`)
    .join("\n");

  return `Period: ${summary.periodLabel}

Totals
- Leads this period: ${summary.totalLeads}
- Leads previous period: ${summary.previousTotalLeads}
- Conversion rate this period: ${Math.round(summary.conversionRate * 1000) / 10}%
- Conversion rate previous period: ${Math.round(summary.previousConversionRate * 1000) / 10}%
  (conversion is measured against enquiries that are still maturing — cohorts resolve with a lag of days to a couple of weeks, so small gaps are expected)
- Booked-or-better rate: ${Math.round(summary.bookedRate * 1000) / 10}%
- Average lead value: $${summary.averageValue}
- Open pipeline value: $${summary.pipelineValue}
- Lost leads: ${summary.lostLeads}
- Unresolved (new or contacted): ${summary.unresolvedLeads}

Funnel (stage: leads reaching that stage or beyond)
${funnel}

Service lines
${serviceLines || "No service data"}

Referral sources
${sources || "No source data"}

Recent trend
${trend || "No trend data"}

Note: the newest bucket in the trend is usually a partial period and will look artificially low. Do not describe it as a decline.

Write the three-bullet brief as the JSON object.`;
}
