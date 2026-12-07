import { BarChart3 } from "lucide-react";

export function EmptyChartState({ label, height = 200 }: { label: string; height?: number }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border/80 text-center"
      style={{ height }}
    >
      <BarChart3 className="h-5 w-5 text-muted-foreground/60" />
      <p className="text-[12px] text-muted-foreground">{label}</p>
    </div>
  );
}
