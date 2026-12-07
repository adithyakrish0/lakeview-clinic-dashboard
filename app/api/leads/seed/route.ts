import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  getAuthenticatedUser,
  supabaseConfigured,
} from "@/lib/supabase/server";
import { COLUMNS, leadToRow, rowToLead, type LeadRow } from "@/lib/supabase/leads";
import { leadsSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SEED_ROWS = 1000;

/**
 * Replaces the signed-in user's workspace with the supplied demo dataset.
 * Scoped to owner_id, so one user can never touch another's rows.
 */
export async function POST(request: Request) {
  if (!supabaseConfigured()) {
    return NextResponse.json(
      { error: "No Supabase workspace is configured for this deployment.", code: "not_configured" },
      { status: 503 },
    );
  }

  try {
    const client = createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) {
      return NextResponse.json({ error: "Sign in to load demo data.", code: "unauthorized" }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    const payload = body as { leads?: unknown } | null;
    const parsed = leadsSchema.safeParse(payload?.leads);
    if (!parsed.success || parsed.data.length > MAX_SEED_ROWS) {
      return NextResponse.json(
        { error: "That demo dataset was rejected.", code: "invalid_seed" },
        { status: 400 },
      );
    }

    const deletion = await client.from("leads").delete().eq("owner_id", user.id);
    if (deletion.error) throw deletion.error;

    const rows = parsed.data.map((lead) => leadToRow(lead, user.id));
    const { data, error } = await client.from("leads").insert(rows).select(COLUMNS);
    if (error) throw error;

    return NextResponse.json(
      { leads: (data as LeadRow[]).map(rowToLead) },
      { status: 201 },
    );
  } catch (error) {
    console.error("[api/leads/seed]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "Demo data couldn't be loaded into the workspace.", code: "server_error" },
      { status: 500 },
    );
  }
}
