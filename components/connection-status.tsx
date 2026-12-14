"use client";

import { useConnectionStatus } from "@/lib/tick-store";

export function ConnectionStatus() {
  const status = useConnectionStatus();
  const live = status === "live";

  return (
    <div className="mt-3 flex items-center gap-2 text-xs text-[var(--text-muted)]">
      <span
        aria-hidden="true"
        className={
          live
            ? "h-1.5 w-1.5 rounded-full bg-[var(--up)]"
            : "h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400"
        }
      />
      {live ? "Live" : status === "connecting" ? "Connecting…" : "Reconnecting…"}
    </div>
  );
}
