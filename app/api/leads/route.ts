import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  getAuthenticatedUser,
  supabaseConfigured,
} from "@/lib/supabase/server";
import { COLUMNS, leadToRow, rowToLead, type LeadRow } from "@/lib/supabase/leads";
import { importPayloadSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NOT_CONFIGURED = NextResponse.json(
  {
    error:
      "This deployment has no Supabase workspace configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    code: "not_configured",
  },
  { status: 503 },
);

export async function GET() {
  if (!supabaseConfigured()) return NOT_CONFIGURED;

  try {
    const client = createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) {
      return NextResponse.json({ error: "Sign in to view the workspace.", code: "unauthorized" }, { status: 401 });
    }

    const { data, error } = await client
      .from("leads")
      .select(COLUMNS)
      .eq("owner_id", user.id)
      .order("inquiry_date", { ascending: false })
      .limit(5000);

    if (error) throw error;
    return NextResponse.json({ leads: (data as LeadRow[]).map(rowToLead) });
  } catch (error) {
    console.error("[api/leads:GET]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "Couldn't load leads from the workspace.", code: "server_error" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  if (!supabaseConfigured()) return NOT_CONFIGURED;

  try {
    const client = createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) {
      return NextResponse.json({ error: "Sign in to import leads.", code: "unauthorized" }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = importPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Some rows were invalid and weren't imported.", code: "invalid_rows" },
        { status: 400 },
      );
    }

    const rows = parsed.data.leads.map((lead) => leadToRow(lead, user.id));
    const { data, error } = await client.from("leads").insert(rows).select(COLUMNS);
    if (error) throw error;

    return NextResponse.json({ leads: (data as LeadRow[]).map(rowToLead) }, { status: 201 });
  } catch (error) {
    console.error("[api/leads:POST]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "The import couldn't be saved. Please try again.", code: "server_error" },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  if (!supabaseConfigured()) return NOT_CONFIGURED;

  try {
    const client = createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) {
      return NextResponse.json({ error: "Sign in to clear the workspace.", code: "unauthorized" }, { status: 401 });
    }

    const { error } = await client.from("leads").delete().eq("owner_id", user.id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/leads:DELETE]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "The workspace couldn't be cleared.", code: "server_error" },
      { status: 500 },
    );
  }
}
