"use client";

import Link from "next/link";
import { FileSpreadsheet, Loader2, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorNotice } from "@/components/ui/error-notice";
import { useLeads } from "@/components/providers/leads-provider";

export function EmptyWorkspace() {
  const { loadDemoData, busy, actionError, dismissActionError } = useLeads();

  return (
    <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-muted text-primary">
        <FileSpreadsheet className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold tracking-tight">Your workspace is empty</h2>
      <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-muted-foreground">
        Load a realistic demo dataset to explore the dashboard instantly, or import your own
        spreadsheet — duplicates, messy dates and inconsistent categories get cleaned on the way in.
      </p>
      {actionError ? (
        <ErrorNotice
          className="mt-5 w-full max-w-md text-left"
          title="Couldn't load demo data."
          message={actionError}
          onRetry={() => void loadDemoData()}
          busy={busy}
          onDismiss={dismissActionError}
        />
      ) : null}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Button onClick={() => void loadDemoData()} disabled={busy} aria-busy={busy}>
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {busy ? "Working…" : "Load demo data"}
        </Button>
        <Button variant="outline" asChild>
          <Link href="/import">
            <Upload className="h-4 w-4" />
            Import a spreadsheet
          </Link>
        </Button>
      </div>
      <p className="mt-4 text-[11px] text-muted-foreground">
        900 sample enquiries · 13 months of history · no sign-up needed
      </p>
    </Card>
  );
}
