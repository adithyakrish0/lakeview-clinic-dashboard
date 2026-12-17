import { z } from "zod";
import {
  LEAD_STATUSES,
  REFERRAL_SOURCES,
  SERVICE_LINES,
  type Lead,
  type LeadStatus,
} from "@/lib/types";

/** Upload guard rails — enforced on the client and again in the parsing layer. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMPORT_ROWS = 5000;
export const ACCEPTED_EXTENSIONS = [".csv", ".xlsx", ".xls"] as const;

export const leadStatusSchema = z.enum(LEAD_STATUSES);

export const serviceLineSchema = z.union([z.enum(SERVICE_LINES), z.literal("Other")]);

export const referralSourceSchema = z.union([z.enum(REFERRAL_SOURCES), z.literal("Other")]);

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected an ISO date (YYYY-MM-DD)");

export const leadSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  source: referralSourceSchema,
  service: serviceLineSchema,
  status: leadStatusSchema,
  assignedTo: z.string().nullable(),
  inquiryDate: isoDateSchema,
  estimatedValue: z.number().finite().min(0),
  notes: z.string().nullable(),
  flags: z.array(z.string()).default([]),
  createdAt: z.string().min(1),
});

export const leadsSchema = z.array(leadSchema);

/** Row shape posted to /api/leads (server assigns ids + timestamps). */
export const newLeadSchema = leadSchema.omit({ id: true, createdAt: true });

export const importPayloadSchema = z.object({
  leads: z.array(newLeadSchema).min(1).max(MAX_IMPORT_ROWS),
});

export const statusUpdateSchema = z.object({
  status: leadStatusSchema,
});

export const aggregateSummarySchema = z.object({
  periodLabel: z.string().min(1).max(80),
  totalLeads: z.number().int().min(0),
  previousTotalLeads: z.number().int().min(0),
  conversionRate: z.number().min(0).max(1),
  previousConversionRate: z.number().min(0).max(1),
  bookedRate: z.number().min(0).max(1),
  averageValue: z.number().min(0),
  pipelineValue: z.number().min(0),
  byService: z
    .array(
      z.object({
        label: z.string().min(1).max(60),
        count: z.number().int().min(0),
        converted: z.number().int().min(0),
      }),
    )
    .max(12),
  bySource: z
    .array(
      z.object({
        label: z.string().min(1).max(60),
        count: z.number().int().min(0),
        converted: z.number().int().min(0),
        conversionRate: z.number().min(0).max(1),
      }),
    )
    .max(12),
  funnel: z
    .array(
      z.object({
        stage: z.string().min(1).max(40),
        count: z.number().int().min(0),
      }),
    )
    .max(8),
  weeklyTrend: z
    .array(
      z.object({
        week: z.string().min(1).max(20),
        leads: z.number().int().min(0),
        converted: z.number().int().min(0),
      }),
    )
    .max(30),
  lostLeads: z.number().int().min(0),
  unresolvedLeads: z.number().int().min(0),
});

export type AggregateSummaryInput = z.infer<typeof aggregateSummarySchema>;

export const summaryRequestSchema = z.object({
  summary: aggregateSummarySchema,
});

/** The AI summary must be exactly three non-empty bullets. */
export const summaryBulletsSchema = z.object({
  bullets: z
    .array(
      z.object({
        label: z.string().trim().min(1, "Every bullet needs a label.").max(40),
        body: z.string().trim().min(1, "Every bullet needs text.").max(400),
      }),
    )
    .length(3, "Return exactly three bullets."),
});

export type SummaryBullets = z.infer<typeof summaryBulletsSchema>;

/** Narrowing helper used by the table's inline editor. */
export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

/** Runtime guard for data restored from localStorage. */
export function parseStoredLeads(value: unknown): Lead[] | null {
  const result = leadsSchema.safeParse(value);
  return result.success ? result.data : null;
}

export function extensionOf(filename: string): string {
  const index = filename.lastIndexOf(".");
  return index === -1 ? "" : filename.slice(index).toLowerCase();
}

export function fileValidationError(file: { name: string; size: number }): string | null {
  if (!ACCEPTED_EXTENSIONS.includes(extensionOf(file.name) as (typeof ACCEPTED_EXTENSIONS)[number])) {
    return "That file type isn't supported. Upload a .csv, .xlsx or .xls file.";
  }
  if (file.size === 0) {
    return "That file is empty. Add some rows and try again.";
  }
  if (file.size > MAX_FILE_BYTES) {
    return `That file is ${(file.size / (1024 * 1024)).toFixed(1)} MB — the limit is 5 MB. Split it and upload again.`;
  }
  return null;
}
