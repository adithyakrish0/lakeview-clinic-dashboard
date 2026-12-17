"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Flag,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { StatusSelect } from "@/components/leads/status-select";
import { useLeads } from "@/components/providers/leads-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { csvFilename, leadsToCsv } from "@/lib/cleaning/export";
import { LEAD_STATUSES, type Lead, type LeadStatus } from "@/lib/types";
import { statusLabel } from "@/components/leads/status-badge";
import {
  cn,
  downloadFile,
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  initials,
} from "@/lib/utils";

type SortKey = "inquiryDate" | "name" | "estimatedValue" | "status";
type SortDirection = "asc" | "desc";

const STATUS_ORDER: Record<LeadStatus, number> = {
  new: 0,
  contacted: 1,
  booked: 2,
  attended: 3,
  converted: 4,
  lost: 5,
};

const PAGE_SIZES = [10, 25, 50] as const;

function sortLeads(leads: Lead[], key: SortKey, direction: SortDirection): Lead[] {
  const factor = direction === "asc" ? 1 : -1;
  return [...leads].sort((a, b) => {
    switch (key) {
      case "name":
        return a.name.localeCompare(b.name) * factor;
      case "estimatedValue":
        return (a.estimatedValue - b.estimatedValue) * factor;
      case "status":
        return (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]) * factor;
      case "inquiryDate":
      default:
        return a.inquiryDate.localeCompare(b.inquiryDate) * factor;
    }
  });
}

function SortButton({
  label,
  active,
  direction,
  onClick,
  className,
}: {
  label: string;
  active: boolean;
  direction: SortDirection;
  onClick: () => void;
  className?: string;
}) {
  const Icon = !active ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 select-none items-center gap-1 px-1 uppercase tracking-wide transition-colors hover:text-foreground active:scale-[0.97]",
        active && "text-foreground",
        className,
      )}
    >
      {label}
      <Icon className={cn("h-3 w-3", active ? "opacity-100" : "opacity-40")} />
    </button>
  );
}

