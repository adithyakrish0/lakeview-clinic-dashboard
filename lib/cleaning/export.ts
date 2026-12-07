import Papa from "papaparse";
import type { Lead } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Column names shown in the import preview, in table order. */
const PREVIEW_HEADERS = [
  "Name",
  "Email",
  "Phone",
  "Source",
  "Service",
  "Status",
  "Inquiry Date",
  "Value",
  "Assigned To",
  "Notes",
] as const;

export const PREVIEW_ROW_LIMIT = 10;

const HEADERS = [
  "Name",
  "Email",
  "Phone",
  "Source",
  "Service",
  "Status",
  "Inquiry Date",
  "Estimated Value",
  "Assigned To",
  "Notes",
  "Data Flags",
] as const;

export function leadsToCsv(leads: Lead[]): string {
  const rows = leads.map((lead) => [
    lead.name,
    lead.email ?? "",
    lead.phone ?? "",
    lead.source,
    lead.service,
    lead.status,
    lead.inquiryDate,
    lead.estimatedValue.toFixed(2),
    lead.assignedTo ?? "",
    lead.notes ?? "",
    lead.flags.join("; "),
  ]);

  return Papa.unparse({ fields: [...HEADERS], data: rows }, { newline: "\r\n" });
}

export function csvFilename(prefix = "lakeview-leads"): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${prefix}-${stamp}.csv`;
}

export function leadsToPreviewMatrix(leads: Lead[]): { headers: string[]; rows: string[][] } {
  return {
    headers: [...PREVIEW_HEADERS],
    rows: leads.map((lead) => [
      lead.name,
      lead.email ?? "—",
      lead.phone ?? "—",
      lead.source,
      lead.service,
      titleCase(lead.status),
      lead.inquiryDate,
      formatCurrency(lead.estimatedValue),
      lead.assignedTo ?? "—",
      lead.notes ?? "—",
    ]),
  };
}
