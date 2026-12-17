"use client";

import * as React from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { useLeads } from "@/components/providers/leads-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { statusLabel } from "@/components/leads/status-badge";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const DOT: Record<LeadStatus, string> = {
  new: "bg-[hsl(var(--chart-2))]",
  contacted: "bg-[hsl(var(--chart-3))]",
  booked: "bg-[hsl(var(--chart-4))]",
  attended: "bg-primary",
  converted: "bg-[hsl(var(--success))]",
  lost: "bg-muted-foreground",
};

export function StatusSelect({ id, status }: { id: string; status: LeadStatus }) {
  const { updateStatus } = useLeads();
  const [pending, setPending] = React.useState(false);

  const handleSelect = React.useCallback(
    async (next: LeadStatus) => {
      if (next === status || pending) return;
      setPending(true);
      try {
        await updateStatus(id, next);
      } finally {
        setPending(false);
      }
    },
    [id, pending, status, updateStatus],
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex min-h-11 select-none items-center gap-1.5 rounded-full border border-border/80 bg-card px-3 py-1 text-[11px] font-medium transition-[color,background-color,transform] hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:opacity-60"
        aria-label={pending ? `Working… changing status for lead ${id}` : `Change status for lead ${id}`}
        aria-busy={pending}
        disabled={pending}
      >
        {pending ? (
          <Loader2 className="h-2.5 w-2.5 animate-spin text-muted-foreground" />
        ) : (
          <span className={cn("h-1.5 w-1.5 rounded-full", DOT[status])} />
        )}
        {statusLabel(status)}
        <ChevronDown className="h-3 w-3 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        {LEAD_STATUSES.map((option) => (
          <DropdownMenuItem key={option} onSelect={() => void handleSelect(option)}>
            <span className={cn("h-1.5 w-1.5 rounded-full", DOT[option])} />
            <span className="flex-1">{statusLabel(option)}</span>
            {option === status ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
