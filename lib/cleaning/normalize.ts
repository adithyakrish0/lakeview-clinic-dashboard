import type { RawTable } from "@/lib/cleaning/parse";
import {
  LEAD_STATUSES,
  REFERRAL_SOURCES,
  SERVICE_LINES,
  type Lead,
  type LeadStatus,
  type ReferralSource,
  type ServiceLine,
} from "@/lib/types";
import { toISODate } from "@/lib/utils";

export type CanonicalField =
  | "name"
  | "email"
  | "phone"
  | "source"
  | "service"
  | "status"
  | "inquiryDate"
  | "estimatedValue"
  | "assignedTo"
  | "notes";

export interface RowIssue {
  row: number;
  message: string;
}

export interface CleaningReport {
  totalRows: number;
  imported: number;
  duplicatesRemoved: number;
  datesFixed: number;
  numbersFixed: number;
  categoriesNormalized: number;
  valuesFlagged: number;
  rowsSkipped: number;
  missingValuesFilled: number;
  matchedFields: CanonicalField[];
  unmatchedColumns: string[];
  issues: RowIssue[];
}

export interface CleaningResult {
  leads: Lead[];
  report: CleaningReport;
}

const FIELD_ALIASES: Record<CanonicalField, string[]> = {
  name: ["name", "fullname", "patient", "patientname", "client", "clientname", "lead", "leadname", "contact", "contactname", "customername"],
  email: ["email", "emailaddress", "mail", "patientemail", "contactemail"],
  phone: ["phone", "phonenumber", "mobile", "cell", "telephone", "tel", "contactnumber", "phone1"],
  source: ["source", "leadsource", "referralsource", "channel", "origin", "acquisition", "acquisitionsource", "referredby"],
  service: ["service", "serviceline", "servicecategory", "department", "treatment", "category", "servicetype", "product"],
  status: ["status", "leadstatus", "stage", "pipelinestage", "state", "outcome"],
  inquiryDate: ["inquiryDate", "date", "created", "createdat", "datecreated", "enquirydate", "inquirydate", "submitted", "datesubmitted", "leaddate", "received", "datereceived", "appointmentdate"],
  estimatedValue: ["estimatedValue", "value", "estvalue", "estimatedvalue", "amount", "dealvalue", "potentialvalue", "revenue", "price", "fee"],
  assignedTo: ["assignedTo", "assigned", "assignedto", "owner", "practitioner", "staff", "provider", "clinician", "doctor", "assignto"],
  notes: ["notes", "note", "comments", "comment", "remarks", "description", "details"],
};

const SOURCE_ALIASES: Record<string, ReferralSource> = {
  gpreferral: "GP Referral",
  gp: "GP Referral",
  doctorreferral: "GP Referral",
  gpdoctor: "GP Referral",
  physicianreferral: "GP Referral",
  generalpractitioner: "GP Referral",
  website: "Website",
  web: "Website",
  onlineform: "Website",
  websiteform: "Website",
  webform: "Website",
  googleads: "Google Ads",
  google: "Google Ads",
  googleadwords: "Google Ads",
  adwords: "Google Ads",
  ppc: "Google Ads",
  paidsearch: "Google Ads",
  instagram: "Instagram",
  ig: "Instagram",
  instagramads: "Instagram",
  walkin: "Walk-in",
  walkins: "Walk-in",
  inperson: "Walk-in",
  foottraffic: "Walk-in",
  patientreferral: "Patient Referral",
  referral: "Patient Referral",
  wordofmouth: "Patient Referral",
  friendreferral: "Patient Referral",
  existingpatient: "Patient Referral",
  facebook: "Facebook",
  fb: "Facebook",
  meta: "Facebook",
  facebookads: "Facebook",
};

const SERVICE_ALIASES: Record<string, ServiceLine> = {
  physiotherapy: "Physiotherapy",
  physio: "Physiotherapy",
  physicaltherapy: "Physiotherapy",
  pt: "Physiotherapy",
  sportsinjury: "Physiotherapy",
  dental: "Dental",
  dentistry: "Dental",
  dentist: "Dental",
  orthodontics: "Dental",
  chiropractic: "Chiropractic",
  chiro: "Chiropractic",
  adjustment: "Chiropractic",
  massage: "Massage Therapy",
  massagetherapy: "Massage Therapy",
  rmt: "Massage Therapy",
  remedialmassage: "Massage Therapy",
  nutrition: "Nutrition",
  dietitian: "Nutrition",
  dietetics: "Nutrition",
  diet: "Nutrition",
  psychology: "Psychology",
  psychologist: "Psychology",
  mentalhealth: "Psychology",
  counselling: "Psychology",
  counseling: "Psychology",
  therapy: "Psychology",
};

