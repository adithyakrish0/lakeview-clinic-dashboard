import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  getAuthenticatedUser,
  supabaseConfigured,
} from "@/lib/supabase/server";
import { COLUMNS, rowToLead, type LeadRow } from "@/lib/supabase/leads";
import { statusUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: { id: string } }) {
  if (!supabaseConfigured()) {
    return NextResponse.json(
      { error: "No Supabase workspace is configured for this deployment.", code: "not_configured" },
      { status: 503 },
    );
  }

  const leadId = context.params.id;
  if (!/^[0-9a-fA-F-]{36}$/.test(leadId)) {
    return NextResponse.json({ error: "Unknown lead.", code: "invalid_id" }, { status: 400 });
  }

  try {
    const client = createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) {
      return NextResponse.json({ error: "Sign in to edit leads.", code: "unauthorized" }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = statusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "That status isn't valid.", code: "invalid_status" },
        { status: 400 },
      );
    }

    const { data, error } = await client
      .from("leads")
      .update({ status: parsed.data.status })
      .eq("id", leadId)
      .eq("owner_id", user.id)
      .select(COLUMNS)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: "That lead no longer exists.", code: "not_found" }, { status: 404 });
    }

    return NextResponse.json({ lead: rowToLead(data as LeadRow) });
  } catch (error) {
    console.error("[api/leads:PATCH]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "The status update couldn't be saved.", code: "server_error" },
      { status: 500 },
    );
  }
}
