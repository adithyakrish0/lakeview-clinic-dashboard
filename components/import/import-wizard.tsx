"use client";

import * as React from "react";
import Link from "next/link";
import Papa from "papaparse";
import { ArrowRight, CheckCircle2, FileSpreadsheet, Loader2, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { CleaningReportCard } from "@/components/import/cleaning-report";
import { FileDropzone } from "@/components/import/file-dropzone";
import { PreviewTable, type PreviewData } from "@/components/import/preview-table";
import { useLeads } from "@/components/providers/leads-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PREVIEW_ROW_LIMIT, leadsToPreviewMatrix } from "@/lib/cleaning/export";
import { cleanTable, type CleaningResult } from "@/lib/cleaning/normalize";
import { ImportFileError, parseFile, type RawTable } from "@/lib/cleaning/parse";
import { MESSY_SAMPLE_ROWS } from "@/lib/data/demo-data";
import { formatNumber, formatPercent } from "@/lib/utils";
import type { Lead } from "@/lib/types";

type Stage = "idle" | "review" | "importing" | "done";

const CHUNK_SIZE = 200;

export function ImportWizard() {
  const { importLeads } = useLeads();
  const [stage, setStage] = React.useState<Stage>("idle");
  const [parsing, setParsing] = React.useState(false);
  const [raw, setRaw] = React.useState<RawTable | null>(null);
  const [cleaned, setCleaned] = React.useState<CleaningResult | null>(null);
  const [progress, setProgress] = React.useState(0);
  const [importedCount, setImportedCount] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [batchLabel, setBatchLabel] = React.useState<string>("");

  const reset = React.useCallback(() => {
    setStage("idle");
    setRaw(null);
    setCleaned(null);
    setError(null);
    setProgress(0);
    setImportedCount(0);
    setBatchLabel("");
  }, []);

  const processFile = React.useCallback(async (file: File) => {
    setParsing(true);
    setError(null);
    try {
      const table = await parseFile(file);
      const result = cleanTable(table);
      if (result.leads.length === 0) {
        throw new ImportFileError(
          "None of the rows could be imported. Check that your file has a name column and at least one contact detail.",
        );
      }
      setRaw(table);
      setCleaned(result);
      setBatchLabel(`${file.name}${table.sheetName ? ` · ${table.sheetName}` : ""}`);
      setStage("review");
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "That file couldn't be read. Try re-saving it as CSV or XLSX.";
      setError(message);
      toast.error("Import failed", { description: message });
    } finally {
      setParsing(false);
    }
  }, []);

  const loadSample = React.useCallback(() => {
    const [headerRow, ...dataRows] = MESSY_SAMPLE_ROWS;
    const csv = Papa.unparse({ fields: headerRow ?? [], data: dataRows });
    const file = new File([csv], "lakeview-sample-messy.csv", { type: "text/csv" });
    void processFile(file);
  }, [processFile]);

  const runImport = React.useCallback(async () => {
    if (!cleaned) return;
    setStage("importing");
    setProgress(0);

    const total = cleaned.leads.length;
    const chunks: Lead[][] = [];
    for (let index = 0; index < total; index += CHUNK_SIZE) {
      chunks.push(cleaned.leads.slice(index, index + CHUNK_SIZE));
    }

    try {
      let inserted = 0;
      for (const chunk of chunks) {
        await importLeads(chunk.map(({ id: _id, createdAt: _createdAt, ...lead }) => lead));
        inserted += chunk.length;
        setProgress(Math.round((inserted / total) * 100));
      }
      setImportedCount(inserted);
      setStage("done");
      toast.success("Import complete", {
        description: `${formatNumber(inserted)} leads added to the workspace.`,
      });
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "The import stopped before finishing.";
      setError(message);
      setStage("review");
      toast.error("Import stopped", { description: message });
    }
  }, [cleaned, importLeads]);

  if (stage === "done") {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <CardContent className="flex flex-col items-center px-6 py-12">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold tracking-tight">
            {formatNumber(importedCount)} leads imported
          </h2>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            Cleaning removed {cleaned?.report.duplicatesRemoved ?? 0} duplicate rows and fixed{" "}
            {cleaned?.report.datesFixed ?? 0} dates along the way.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button asChild>
              <Link href="/dashboard">
                View dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" onClick={reset}>
              <RotateCcw className="h-4 w-4" />
              Import another file
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (stage === "importing") {
    return (
      <Card className="mx-auto max-w-xl">
        <CardContent className="space-y-4 px-6 py-10">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <div>
              <p className="text-sm font-medium">Saving cleaned leads…</p>
              <p className="text-[12px] text-muted-foreground">
                {formatNumber(cleaned?.leads.length ?? 0)} rows in batches of {CHUNK_SIZE}
              </p>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="tabular text-right text-[11px] text-muted-foreground">{progress}%</p>
        </CardContent>
      </Card>
    );
  }

  if (stage === "review" && raw && cleaned) {
    const rawPreview: PreviewData = {
      headers: raw.headers,
      rows: raw.rows.slice(0, PREVIEW_ROW_LIMIT).map((row) => row.map((cell) => cell || "—")),
    };
    const cleanedPreview = leadsToPreviewMatrix(cleaned.leads.slice(0, PREVIEW_ROW_LIMIT));

    return (
      <div className="space-y-3">
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-muted text-primary">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">{batchLabel}</p>
              <p className="text-[11.5px] text-muted-foreground">
                {formatNumber(raw.rows.length)} rows read · {cleaned.report.imported} will be imported
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={reset}>
              <X className="h-3.5 w-3.5" />
              Discard
            </Button>
            <Button size="sm" onClick={() => void runImport()} disabled={cleaned.leads.length === 0}>
              Import {formatNumber(cleaned.leads.length)} leads
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </Card>

        {error ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-[12px] text-destructive">
            {error}
          </div>
        ) : null}

        <CleaningReportCard report={cleaned.report} />

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Preview</CardTitle>
            <p className="text-[12px] text-muted-foreground">
              First {PREVIEW_ROW_LIMIT} rows, before and after cleaning. Nothing is saved until you
              press import.
            </p>
          </CardHeader>
          <CardContent className="pt-0">
            <Tabs defaultValue="cleaned">
              <TabsList className="mb-2">
                <TabsTrigger value="cleaned">Cleaned</TabsTrigger>
                <TabsTrigger value="raw">Original</TabsTrigger>
              </TabsList>
              <TabsContent value="cleaned">
                <PreviewTable
                  data={cleanedPreview}
                  caption={`${cleaned.report.imported} rows cleaned · ${formatPercent(
                    cleaned.report.imported / Math.max(1, cleaned.report.totalRows),
                    0,
                  )} of the file kept`}
                />
              </TabsContent>
              <TabsContent value="raw">
                <PreviewTable data={rawPreview} caption="Exactly what we read from your file." />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <FileDropzone onFile={(file) => void processFile(file)} parsing={parsing} />

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-[12px] text-destructive">
          {error}
        </div>
      ) : null}

      {parsing ? (
        <Card className="space-y-3 p-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </Card>
      ) : (
        <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[12.5px] font-medium">No file handy?</p>
            <p className="text-[11.5px] text-muted-foreground">
              Load a deliberately messy sample — duplicates, mixed date formats and blank values —
              to see the cleaner work.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadSample} className="shrink-0">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Try a sample file
          </Button>
        </div>
      )}
    </div>
  );
}