const STATUS_ALIASES: Record<string, LeadStatus> = {
  new: "new",
  lead: "new",
  open: "new",
  enquiry: "new",
  inquiry: "new",
  received: "new",
  contacted: "contacted",
  called: "contacted",
  followup: "contacted",
  "followuprequired": "contacted",
  inprogress: "contacted",
  engaged: "contacted",
  booked: "booked",
  scheduled: "booked",
  appointmentbooked: "booked",
  confirmed: "booked",
  attended: "attended",
  showed: "attended",
  showedup: "attended",
  complete: "attended",
  completed: "attended",
  visited: "attended",
  converted: "converted",
  won: "converted",
  closedwon: "converted",
  signed: "converted",
  patient: "converted",
  active: "converted",
  lost: "lost",
  closedlost: "lost",
  cancelled: "lost",
  canceled: "lost",
  noshow: "lost",
  dropped: "lost",
  declined: "lost",
};

function key(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Title-cases a person's name while preserving deliberate internal capitals
 * (McDonald, DeVries) and handling O'Connor / Anne-Marie.
 */
function normaliseName(rawValue: string): string {
  return collapse(rawValue)
    .split(" ")
    .filter(Boolean)
    .map((word) => {
      const allCaps = word === word.toUpperCase();
      const hasInternalCaps = /[A-Z]/.test(word.slice(1));
      const base = allCaps || !hasInternalCaps ? word.toLowerCase() : word;
      return base.replace(/(^|['-])([a-z])/g, (_match, separator: string, letter: string) =>
        `${separator}${letter.toUpperCase()}`,
      );
    })
    .join(" ");
}

function detectColumns(headers: string[]): {
  mapping: Partial<Record<CanonicalField, number>>;
  matched: CanonicalField[];
  unmatched: string[];
} {
  const mapping: Partial<Record<CanonicalField, number>> = {};
  const unmatched: string[] = [];
  const fields = Object.keys(FIELD_ALIASES) as CanonicalField[];

  headers.forEach((header, index) => {
    const normalised = key(header);
    if (!normalised) return;

    let match: CanonicalField | null = null;
    for (const field of fields) {
      if (mapping[field] !== undefined) continue;
      if (FIELD_ALIASES[field].some((alias) => key(alias) === normalised)) {
        match = field;
        break;
      }
    }

    if (!match) {
      for (const field of fields) {
        if (mapping[field] !== undefined) continue;
        if (FIELD_ALIASES[field].some((alias) => normalised.includes(key(alias)) && key(alias).length > 3)) {
          match = field;
          break;
        }
      }
    }

    if (match) {
      mapping[match] = index;
    } else {
      unmatched.push(header);
    }
  });

  return { mapping, matched: Object.keys(mapping) as CanonicalField[], unmatched };
}

function makeISO(year: number, month: number, day: number): string | null {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return toISODate(date);
}

export interface ParsedDate {
  iso: string;
  alreadyISO: boolean;
}

export function parseDateCell(rawValue: string): ParsedDate | null {
  const raw = rawValue.trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const candidate = makeISO(
      Number(raw.slice(0, 4)),
      Number(raw.slice(5, 7)),
      Number(raw.slice(8, 10)),
    );
    if (candidate) {
      return { iso: candidate, alreadyISO: /^\d{4}-\d{2}-\d{2}$/.test(raw) };
    }
  }

  // Excel serial dates arrive as plain numbers (e.g. 46131).
  if (/^\d{5}(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    const millis = Math.round((serial - 25569) * 86_400_000);
    const date = new Date(millis);
    if (!Number.isNaN(date.getTime()) && date.getUTCFullYear() > 1990 && date.getUTCFullYear() < 2100) {
      const iso = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
        date.getUTCDate(),
      ).padStart(2, "0")}`;
      return { iso, alreadyISO: false };
    }
  }

  const numeric = raw.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (numeric) {
    const first = Number(numeric[1]);
    const second = Number(numeric[2]);
    let year = Number(numeric[3]);
    if (year < 100) year += year > 70 ? 1900 : 2000;

    // Ambiguous values default to US month-first, unless the first part can
    // only be a day (e.g. 14/03/2026).
    const monthFirst = first > 12 ? makeISO(year, second, first) : makeISO(year, first, second);
    if (monthFirst) return { iso: monthFirst, alreadyISO: false };
  }

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    if (year >= 1990 && year <= 2100) {
      return { iso: toISODate(parsed), alreadyISO: false };
    }
  }

  return null;
}

export interface ParsedNumber {
  value: number;
  changed: boolean;
}

export function parseNumberCell(rawValue: string): ParsedNumber | null {
  const raw = rawValue.trim();
  if (!raw) return null;

  const negative = /^\(.*\)$/.test(raw);
  const cleaned = raw.replace(/[()]/g, "").replace(/[^0-9.\-]/g, "");
  if (!cleaned || !/\d/.test(cleaned)) return null;

  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;

  const normalised = negative ? -Math.abs(value) : value;
  const rounded = Math.round(normalised * 100) / 100;
  return { value: rounded, changed: raw !== String(rounded) };
}

function normalisePhone(rawValue: string): string | null {
  const raw = collapse(rawValue);
  if (!raw) return null;

  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return raw;
}

function normaliseEmail(rawValue: string): string | null {
  const raw = collapse(rawValue).toLowerCase();
  if (!raw) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw) ? raw : null;
}

function resolveSource(rawValue: string): { value: ReferralSource | "Other"; matched: boolean } {
  const normalised = key(rawValue);
  if (!normalised) return { value: "Other", matched: false };
  const alias = SOURCE_ALIASES[normalised];
  if (alias) return { value: alias, matched: true };
  const canonical = REFERRAL_SOURCES.find((source) => key(source) === normalised);
  return canonical ? { value: canonical, matched: true } : { value: "Other", matched: false };
}

function resolveService(rawValue: string): { value: ServiceLine | "Other"; matched: boolean } {
  const normalised = key(rawValue);
  if (!normalised) return { value: "Other", matched: false };
  const alias = SERVICE_ALIASES[normalised];
  if (alias) return { value: alias, matched: true };
  const canonical = SERVICE_LINES.find((service) => key(service) === normalised);
  return canonical ? { value: canonical, matched: true } : { value: "Other", matched: false };
}

function resolveStatus(rawValue: string): { value: LeadStatus; matched: boolean } {
  const normalised = key(rawValue);
  if (!normalised) return { value: "new", matched: false };
  const alias = STATUS_ALIASES[normalised];
  if (alias) return { value: alias, matched: true };
  const canonical = LEAD_STATUSES.find((status) => status === normalised);
  return canonical ? { value: canonical, matched: true } : { value: "new", matched: false };
}

function dedupeKey(lead: Pick<Lead, "email" | "phone" | "name" | "inquiryDate">): string {
  if (lead.email) return `email:${lead.email}`;
  if (lead.phone) return `phone:${lead.phone.replace(/\D/g, "")}`;
  return `name:${lead.name.toLowerCase()}|${lead.inquiryDate}`;
}

const MAX_DISPLAYED_ISSUES = 25;

export function cleanTable(table: RawTable, now = new Date()): CleaningResult {
  const { mapping, matched, unmatched } = detectColumns(table.headers);

  const report: CleaningReport = {
    totalRows: table.rows.length,
    imported: 0,
    duplicatesRemoved: 0,
    datesFixed: 0,
    numbersFixed: 0,
    categoriesNormalized: 0,
    valuesFlagged: 0,
    rowsSkipped: 0,
    missingValuesFilled: 0,
    matchedFields: matched,
    unmatchedColumns: unmatched,
    issues: [],
  };

  const leads: Lead[] = [];
  const seen = new Set<string>();
  const todayISO = toISODate(now);
  const createdAt = now.toISOString();

  const valueAt = (row: string[], field: CanonicalField): string => {
    const index = mapping[field];
    return index === undefined ? "" : collapse(row[index] ?? "");
  };

  const addIssue = (rowNumber: number, message: string) => {
    if (report.issues.length < MAX_DISPLAYED_ISSUES) {
      report.issues.push({ row: rowNumber, message });
    }
  };

  table.rows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-based, plus the header row
    const flags: string[] = [];

    const name = normaliseName(valueAt(row, "name"));
    if (!name) {
      report.rowsSkipped += 1;
      addIssue(rowNumber, "Skipped: no patient name in this row.");
      return;
    }

    let email = normaliseEmail(valueAt(row, "email"));
    if (!email && valueAt(row, "email")) {
      flags.push("Invalid email");
      report.valuesFlagged += 1;
    }

    let phone = normalisePhone(valueAt(row, "phone"));

    const sourceRaw = valueAt(row, "source");
    const source = resolveSource(sourceRaw);
    if (sourceRaw) {
      if (!source.matched || key(sourceRaw) !== key(source.value)) {
        report.categoriesNormalized += 1;
      }
      if (!source.matched) flags.push(`Unknown source "${sourceRaw.slice(0, 32)}"`);
    } else {
      report.missingValuesFilled += 1;
      flags.push("Missing source");
    }

    const serviceRaw = valueAt(row, "service");
    const service = resolveService(serviceRaw);
    if (serviceRaw) {
      if (!service.matched || key(serviceRaw) !== key(service.value)) {
        report.categoriesNormalized += 1;
      }
      if (!service.matched) flags.push(`Unknown service "${serviceRaw.slice(0, 32)}"`);
    } else {
      report.missingValuesFilled += 1;
      flags.push("Missing service");
    }

    const statusRaw = valueAt(row, "status");
    const status = resolveStatus(statusRaw);
    if (statusRaw) {
      if (!status.matched || key(statusRaw) !== key(status.value)) {
        report.categoriesNormalized += 1;
      }
      if (!status.matched) flags.push(`Unknown status "${statusRaw.slice(0, 32)}"`);
    } else {
      report.missingValuesFilled += 1;
      flags.push("Missing status");
    }

    const dateRaw = valueAt(row, "inquiryDate");
    const parsedDate = parseDateCell(dateRaw);
    let inquiryDate = todayISO;
    if (parsedDate) {
      inquiryDate = parsedDate.iso;
      if (!parsedDate.alreadyISO) report.datesFixed += 1;
    } else {
      report.missingValuesFilled += 1;
      flags.push(dateRaw ? "Unreadable date" : "Missing date");
      addIssue(rowNumber, dateRaw ? `Date "${dateRaw}" couldn't be read — used today instead.` : "No date — used today.");
    }

    const valueRaw = valueAt(row, "estimatedValue");
    const parsedValue = parseNumberCell(valueRaw);
    let estimatedValue = 0;
    if (parsedValue) {
      estimatedValue = parsedValue.value;
      if (parsedValue.changed) report.numbersFixed += 1;
    } else {
      report.valuesFlagged += 1;
      flags.push(valueRaw ? "Invalid value" : "Missing value");
    }

    let assignedTo = normaliseName(valueAt(row, "assignedTo")) || null;
    if (!assignedTo) {
      report.missingValuesFilled += 1;
      flags.push("Unassigned");
      // Later-stage leads should never look quietly owned by nobody.
      if (status.value !== "new" && status.value !== "contacted") {
        assignedTo = "Unassigned";
      }
    }

    const notes = valueAt(row, "notes") || null;

    const lead: Lead = {
      id: `import-${Date.now().toString(36)}-${index}`,
      name,
      email,
      phone,
      source: source.value,
      service: service.value,
      status: status.value,
      assignedTo,
      inquiryDate,
      estimatedValue,
      notes,
      flags,
      createdAt,
    };

    const dedupe = dedupeKey(lead);
    if (seen.has(dedupe)) {
      report.duplicatesRemoved += 1;
      addIssue(rowNumber, `Duplicate of an earlier row (${email ?? phone ?? name}).`);
      return;
    }
    seen.add(dedupe);

    // Drop empty optional strings to keep the table tidy.
    if (email === "") email = null;
    if (phone === "") phone = null;

    leads.push(lead);
  });

  report.imported = leads.length;
  return { leads, report };
}

export function reportHighlights(report: CleaningReport): { label: string; value: string; tone: "neutral" | "good" | "warn" }[] {
  return [
    { label: "Rows read", value: String(report.totalRows), tone: "neutral" },
    { label: "Leads imported", value: String(report.imported), tone: "good" },
    { label: "Duplicates removed", value: String(report.duplicatesRemoved), tone: report.duplicatesRemoved ? "warn" : "neutral" },
    { label: "Dates fixed", value: String(report.datesFixed), tone: report.datesFixed ? "warn" : "neutral" },
    { label: "Numbers coerced", value: String(report.numbersFixed), tone: report.numbersFixed ? "warn" : "neutral" },
    { label: "Categories normalised", value: String(report.categoriesNormalized), tone: report.categoriesNormalized ? "warn" : "neutral" },
    { label: "Blanks filled", value: String(report.missingValuesFilled), tone: report.missingValuesFilled ? "warn" : "neutral" },
    { label: "Rows skipped", value: String(report.rowsSkipped), tone: report.rowsSkipped ? "warn" : "neutral" },
  ];
}
