import { LocalLeadRepository } from "@/lib/data/local-repository";
import { SupabaseLeadRepository } from "@/lib/data/supabase-repository";
import type { Lead, LeadStatus } from "@/lib/types";

export interface LeadRepository {
  readonly mode: "demo" | "supabase";
  list(): Promise<Lead[]>;
  insertMany(leads: Omit<Lead, "id" | "createdAt">[]): Promise<Lead[]>;
  updateStatus(id: string, status: LeadStatus): Promise<Lead | null>;
  seed(leads: Lead[]): Promise<Lead[]>;
  clear(): Promise<void>;
}

/**
 * The public Supabase env vars are inlined at build time, so this decision is
 * made once per deployment. Without them the app runs fully client-side.
 */
export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

export function createLeadRepository(): LeadRepository {
  return isSupabaseConfigured ? new SupabaseLeadRepository() : new LocalLeadRepository();
}

export const repository: LeadRepository = createLeadRepository();
