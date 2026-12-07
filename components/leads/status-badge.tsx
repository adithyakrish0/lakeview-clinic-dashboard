import { Badge } from "@/components/ui/badge";
import type { LeadStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STYLES: Record<LeadStatus, { label: string; className: string; dot: string }> = {
  new: {
    label: "New",
    className: "bg-[hsl(var(--chart-2)/0.12)] text-[hsl(var(--chart-2))]",
    dot: "bg-[hsl(var(--chart-2))]",
  },
  contacted: {
    label: "Contacted",
    className: "bg-[hsl(var(--chart-3)/0.14)] text-[hsl(var(--chart-3))]",
    dot: "bg-[hsl(var(--chart-3))]",
  },
  booked: {
    label: "Booked",
    className: "bg-[hsl(var(--chart-4)/0.14)] text-[hsl(var(--chart-4))]",
    dot: "bg-[hsl(var(--chart-4))]",
  },
  attended: {
    label: "Attended",
    className: "bg-primary-muted text-primary",
    dot: "bg-primary",
  },
  converted: {
    label: "Converted",
    className: "bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]",
    dot: "bg-[hsl(var(--success))]",
  },
  lost: {
    label: "Lost",
    className: "bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
  },
};

export function statusLabel(status: LeadStatus): string {
  return STYLES[status].label;
}

export function StatusBadge({ status, className }: { status: LeadStatus; className?: string }) {
  const style = STYLES[status];
  return (
    <Badge className={cn("border-transparent font-medium", style.className, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
      {style.label}
    </Badge>
  );
}
