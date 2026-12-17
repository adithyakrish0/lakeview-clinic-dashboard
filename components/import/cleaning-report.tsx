"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { reportHighlights, type CleaningReport } from "@/lib/cleaning/normalize";
import { cn } from "@/lib/utils";

const TONE_CLASS: Record<"neutral" | "good" | "warn", string> = {
  neutral: "text-foreground",
  good: "text-[hsl(var(--success))]",
  warn: "text-[hsl(var(--warning))]",
};

export function CleaningReportCard({ report }: { report: CleaningReport }) {
  const [showIssues, setShowIssues] = React.useState(false);
  const highlights = reportHighlights(report);
  const headline = [
    `${report.duplicatesRemoved} duplicate${report.duplicatesRemoved === 1 ? "" : "s"} removed`,
    `${report.datesFixed} date${report.datesFixed === 1 ? "" : "s"} fixed`,
    `${report.missingValuesFilled} blank${report.missingValuesFilled === 1 ? "" : "s"} filled`,
  ].join(" · ");

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[hsl(var(--success))]" />
              Cleaning report
            </CardTitle>
            <p className="text-[13px] text-muted-foreground">{headline}</p>
          </div>
          <Badge variant="accent">{report.imported} ready</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {highlights.map((item) => (
            <div key={item.label} className="rounded-md border border-border bg-background px-3 py-2">
              <dt className="text-[10.5px] uppercase tracking-wide text-muted-foreground">
                {item.label}
              </dt>
              <dd className={cn("tabular mt-0.5 text-lg font-semibold leading-tight", TONE_CLASS[item.tone])}>
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">Columns matched:</span>
            {report.matchedFields.length === 0 ? (
              <Badge variant="warning">No recognised columns</Badge>
            ) : (
              report.matchedFields.map((field) => (
                <Badge key={field} variant="muted" className="capitalize">
                  {field.replace(/([A-Z])/g, " $1").toLowerCase()}
                </Badge>
              ))
            )}
          </div>
          {report.unmatchedColumns.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">Ignored columns:</span>
              {report.unmatchedColumns.map((column) => (
                <Badge key={column} variant="outline">
                  {column}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>

        {report.issues.length > 0 ? (
          <div className="rounded-md border border-border">
            <button
              type="button"
              onClick={() => setShowIssues((open) => !open)}
              className="flex min-h-11 w-full select-none items-center justify-between gap-2 px-3 py-2 text-left text-[12px] font-medium transition-colors hover:bg-muted/50 active:bg-muted/70"
              aria-expanded={showIssues}
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-[hsl(var(--warning))]" />
                {report.issues.length === 1 ? "1 row needs attention" : `${report.issues.length} rows need attention`}
              </span>
              <ChevronDown
                className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", showIssues && "rotate-180")}
              />
            </button>
            {showIssues ? (
              <ul className="max-h-40 space-y-1 overflow-auto border-t border-border px-3 py-2 text-[11.5px] text-muted-foreground scrollbar-thin">
                {report.issues.map((issue) => (
                  <li key={`${issue.row}-${issue.message}`}>
                    <span className="tabular mr-1.5 font-medium text-foreground">Row {issue.row}:</span>
                    {issue.message}
                  </li>
                ))}
                {report.issues.length >= 25 ? (
                  <li className="italic">Showing the first 25 issues.</li>
                ) : null}
              </ul>
            ) : null}
          </div>
        ) : (
          <p className="rounded-md bg-[hsl(var(--success)/0.08)] px-3 py-2 text-[11.5px] text-[hsl(var(--success))]">
            No row-level problems found. Every row has a name, a date and a usable value.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
