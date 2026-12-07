"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, HardDriveDownload } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { useLeads } from "@/components/providers/leads-provider";
import { Badge } from "@/components/ui/badge";
import { cn, formatNumber } from "@/lib/utils";

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { leads, mode, loading } = useLeads();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Brand />
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Main">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-start gap-3 rounded-md px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-primary-muted font-medium text-primary"
                  : "text-sidebar-foreground/80 hover:bg-muted hover:text-sidebar-foreground",
              )}
            >
              <item.icon
                className={cn(
                  "mt-0.5 h-[18px] w-[18px] shrink-0",
                  active ? "text-primary" : "text-sidebar-muted",
                )}
              />
              <span className="flex flex-col">
                <span className="leading-5">{item.label}</span>
                <span
                  className={cn(
                    "text-[11px] leading-4",
                    active ? "text-primary/70" : "text-sidebar-muted",
                  )}
                >
                  {item.description}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-sidebar-border p-4">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-wide text-sidebar-muted">
          <span>Workspace</span>
          <span className="tabular">{loading ? "—" : formatNumber(leads.length)} leads</span>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-sidebar-border bg-muted/40 px-3 py-2">
          {mode === "supabase" ? (
            <Database className="h-4 w-4 shrink-0 text-primary" />
          ) : (
            <HardDriveDownload className="h-4 w-4 shrink-0 text-primary" />
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium">
              {mode === "supabase" ? "Supabase workspace" : "Local demo workspace"}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">
              {mode === "supabase" ? "Postgres · RLS enforced" : "Stored in this browser only"}
            </div>
          </div>
          <Badge variant={mode === "supabase" ? "success" : "muted"}>
            {mode === "supabase" ? "Live" : "Demo"}
          </Badge>
        </div>
        <p className="text-[11px] leading-relaxed text-sidebar-muted">
          Lakeview Clinic · Internal ops
        </p>
      </div>
    </div>
  );
}
