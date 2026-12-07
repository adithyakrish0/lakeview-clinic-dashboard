import {
  PRACTITIONERS,
  type Lead,
  type LeadStatus,
  type ReferralSource,
  type ServiceLine,
} from "@/lib/types";
import { addDays, toISODate } from "@/lib/utils";

/**
 * Deterministic demo dataset. A seeded PRNG keeps the numbers stable across
 * reloads (so screenshots and the AI summary stay consistent) while still
 * looking like a real clinic's lead log.
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  "Olivia", "Noah", "Emma", "Liam", "Ava", "Ethan", "Sophia", "Mason", "Isabella", "Lucas",
  "Mia", "Logan", "Amelia", "James", "Harper", "Elijah", "Evelyn", "Oliver", "Abigail", "Jacob",
  "Emily", "Benjamin", "Ella", "Alexander", "Scarlett", "Daniel", "Grace", "Henry", "Chloe", "Jack",
  "Priya", "Arjun", "Mei", "Hiroshi", "Fatima", "Omar", "Sofia", "Mateo", "Zara", "Kofi",
] as const;

const LAST_NAMES = [
  "Bennett", "Carter", "Delgado", "Ellis", "Foster", "Grant", "Hayes", "Iqbal", "Jensen", "Keller",
  "Lombardi", "Mensah", "Nakamura", "O'Connor", "Patel", "Quinn", "Reyes", "Sullivan", "Thompson",
  "Underwood", "Vasquez", "Whitfield", "Xu", "Young", "Zimmerman", "Adeyemi", "Brooks", "Chen",
  "Dumont", "Eriksen", "Farah", "Gupta", "Hoffman", "Ivanova", "Jaramillo", "Kowalski",
] as const;

const NOTES_BY_STATUS: Record<LeadStatus, readonly string[]> = {
  new: ["Submitted the online intake form.", "Left a voicemail after hours.", ""],
  contacted: ["Prefers a Tuesday morning slot.", "Asked about direct billing.", "Follow-up call scheduled."],
  booked: ["Booked for initial assessment.", "Requested a female practitioner.", "Arriving from a GP referral."],
  attended: ["Attended first session, follow-up in two weeks.", "Intake completed on site."],
  converted: ["Signed a 6-session treatment plan.", "Booked a recurring maintenance schedule."],
  lost: ["Chose a clinic closer to home.", "No response after three attempts.", "Cost was a concern."],
};

const VALUE_RANGE: Record<ServiceLine, readonly [number, number]> = {
  Physiotherapy: [140, 420],
  Dental: [520, 2400],
  Chiropractic: [95, 260],
  "Massage Therapy": [80, 220],
  Nutrition: [180, 480],
  Psychology: [150, 400],
};

const SOURCE_WEIGHTS: Record<ReferralSource, number> = {
  "GP Referral": 24,
  Website: 19,
  "Google Ads": 16,
  "Patient Referral": 14,
  Instagram: 10,
  "Walk-in": 9,
  Facebook: 8,
};

const SERVICE_WEIGHTS: Record<ServiceLine, number> = {
  Physiotherapy: 30,
  Dental: 23,
  Chiropractic: 14,
  "Massage Therapy": 13,
  Nutrition: 11,
  Psychology: 9,
};

function weightedPick<T extends string>(
  entries: Record<T, number>,
  random: () => number,
): T {
  const keys = Object.keys(entries) as T[];
  const total = keys.reduce((sum, key) => sum + entries[key], 0);
  let threshold = random() * total;
  for (const key of keys) {
    threshold -= entries[key];
    if (threshold <= 0) return key;
  }
  return keys[keys.length - 1] as T;
}

function pickOne<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)] ?? items[0]!;
}

function intBetween(min: number, max: number, random: () => number): number {
  return Math.round(min + random() * (max - min));
}

/**
 * Cohort model rather than age-weighted noise.
 *
 * Every enquiry has a final fate: ~31% convert, ~14% are lost, the rest stay in
 * the pipeline. Converted and lost leads resolve after a short lag (most inside
 * a week or two of the enquiry), so a 30- or 90-day window reports a realistic
 * 25–32% conversion rate. The previous model let age drive the odds, which made
 * every recent cohort look like a collapse next to fully-matured older ones.
 */
const CONVERT_SHARE = 0.31;
const LOST_SHARE = 0.14;

/**
 * Days between enquiry and conversion. Front desk usually books within a day or
 * two, so nearly every enquiry has resolved within three days — which is what
 * keeps a 7-day window comparable to a 90-day window.
 */
function conversionLagDays(random: () => number): number {
  const roll = random();
  if (roll < 0.52) return 0;
  if (roll < 0.82) return 1;
  if (roll < 0.93) return 2;
  return 3;
}

function statusForAge(ageDays: number, random: () => number): LeadStatus {
  const fate = random();

  if (fate < CONVERT_SHARE) {
    if (ageDays >= conversionLagDays(random)) return "converted";
  } else if (fate < CONVERT_SHARE + LOST_SHARE) {
    const lostDay = 4 + Math.floor(Math.pow(random(), 1.3) * 24);
    if (ageDays >= lostDay) return "lost";
  }

  // Not resolved yet — how far along the funnel is this enquiry?
  const progress = random();
  if (ageDays <= 1) return "new";
  if (ageDays <= 5) return progress > 0.35 ? "new" : "contacted";
  if (ageDays <= 12) return progress > 0.4 ? "contacted" : "booked";
  if (ageDays <= 21) return progress > 0.5 ? "booked" : "attended";
  return progress > 0.6 ? "booked" : "attended";
}

