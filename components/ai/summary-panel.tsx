"use client";

import * as React from "react";
import { Activity, AlertTriangle, ArrowRight, Check, Copy, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLeads } from "@/components/providers/leads-provider";
import { buildAggregateSummary } from "@/lib/stats/aggregate";
import { cn } from "@/lib/utils";

type Status = "idle" | "loading" | "done" | "error";

type Bullet = { label: string; body: string };

const ICONS = [Activity, AlertTriangle, ArrowRight] as const;

function stripMarkdown(value: string): string {
  return value.replace(/\*\*/g, "").trim();
}

/** Trust the server's validation, but check the shape again before showing it. */
function readBullets(payload: unknown): Bullet[] {
  if (!payload || typeof payload !== "object" || !("bullets" in payload)) {
    throw new Error("The summary came back in an unexpected shape. Please try again.");
  }
  const raw = (payload as { bullets: unknown }).bullets;
  if (!Array.isArray(raw) || raw.length !== 3) {
    throw new Error("The summary did not have exactly three bullets. Please try again.");
  }
  const bullets: Bullet[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      throw new Error("The summary came back in an unexpected shape. Please try again.");
    }
    const label = typeof (item as { label?: unknown }).label === "string" ? (item as { label: string }).label.trim() : "";
    const body = typeof (item as { body?: unknown }).body === "string" ? (item as { body: string }).body.trim() : "";
    if (!label || !body) {
      throw new Error("The summary had an empty bullet. Please try again.");
    }
    bullets.push({ label, body });
  }
  return bullets;
}

function InlineBold({ text }: { text: string }) {
  const segments = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {segments.map((segment, index) =>
        segment.startsWith("**") && segment.endsWith("**") && segment.length > 4 ? (
          <strong key={index} className="font-semibold text-foreground">
            {segment.slice(2, -2)}
          </strong>
        ) : (
          <React.Fragment key={index}>{segment}</React.Fragment>
        ),
      )}
    </>
  );
}

export function SummaryPanel() {
  const { metrics, filters, leads } = useLeads();
  const [status, setStatus] = React.useState<Status>("idle");
  const [bullets, setBullets] = React.useState<Bullet[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  React.useEffect(() => {
    setStatus("idle");
    setBullets([]);
    setError(null);
  }, [filters.preset, filters.service]);

  const generate = React.useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    setBullets([]);
    setError(null);
    setCopied(false);

    try {
      const summary = buildAggregateSummary(metrics);
      const response = await fetch("/api/ai/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ summary }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        const message =
          payload && typeof payload === "object" && "error" in payload
            ? String((payload as { error: unknown }).error)
            : "The summary service didn't respond. Please try again.";
        throw new Error(message);
      }

      const payload: unknown = await response.json().catch(() => null);
      const next = readBullets(payload);
      setBullets(next);
      setStatus("done");
    } catch (caught) {
      if (controller.signal.aborted) return;
      const message =
        caught instanceof Error ? caught.message : "Something went wrong generating the summary.";
      setError(message);
      setStatus("error");
    }
  }, [metrics]);

  const copy = React.useCallback(async () => {
    const text = bullets.map((bullet) => `${bullet.label} — ${stripMarkdown(bullet.body)}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Summary copied to clipboard");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Clipboard isn't available in this browser");
    }
  }, [bullets]);

  const hasData = metrics.totalLeads > 0;
  const loading = status === "loading";

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row items-start justify-between space-y-0 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CardTitle>Executive summary</CardTitle>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-muted px-1.5 py-0.5 text-[10px] font-medium text-primary">
              <Sparkles className="h-2.5 w-2.5" />
              Gemini
            </span>
          </div>
          <CardDescription>
            Three bullets generated from aggregate statistics — no patient rows leave this page.
          </CardDescription>
        </div>
        <div className="flex items-center gap-1.5">
          {status === "done" && bullets.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => void copy()}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={status === "idle" ? "default" : "outline"}
            onClick={() => void generate()}
            disabled={!hasData || loading}
            aria-busy={loading}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : status === "idle" ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {loading ? "Working…" : status === "idle" ? "Generate summary" : "Regenerate"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex-1 pt-0">
        {!hasData ? (
          <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-[13px] text-muted-foreground">
            Add some leads to generate a summary for this period.
          </p>
        ) : status === "idle" ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            {["What's happening", "What's concerning", "What to do next"].map((label, index) => {
              const Icon = ICONS[index] ?? Activity;
              return (
                <div
                  key={label}
                  className="flex flex-1 items-start gap-2.5 rounded-md border border-dashed border-border p-3"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="space-y-1.5">
                    <p className="text-[12px] font-medium">{label}</p>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      {index === 0
                        ? "The clearest pattern in this period's numbers."
                        : index === 1
                          ? "The biggest risk, with the number behind it."
                          : "One specific action for this week."}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : status === "error" ? (
          <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-[12px] font-medium text-destructive">Summary unavailable</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void generate()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </Button>
          </div>
        ) : loading ? (
          <div className="grid gap-3 lg:grid-cols-3" aria-live="polite" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2 rounded-md border border-border bg-background p-3">
                <Skeleton className="h-6 w-6 rounded-md" />
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            {bullets.map((bullet, index) => {
              const Icon = ICONS[index] ?? Activity;
              return (
                <div
                  key={`${bullet.label}-${index}`}
                  className="animate-fade-in rounded-md border border-border bg-background p-3"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-md",
                        index === 1
                          ? "bg-[hsl(var(--warning)/0.14)] text-[hsl(var(--warning))]"
                          : "bg-primary-muted text-primary",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {bullet.label}
                    </p>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-foreground/90">
                    <InlineBold text={bullet.body} />
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <p className="mt-3 text-[11px] text-muted-foreground">
          {leads.length > 0
            ? `Based on ${metrics.totalLeads} leads · ${metrics.periodLabel}`
            : "Waiting for data"}
        </p>
      </CardContent>
    </Card>
  );
}
