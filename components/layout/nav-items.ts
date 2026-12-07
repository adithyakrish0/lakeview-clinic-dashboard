import { LayoutDashboard, Table2, Upload } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    description: "Pipeline health at a glance",
    icon: LayoutDashboard,
  },
  {
    href: "/leads",
    label: "Leads",
    description: "Search, sort and update enquiries",
    icon: Table2,
  },
  {
    href: "/import",
    label: "Import",
    description: "Upload and clean a spreadsheet",
    icon: Upload,
  },
];
