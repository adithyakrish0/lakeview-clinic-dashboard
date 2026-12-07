/**
 * Core domain types. Everything that crosses the API boundary is validated
 * with the Zod schemas in `lib/validation.ts`, and these types are inferred
 * from those schemas wherever practical.
 */

export const LEAD_STATUSES = [
  "new",
  "contacted",
  "booked",
  "attended",
  "converted",
  "lost",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const SERVICE_LINES = [
  "Physiotherapy",
  "Dental",
  "Chiropractic",
  "Massage Therapy",
  "Nutrition",
  "Psychology",
] as const;

export type ServiceLine = (typeof SERVICE_LINES)[number];

export const REFERRAL_SOURCES = [
  "GP Referral",
  "Website",
  "Google Ads",
  "Instagram",
  "Walk-in",
  "Patient Referral",
  "Facebook",
] as const;

export type ReferralSource = (typeof REFERRAL_SOURCES)[number];

export const PRACTITIONERS = [
  "Dr. Amara Osei",
  "Dr. Liam Whitfield",
  "Priya Raman",
  "Marco Silveira",
  "Dr. Hana Sato",
  "Nadia Haddad",
] as const;

/** A single patient enquiry, after cleaning. */
export interface Lead {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: ReferralSource | "Other";
  service: ServiceLine | "Other";
  status: LeadStatus;
  assignedTo: string | null;
  inquiryDate: string; // ISO YYYY-MM-DD
  estimatedValue: number;
  notes: string | null;
  /** Fields that could not be inferred during cleaning (human readable). */
  flags: string[];
  createdAt: string; // ISO datetime
}

/** Statuses that count as a won patient. */
export const CONVERTED_STATUSES: readonly LeadStatus[] = ["converted"];

/** Statuses that count as booked or further along the funnel. */
export const BOOKED_STATUSES: readonly LeadStatus[] = ["booked", "attended", "converted"];

/** Funnel ordering used by the status chart and the table filter. */
export const FUNNEL_STAGES: readonly { status: LeadStatus; label: string }[] = [
  { status: "new", label: "New" },
  { status: "contacted", label: "Contacted" },
  { status: "booked", label: "Booked" },
  { status: "attended", label: "Attended" },
  { status: "converted", label: "Converted" },
];

export type DateRangePreset = "7d" | "30d" | "90d" | "180d" | "all";

export interface DashboardFilters {
  preset: DateRangePreset;
  service: ServiceLine | "all";
}

/** Aggregated payload sent to the AI route. Never contains raw rows. */
export interface AggregateSummary {
  periodLabel: string;
  totalLeads: number;
  previousTotalLeads: number;
  conversionRate: number;
  previousConversionRate: number;
  bookedRate: number;
  averageValue: number;
  pipelineValue: number;
  byService: { label: string; count: number; converted: number }[];
  bySource: { label: string; count: number; converted: number; conversionRate: number }[];
  funnel: { stage: string; count: number }[];
  weeklyTrend: { week: string; leads: number; converted: number }[];
  lostLeads: number;
  unresolvedLeads: number;
}
