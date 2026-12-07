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

type Status = "idle" | "streaming" | "done" | "error";

const ICONS = [Activity, AlertTriangle, ArrowRight] as const;

function stripMarkdown(value: string): string {
  return value.replace(/\*\*/g, "").replace(/^[-•]\s*/gm, "").trim();
}

function parseBullets(text: string): { label: string; body: string }[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line !== "```")
    .map((line) => {
      const cleaned = line.replace(/^[-•]\s*/, "");
      const match = cleaned.match(/^\*\*(.+?)\*\*\s*[—:-]?\s*(.*)$/);
      if (match) {
        return { label: match[1] ?? "", body: match[2] ?? "" };
      }
      return { label: "", body: cleaned };
    })
    .slice(0, 4);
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
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  React.useEffect(() => {
    setStatus("idle");
    setText("");
    setError(null);
  }, [filters.preset, filters.service]);

  const generate = React.useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("streaming");
    setText("");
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

      const reader = response.body?.getReader();
      if (!reader) throw new Error("This browser couldn't read the streamed response.");

      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setText(accumulated);
      }

      if (!accumulated.trim()) {
        throw new Error("The summary came back empty. Try again in a moment.");
      }
      setStatus("done");
    } catch (caught) {
      if (controller.signal.aborted) return;
      const message =
        caught instanceof Error ? caught.message : "Something went wrong generating the summary.";
      setError(message);
      setStatus("error");
    }
  }, [metrics, filters]);

  const copy = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(stripMarkdown(text));
      setCopied(true);
      toast.success("Summary copied to clipboard");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Clipboard isn't available in this browser");
    }
  }, [text]);

  const bullets = parseBullets(text);
  const hasData = metrics.totalLeads > 0;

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
          {status === "done" && text ? (
            <Button variant="ghost" size="sm" onClick={() => void copy()}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={status === "idle" ? "default" : "outline"}
            onClick={() => void generate()}
            disabled={!hasData || status === "streaming"}
          >
            {status === "streaming" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : status === "idle" ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {status === "streaming" ? "Writing…" : status === "idle" ? "Generate summary" : "Regenerate"}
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
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-[12px] font-medium text-destructive">Summary unavailable</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void generate()}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-3">
            {bullets.length === 0 ? (
              <div className="space-y-2 lg:col-span-3">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ) : (
              bullets.map((bullet, index) => {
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
                        {bullet.label || `Point ${index + 1}`}
                      </p>
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-foreground/90">
                      <InlineBold text={bullet.body} />
                      {status === "streaming" && index === bullets.length - 1 ? (
                        <span className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-primary align-middle" />
                      ) : null}
                    </p>
                  </div>
                );
              })
            )}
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
