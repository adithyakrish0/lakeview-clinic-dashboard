import type { Lead, LeadStatus } from "@/lib/types";
import { REFERRAL_SOURCES, SERVICE_LINES, LEAD_STATUSES } from "@/lib/types";

export interface LeadRow {
  id: string;
  owner_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string;
  service: string;
  status: LeadStatus;
  assigned_to: string | null;
  inquiry_date: string;
  estimated_value: number | string;
  notes: string | null;
  flags: string[] | null;
  created_at: string;
}

const COLUMNS =
  "id, owner_id, name, email, phone, source, service, status, assigned_to, inquiry_date, estimated_value, notes, flags, created_at";

export { COLUMNS };

function asSource(value: string): Lead["source"] {
  return REFERRAL_SOURCES.includes(value as (typeof REFERRAL_SOURCES)[number])
    ? (value as Lead["source"])
    : "Other";
}

function asService(value: string): Lead["service"] {
  return SERVICE_LINES.includes(value as (typeof SERVICE_LINES)[number])
    ? (value as Lead["service"])
    : "Other";
}

function asStatus(value: string): LeadStatus {
  return LEAD_STATUSES.includes(value as LeadStatus) ? (value as LeadStatus) : "new";
}

export function rowToLead(row: LeadRow): Lead {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    source: asSource(row.source),
    service: asService(row.service),
    status: asStatus(row.status),
    assignedTo: row.assigned_to,
    inquiryDate: row.inquiry_date,
    estimatedValue: Number(row.estimated_value) || 0,
    notes: row.notes,
    flags: Array.isArray(row.flags) ? row.flags : [],
    createdAt: row.created_at,
  };
}

export interface LeadInsert {
  owner_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string;
  service: string;
  status: LeadStatus;
  assigned_to: string | null;
  inquiry_date: string;
  estimated_value: number;
  notes: string | null;
  flags: string[];
}

export function leadToRow(lead: Omit<Lead, "id" | "createdAt">, ownerId: string): LeadInsert {
  return {
    owner_id: ownerId,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    source: lead.source,
    service: lead.service,
    status: lead.status,
    assigned_to: lead.assignedTo,
    inquiry_date: lead.inquiryDate,
    estimated_value: lead.estimatedValue,
    notes: lead.notes,
    flags: lead.flags,
  };
}
