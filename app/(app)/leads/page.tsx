"use client";

import Link from "next/link";
import { Upload } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyWorkspace } from "@/components/dashboard/empty-workspace";
import { LeadsTable } from "@/components/leads/leads-table";
import { useLeads } from "@/components/providers/leads-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function LeadsPage() {
  const { leads, loading } = useLeads();

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Leads"
        description="Every cleaned enquiry in one table. Sort, search, update a status inline, or export the current view."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/import">
              <Upload className="h-4 w-4" />
              Import spreadsheet
            </Link>
          </Button>
        }
      />

      {loading ? (
        <Card className="space-y-3 p-4">
          <Skeleton className="h-8 w-full" />
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-11 w-full" />
          ))}
        </Card>
      ) : leads.length === 0 ? (
        <EmptyWorkspace />
      ) : (
        <LeadsTable />
      )}
    </div>
  );
}
