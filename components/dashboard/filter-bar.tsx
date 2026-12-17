"use client";

import { CalendarRange, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLeads } from "@/components/providers/leads-provider";
import { PRESET_LABELS } from "@/lib/stats/aggregate";
import { cn } from "@/lib/utils";
import type { DateRangePreset } from "@/lib/types";

const PRESETS: DateRangePreset[] = ["7d", "30d", "90d", "180d", "all"];

export function FilterBar() {
  const { filters, setFilters, resetFilters, services, leads } = useLeads();
  const isFiltered = filters.service !== "all" || filters.preset !== "90d";

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <span className="sr-only">Date range</span>
        <div className="flex flex-wrap items-center gap-1 rounded-md bg-muted p-1">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setFilters({ preset })}
              aria-pressed={filters.preset === preset}
              className={cn(
                "inline-flex min-h-11 select-none items-center justify-center rounded-[6px] px-3 text-[12px] font-medium transition-[color,background-color,transform] active:scale-[0.97]",
                filters.preset === preset
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {PRESET_LABELS[preset].replace("Last ", "")}
            </button>
          ))}
        </div>
        <div className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
          <CalendarRange className="h-3.5 w-3.5" />
          <span>{PRESET_LABELS[filters.preset]}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="w-full sm:w-[190px]">
          <Select
            value={filters.service}
            onValueChange={(value) =>
              setFilters({ service: value === "all" ? "all" : (value as typeof filters.service) })
            }
          >
            <SelectTrigger aria-label="Filter by service line">
              <SelectValue placeholder="All services" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All services</SelectItem>
              {services.map((service) => (
                <SelectItem key={service} value={service}>
                  {service}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isFiltered ? (
          <Button variant="ghost" size="sm" onClick={resetFilters} className="shrink-0">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        ) : null}
        <span className="hidden shrink-0 text-[11px] text-muted-foreground md:block">
          {leads.length} leads total
        </span>
      </div>
    </div>
  );
}
