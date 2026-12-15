"use client";

import { useEffect, useState } from "react";
import { useAlerts } from "@/lib/alerts-store";
import { formatPrice } from "@/lib/format";

export function AlertBell() {
  const { alerts, setActive, remove } = useAlerts();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const activeCount = alerts?.filter((alert) => alert.active).length ?? 0;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Alerts"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-md p-1.5 text-[var(--text-muted)] transition-[transform,color] duration-150 ease-[var(--ease-out)] hover:text-[var(--text)] active:scale-90"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {activeCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-semibold text-white">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="popover fixed inset-x-4 top-20 z-50 w-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xl shadow-black/40 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Alerts
            </p>

            {alerts === null ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">Loading…</p>
            ) : alerts.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                No alerts yet. Open a coin and use its bell to create one.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col">
                {alerts.map((alert) => (
                  <li
                    key={alert.id}
                    className="flex items-center justify-between gap-2 border-b border-[var(--border)] py-2 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm ${
                          alert.active ? "" : "text-[var(--text-muted)] line-through"
                        }`}
                      >
                        {alert.symbol} {alert.direction} {formatPrice(alert.targetPrice)}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {alert.active
                          ? "Watching"
                          : alert.triggeredAt
                            ? "Triggered"
                            : "Paused"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void setActive(alert.id, !alert.active)}
                        className="rounded px-2 py-1 text-xs text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text)]"
                      >
                        {alert.active ? "Pause" : "Re-arm"}
                      </button>
                      <button
                        type="button"
                        aria-label="Delete alert"
                        onClick={() => void remove(alert.id)}
                        className="rounded p-1 text-[var(--text-muted)] transition-[transform,color] duration-150 hover:text-[var(--down)] active:scale-90"
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