export interface DemoOptions {
  count?: number;
  windowDays?: number;
  seed?: number;
  now?: Date;
}

export function generateDemoLeads(options: DemoOptions = {}): Lead[] {
  const count = options.count ?? 900;
  const windowDays = options.windowDays ?? 400;
  // Seed chosen so every preset window reports a stable ~25–29% conversion.
  const random = mulberry32(options.seed ?? 1234);
  const now = options.now ?? new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const leads: Lead[] = [];

  for (let index = 0; index < count; index += 1) {
    // Recent activity is denser: bias the offset toward the present.
    const bias = Math.pow(random(), 1.55);
    const offset = Math.min(windowDays, Math.floor(bias * windowDays));
    let inquiry = addDays(today, -offset);
    // Clinics receive very few enquiries on Sundays.
    if (inquiry.getDay() === 0 && random() > 0.35) {
      inquiry = addDays(inquiry, -1);
    }

    const ageDays = Math.round((today.getTime() - inquiry.getTime()) / 86_400_000);
    const service = weightedPick(SERVICE_WEIGHTS, random);
    const source = weightedPick(SOURCE_WEIGHTS, random);
    const status = statusForAge(ageDays, random);
    const first = pickOne(FIRST_NAMES, random);
    const last = pickOne(LAST_NAMES, random);

    const [valueMin, valueMax] = VALUE_RANGE[service];
    const rawValue = intBetween(valueMin, valueMax, random);
    const estimatedValue = Math.round(rawValue / 5) * 5;

    const hasEmail = status !== "new" ? random() > 0.04 : random() > 0.16;
    const hasPhone = random() > 0.12;
    const email = hasEmail
      ? `${first}.${last}${index % 89}@example.com`.toLowerCase().replace(/'/g, "")
      : null;
    const phone = hasPhone
      ? `(${intBetween(204, 989, random)}) ${intBetween(200, 999, random)}-${String(
          intBetween(1000, 9999, random),
        )}`
      : null;

    const assignedTo =
      status === "new" && random() > 0.45 ? null : pickOne(PRACTITIONERS, random);

    const flags: string[] = [];
    if (!hasEmail) flags.push("Missing email");
    if (!hasPhone) flags.push("Missing phone");

    leads.push({
      id: `demo-${String(index + 1).padStart(4, "0")}`,
      name: `${first} ${last}`,
      email,
      phone,
      source,
      service,
      status,
      assignedTo,
      inquiryDate: toISODate(inquiry),
      estimatedValue,
      notes: pickOne(NOTES_BY_STATUS[status], random) || null,
      flags,
      createdAt: new Date(
        inquiry.getFullYear(),
        inquiry.getMonth(),
        inquiry.getDate(),
        intBetween(8, 18, random),
        intBetween(0, 59, random),
      ).toISOString(),
    });
  }

  return leads.sort((a, b) => (a.inquiryDate < b.inquiryDate ? 1 : -1));
}

/** Small, deliberately messy table used to demo the cleaning pipeline in tests. */
export const MESSY_SAMPLE_ROWS: string[][] = [
  ["Full Name", "Email", "Phone", "Source", "Service", "Status", "Inquiry Date", "Est. Value", "Assigned To"],
  ["  olivia bennett  ", "olivia@example.com", "(204) 555-0134", "gp referral", "physio", "New", "03/14/2026", "$320", "Dr. Amara Osei"],
  ["Marcus Reyes", "marcus@example.com", "(204) 555-0119", "Website", "Dental", "booked", "14/03/2026", "1,250.00", "Dr. Liam Whitfield"],
  ["Marcus Reyes", "marcus@example.com", "(204) 555-0119", "Website", "Dental", "booked", "14/03/2026", "1,250.00", "Dr. Liam Whitfield"],
  ["Priya Patel", "", "", "instagram", "massage therapy", "CONTACTED", "Mar 16, 2026", "", ""],
  ["", "ghost@example.com", "", "google ads", "nutrition", "unknown", "2026-03-18", "n/a", ""],
  ["james o'connor", "james.oconnor@example.com", "(204) 555-0155", "patient referral", "chiropractic", "attended", "2026-03-20", "480", "Marco Silveira"],
  ["sarah nguyen", "sarah.nguyen@example.com", "204-555-0177", "google ads", "dental", "converted", "21/03/2026", "2,400", "Dr. Liam Whitfield"],
  ["tom bradley", "tom.bradley@example.com", "(204) 555-0166", "website", "physiotherapy", "new", "Mar 22, 2026", "", "Dr. Amara Osei"],
  ["aisha khan", "aisha.khan@example.com", "(204) 555-0142", "instagram", "psychology", "contacted", "2026-03-23", "$210", "Dr. Hana Sato"],
  ["derek moss", "derek.moss@example.com", "(204) 555-0188", "walk-in", "massage therapy", "booked", "24/03/2026", "160", "Nadia Haddad"],
  ["lena fischer", "lena.fischer@example.com", "(204) 555-0123", "facebook", "nutrition", "lost", "2026-03-25", "180", "Priya Raman"],
  ["rajesh menon", "rajesh.menon@example.com", "", "gp referral", "chiropractic", "attended", "Mar 26, 2026", "520", "Marco Silveira"],
  ["chloe dubois", "chloe.dubois@example.com", "(204) 555-0190", "patient referral", "physiotherapy", "converted", "2026-03-27", "390", "Dr. Amara Osei"],
  ["michael grant", "michael.grant@example.com", "(204) 555-0171", "website", "dental", "new", "28/03/2026", "1,100", "Dr. Liam Whitfield"],
];
