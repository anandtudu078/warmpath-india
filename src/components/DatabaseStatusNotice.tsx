import type { ReactNode } from "react";

export function DatabaseStatusNotice({ children }: { children?: ReactNode }) {
  return (
    <p role="status" aria-live="polite" className="database-status-notice">
      {children ?? "Database-backed actions are paused while this connection is unavailable. Parsed profile and proof signals can remain available locally for this session."}
    </p>
  );
}