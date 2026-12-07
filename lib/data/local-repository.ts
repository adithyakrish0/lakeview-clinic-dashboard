import { parseStoredLeads } from "@/lib/validation";
import type { Lead, LeadStatus } from "@/lib/types";

const STORAGE_KEY = "lakeview.leads.v1";
const STORAGE_VERSION = 1;

interface StoredShape {
  version: number;
  leads: Lead[];
}

function hasWindow(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readAll(): Lead[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "version" in parsed &&
      (parsed as StoredShape).version === STORAGE_VERSION
    ) {
      return parseStoredLeads((parsed as StoredShape).leads) ?? [];
    }
    return [];
  } catch {
    return [];
  }
}

function writeAll(leads: Lead[]): void {
  if (!hasWindow()) return;
  const payload: StoredShape = { version: STORAGE_VERSION, leads };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `lead-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export class LocalLeadRepository {
  readonly mode = "demo" as const;

  async list(): Promise<Lead[]> {
    return readAll();
  }

  async insertMany(leads: Omit<Lead, "id" | "createdAt">[]): Promise<Lead[]> {
    const existing = readAll();
    const createdAt = new Date().toISOString();
    const created = leads.map<Lead>((lead) => ({
      ...lead,
      id: makeId(),
      createdAt,
    }));
    writeAll([...created, ...existing]);
    return created;
  }

  async updateStatus(id: string, status: LeadStatus): Promise<Lead | null> {
    const existing = readAll();
    const index = existing.findIndex((lead) => lead.id === id);
    if (index === -1) return null;
    const current = existing[index];
    if (!current) return null;
    const updated: Lead = { ...current, status };
    const next = [...existing];
    next[index] = updated;
    writeAll(next);
    return updated;
  }

  async seed(leads: Lead[]): Promise<Lead[]> {
    writeAll(leads);
    return leads;
  }

  async clear(): Promise<void> {
    if (!hasWindow()) return;
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export const localLeadRepository = new LocalLeadRepository();
