import { AppShell } from "@/components/layout/app-shell";
import { LeadsProvider } from "@/components/providers/leads-provider";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <LeadsProvider>
      <AppShell>{children}</AppShell>
    </LeadsProvider>
  );
}
