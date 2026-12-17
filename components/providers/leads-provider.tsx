"use client";

import * as React from "react";
import { toast } from "sonner";
import { repository, isSupabaseConfigured } from "@/lib/data";
import { generateDemoLeads } from "@/lib/data/demo-data";
import { computeMetrics, serviceOptions, type DashboardMetrics } from "@/lib/stats/aggregate";
import type { DashboardFilters, Lead, LeadStatus, ServiceLine } from "@/lib/types";

interface LeadsContextValue {
  leads: Lead[];
  metrics: DashboardMetrics;
  filters: DashboardFilters;
  services: ServiceLine[];
  loading: boolean;
  busy: boolean;
  loadError: string | null;
  actionError: string | null;
  dismissActionError: () => void;
  mode: "demo" | "supabase";
  setFilters: (next: Partial<DashboardFilters>) => void;
  resetFilters: () => void;
  refresh: () => Promise<void>;
  importLeads: (incoming: Omit<Lead, "id" | "createdAt">[]) => Promise<number>;
  updateStatus: (id: string, status: LeadStatus) => Promise<void>;
  loadDemoData: () => Promise<void>;
  clearWorkspace: () => Promise<void>;
}

const DEFAULT_FILTERS: DashboardFilters = { preset: "90d", service: "all" };

const LeadsContext = React.createContext<LeadsContextValue | null>(null);

export function LeadsProvider({ children }: { children: React.ReactNode }) {
  const [leads, setLeads] = React.useState<Lead[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [filters, setFiltersState] = React.useState<DashboardFilters>(DEFAULT_FILTERS);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const next = await repository.list();
      setLeads(next);
      setLoadError(null);
    } catch (error) {
      // Keep the current data and show a persistent error with a retry.
      setLoadError(error instanceof Error ? error.message : "Couldn't load the workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const setFilters = React.useCallback((next: Partial<DashboardFilters>) => {
    setFiltersState((current) => ({ ...current, ...next }));
  }, []);

  const resetFilters = React.useCallback(() => setFiltersState(DEFAULT_FILTERS), []);

  const dismissActionError = React.useCallback(() => setActionError(null), []);

  const importLeads = React.useCallback(
    async (incoming: Omit<Lead, "id" | "createdAt">[]) => {
      setBusy(true);
      try {
        const created = await repository.insertMany(incoming);
        setLeads((current) => [...created, ...current]);
        return created.length;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const updateStatus = React.useCallback(async (id: string, status: LeadStatus) => {
    const previous = leads;
    setLeads((current) => current.map((lead) => (lead.id === id ? { ...lead, status } : lead)));
    try {
      await repository.updateStatus(id, status);
      setActionError(null);
    } catch (error) {
      setLeads(previous);
      const message = error instanceof Error ? error.message : "The status change didn't stick.";
      setActionError(`Couldn't update status. ${message}`);
      toast.error("Couldn't update status", { description: message });
    }
  }, [leads]);

  const loadDemoData = React.useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const demo = generateDemoLeads();
      const seeded = await repository.seed(demo);
      setLeads(seeded);
      setLoadError(null);
      toast.success("Demo data loaded", {
        description: `${seeded.length} patient enquiries across 13 months of history.`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Demo seeding failed.";
      setActionError(`Couldn't load demo data. ${message}`);
    } finally {
      setBusy(false);
      setLoading(false);
    }
  }, [busy]);

  const clearWorkspace = React.useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await repository.clear();
      setLeads([]);
      toast.success("Workspace cleared", { description: "All leads have been removed." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The workspace couldn't be cleared.";
      setActionError(`Couldn't clear workspace. ${message}`);
    } finally {
      setBusy(false);
    }
  }, [busy]);

  const metrics = React.useMemo(() => computeMetrics(leads, filters), [leads, filters]);
  const services = React.useMemo(() => serviceOptions(leads), [leads]);

  const value = React.useMemo<LeadsContextValue>(
    () => ({
      leads,
      metrics,
      filters,
      services,
      loading,
      busy,
      loadError,
      actionError,
      dismissActionError,
      mode: isSupabaseConfigured ? "supabase" : "demo",
      setFilters,
      resetFilters,
      refresh,
      importLeads,
      updateStatus,
      loadDemoData,
      clearWorkspace,
    }),
    [
      leads,
      metrics,
      filters,
      services,
      loading,
      busy,
      loadError,
      actionError,
      dismissActionError,
      setFilters,
      resetFilters,
      refresh,
      importLeads,
      updateStatus,
      loadDemoData,
      clearWorkspace,
    ],
  );

  return <LeadsContext.Provider value={value}>{children}</LeadsContext.Provider>;
}

export function useLeads(): LeadsContextValue {
  const context = React.useContext(LeadsContext);
  if (!context) {
    throw new Error("useLeads must be used inside <LeadsProvider>.");
  }
  return context;
}
