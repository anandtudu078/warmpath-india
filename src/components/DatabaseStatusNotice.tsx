import type { ReactNode } from "react";

export function DatabaseStatusNotice({ children }: { children?: ReactNode }) {
  return (
    <p role="status" aria-live="polite" className="database-status-notice">
      {children ?? "The database is temporarily unavailable. Local curated profiles remain browseable; saved changes and outreach actions will resume when the connection returns."}
    </p>
  );
}