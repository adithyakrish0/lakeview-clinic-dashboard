import { NextResponse } from "next/server";
import {
  AiNotConfiguredError,
  SummaryFormatError,
  generateExecutiveSummary,
} from "@/lib/ai/gemini";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { summaryRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return `ai:${ip}`;
}

export async function POST(request: Request) {
  const limit = checkRateLimit(clientKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `You've hit the summary limit (${limit.limit} per 10 minutes). Try again in ${Math.ceil(
          limit.retryAfterSeconds / 60,
        )} minute(s).`,
        code: "rate_limited",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON body.", code: "bad_request" }, { status: 400 });
  }

  const parsed = summaryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "That summary request was malformed. Refresh the page and try again.",
        code: "bad_request",
      },
      { status: 400 },
    );
  }

  try {
    const result = await generateExecutiveSummary(parsed.data.summary);
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Remaining": String(limit.remaining),
      },
    });
  } catch (error) {
    if (error instanceof SummaryFormatError) {
      console.error("[ai/summary]", error.message);
      return NextResponse.json(
        {
          error: "The summary didn't have exactly three valid bullets after a retry. Your data is safe — please try again.",
          code: "invalid_summary",
        },
        { status: 502 },
      );
    }
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json(
        {
          error:
            "The AI summary isn't configured on this deployment yet. Add GEMINI_API_KEY to the environment and redeploy.",
          code: "not_configured",
        },
        { status: 503 },
      );
    }
    console.error("[ai/summary]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      {
        error: "The summary service didn't respond. Your data is safe — please try again.",
        code: "upstream_error",
      },
      { status: 502 },
    );
  }
}