export function LeadsTable() {
  const { leads } = useLeads();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<LeadStatus | "all">("all");
  const [sortKey, setSortKey] = React.useState<SortKey>("inquiryDate");
  const [sortDirection, setSortDirection] = React.useState<SortDirection>("desc");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState<number>(25);

  React.useEffect(() => {
    setPage(1);
  }, [search, statusFilter, pageSize]);

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (statusFilter !== "all" && lead.status !== statusFilter) return false;
      if (!query) return true;
      return [
        lead.name,
        lead.email ?? "",
        lead.phone ?? "",
        lead.source,
        lead.service,
        lead.assignedTo ?? "",
        lead.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [leads, search, statusFilter]);

  const sorted = React.useMemo(
    () => sortLeads(filtered, sortKey, sortDirection),
    [filtered, sortKey, sortDirection],
  );

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = sorted.slice(start, start + pageSize);
  const hasFilters = search.trim() !== "" || statusFilter !== "all";

  const toggleSort = React.useCallback((key: SortKey) => {
    setSortKey((current) => {
      if (current === key) {
        setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
        return current;
      }
      setSortDirection(key === "name" ? "asc" : "desc");
      return key;
    });
  }, []);

  const exportCsv = React.useCallback(() => {
    if (sorted.length === 0) {
      toast.error("Nothing to export", { description: "Adjust your filters and try again." });
      return;
    }
    downloadFile(csvFilename(), leadsToCsv(sorted), "text/csv;charset=utf-8;");
    toast.success("CSV downloaded", {
      description: `${formatNumber(sorted.length)} cleaned rows exported.`,
    });
  }, [sorted]);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
  };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
      <div className="flex flex-col gap-2 border-b border-border p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, source…"
              className="h-11 pl-8 pr-11 text-[13px]"
              aria-label="Search leads"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 select-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground active:scale-95"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="w-full sm:w-[150px]">
            <Select
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(value === "all" ? "all" : (value as LeadStatus))
              }
            >
              <SelectTrigger className="text-[13px]" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {LEAD_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {statusLabel(status)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {hasFilters ? (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="px-2">
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 lg:justify-end">
          <span className="tabular text-[11.5px] text-muted-foreground">
            {hasFilters
              ? `${formatNumber(sorted.length)} of ${formatNumber(leads.length)} leads`
              : `${formatNumber(leads.length)} leads`}
          </span>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">
              <SortButton
                label="Patient"
                active={sortKey === "name"}
                direction={sortDirection}
                onClick={() => toggleSort("name")}
              />
            </TableHead>
            <TableHead className="hidden w-[110px] md:table-cell">Service</TableHead>
            <TableHead className="hidden w-[130px] lg:table-cell">Source</TableHead>
            <TableHead className="w-[130px]">
              <SortButton
                label="Status"
                active={sortKey === "status"}
                direction={sortDirection}
                onClick={() => toggleSort("status")}
              />
            </TableHead>
            <TableHead className="w-[110px] text-right">
              <SortButton
                label="Value"
                active={sortKey === "estimatedValue"}
                direction={sortDirection}
                onClick={() => toggleSort("estimatedValue")}
                className="justify-end"
              />
            </TableHead>
            <TableHead className="hidden w-[130px] sm:table-cell">
              <SortButton
                label="Enquiry"
                active={sortKey === "inquiryDate"}
                direction={sortDirection}
                onClick={() => toggleSort("inquiryDate")}
              />
            </TableHead>
            <TableHead className="hidden w-[150px] xl:table-cell">Owner</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={7} className="py-16 text-center">
                <p className="text-sm font-medium">No leads match those filters</p>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  Try a different search term, or clear the filters to see everything.
                </p>
                <Button variant="outline" size="sm" className="mt-3" onClick={clearFilters}>
                  Clear filters
                </Button>
              </TableCell>
            </TableRow>
          ) : (
            rows.map((lead) => (
              <TableRow key={lead.id}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground">
                      {initials(lead.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-medium">{lead.name}</span>
                        {lead.flags.length > 0 ? (
                          <span
                            title={lead.flags.join(", ")}
                            className="inline-flex items-center text-[hsl(var(--warning))]"
                          >
                            <Flag className="h-3 w-3" />
                          </span>
                        ) : null}
                      </div>
                      <div className="truncate text-[11.5px] text-muted-foreground">
                        {lead.email ?? lead.phone ?? "No contact details"}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <span className="text-[12.5px] text-muted-foreground">{lead.service}</span>
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <span className="text-[12.5px] text-muted-foreground">{lead.source}</span>
                </TableCell>
                <TableCell>
                  <StatusSelect id={lead.id} status={lead.status} />
                </TableCell>
                <TableCell className="tabular text-right text-[13px]">
                  {formatCurrency(lead.estimatedValue)}
                </TableCell>
                <TableCell className="tabular hidden text-[12.5px] text-muted-foreground sm:table-cell">
                  {formatDisplayDate(lead.inquiryDate)}
                </TableCell>
                <TableCell className="hidden xl:table-cell">
                  <span className="text-[12.5px] text-muted-foreground">
                    {lead.assignedTo ?? "Unassigned"}
                  </span>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <div className="flex flex-col gap-2 border-t border-border px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
          <span className="tabular">
            {sorted.length === 0
              ? "0 results"
              : `${formatNumber(start + 1)}–${formatNumber(
                  Math.min(start + pageSize, sorted.length),
                )} of ${formatNumber(sorted.length)}`}
          </span>
          <span className="text-border">|</span>
          <span>Rows per page</span>
          <Select value={String(pageSize)} onValueChange={(value) => setPageSize(Number(value))}>
            <SelectTrigger className="w-[76px] text-[12px]" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={safePage <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="tabular px-1 text-[11.5px] text-muted-foreground">
            Page {safePage} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={safePage >= totalPages}
            aria-label="Next page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
