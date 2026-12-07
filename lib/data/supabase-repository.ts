import { leadsSchema } from "@/lib/validation";
import type { Lead, LeadStatus } from "@/lib/types";

/**
 * Talks to the Next.js route handlers, which hold the Supabase session and
 * enforce Row Level Security. The browser never sees a database credential.
 */
export class SupabaseLeadRepository {
  readonly mode = "supabase" as const;

  private async request<T>(input: string, init?: RequestInit): Promise<T> {
    const response = await fetch(input, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });

    const text = await response.text();
    const payload: unknown = text ? JSON.parse(text) : null;

    if (!response.ok) {
      const message =
        payload && typeof payload === "object" && "error" in payload
          ? String((payload as { error: unknown }).error)
          : "The workspace couldn't be reached. Please try again.";
      throw new Error(message);
    }
    return payload as T;
  }

  async list(): Promise<Lead[]> {
    const data = await this.request<{ leads: unknown }>("/api/leads", { method: "GET" });
    return leadsSchema.parse(data.leads);
  }

  async insertMany(leads: Omit<Lead, "id" | "createdAt">[]): Promise<Lead[]> {
    const data = await this.request<{ leads: unknown }>("/api/leads", {
      method: "POST",
      body: JSON.stringify({ leads }),
    });
    return leadsSchema.parse(data.leads);
  }

  async updateStatus(id: string, status: LeadStatus): Promise<Lead | null> {
    const data = await this.request<{ lead: unknown | null }>(`/api/leads/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (!data.lead) return null;
    return leadsSchema.element.parse(data.lead);
  }

  async seed(leads: Lead[]): Promise<Lead[]> {
    const data = await this.request<{ leads: unknown }>("/api/leads/seed", {
      method: "POST",
      body: JSON.stringify({ leads }),
    });
    return leadsSchema.parse(data.leads);
  }

  async clear(): Promise<void> {
    await this.request<{ ok: boolean }>("/api/leads", { method: "DELETE" });
  }
}

export const supabaseLeadRepository = new SupabaseLeadRepository();
