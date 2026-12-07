import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-primary-foreground shadow-sm">
        <HeartPulse className="h-5 w-5" strokeWidth={2.2} />
      </div>
      <div className="leading-tight">
        <div className="text-[15px] font-semibold tracking-tight">Lakeview Clinic</div>
        <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-sidebar-muted">
          Operations
        </div>
      </div>
    </div>
  );
}
