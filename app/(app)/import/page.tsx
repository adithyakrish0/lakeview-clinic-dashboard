"use client";

import { ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ImportWizard } from "@/components/import/import-wizard";

const STEPS = [
  {
    icon: Wand2,
    title: "Cleaned automatically",
    copy: "Whitespace trimmed, dates normalised to ISO, categories snapped to your service lines, duplicates removed.",
  },
  {
    icon: Sparkles,
    title: "Preview before saving",
    copy: "See the first 10 rows exactly as they'll be imported, plus a report of every fix we made.",
  },
  {
    icon: ShieldCheck,
    title: "Nothing hidden",
    copy: "Rows that can't be saved are listed with the reason. Flagged values stay visible in the table.",
  },
];

export default function ImportPage() {
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Import data"
        description="Upload the clinic's enquiry export. Everything is parsed in your browser, cleaned, previewed, then saved."
      />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <ImportWizard />
        </div>

        <aside className="space-y-3">
          {STEPS.map((step) => (
            <div key={step.title} className="rounded-lg border border-border bg-card p-4 shadow-card">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary-muted text-primary">
                  <step.icon className="h-3.5 w-3.5" />
                </span>
                <p className="text-[12.5px] font-medium">{step.title}</p>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">{step.copy}</p>
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}
