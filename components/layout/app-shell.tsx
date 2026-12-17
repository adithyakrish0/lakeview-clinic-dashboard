"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, Plus } from "lucide-react";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { SidebarContent } from "@/components/layout/sidebar-content";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { WorkspaceError } from "@/components/layout/workspace-error";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/leads": "Leads",
  "/import": "Import data",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const current = NAV_ITEMS.find((item) => pathname.startsWith(item.href));

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
          <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[272px] border-sidebar-border bg-sidebar p-0">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <SidebarContent onNavigate={() => setMobileOpen(false)} />
              </SheetContent>
            </Sheet>

            <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
              <ol className="flex items-center gap-2 text-sm">
                <li className="hidden text-muted-foreground sm:block">Lakeview Clinic</li>
                <li className="hidden text-muted-foreground sm:block">/</li>
                <li className="truncate font-medium">{TITLES[current?.href ?? ""] ?? "Overview"}</li>
              </ol>
            </nav>

            <div className="flex items-center gap-1.5">
              <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                <Link href="/import">
                  <Plus className="h-4 w-4" />
                  Import leads
                </Link>
              </Button>
              <ThemeToggle />
              <div
                className={cn(
                  "ml-1 flex h-8 w-8 select-none items-center justify-center rounded-full bg-primary-muted text-[12px] font-semibold text-primary",
                )}
                aria-hidden="true"
              >
                AO
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <WorkspaceError />
          {children}
        </main>
      </div>
    </div>
  );
}
