"use client";

import { ErrorNotice } from "@/components/ui/error-notice";
import { useLeads } from "@/components/providers/leads-provider";

/** Persistent workspace errors (load failed, action failed) with a "Try again" action. */
export function WorkspaceError() {
  const { loadError, actionError, loading, busy, refresh, loadDemoData, dismissActionError } =
    useLeads();

  return (
    <>
      {loadError ? (
        <ErrorNotice
          className="mb-4"
          title="Your workspace could not be loaded."
          message={loadError}
          onRetry={() => void refresh()}
          busy={loading}
        />
      ) : null}
      {actionError ? (
        <ErrorNotice
          className="mb-4"
          title="That action did not finish."
          message={actionError}
          onRetry={() => void loadDemoData()}
          busy={busy}
          onDismiss={dismissActionError}
        />
      ) : null}
    </>
  );
}
