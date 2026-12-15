"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAlerts } from "@/lib/alerts-store";
import { formatPrice } from "@/lib/format";
import type { AlertDirection } from "@/lib/types";

export function AlertButton({
  coinId,
  symbol,
  price,
}: {
  coinId: string;
  symbol: string;
  price: number;
}) {
  const { create } = useAlerts();
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<AlertDirection>("above");
  const [target, setTarget] = useState(() => String(Number((price * 1.05).toFixed(2))));

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const targetValue = Number(target);
  const alreadyPast =
    Number.isFinite(targetValue) &&
    targetValue > 0 &&
    (direction === "above" ? price >= targetValue : price <= targetValue);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!Number.isFinite(targetValue) || targetValue <= 0) return;
    setOpen(false);
    await create({ coinId, symbol, direction, targetPrice: targetValue });
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Set alert for ${symbol}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="rounded-md p-1.5 text-[var(--text-muted)] transition-[transform,color] duration-150 ease-[var(--ease-out)] hover:text-[var(--text)] active:scale-90"
      >
        <svg
          width="16"
          height="16"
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
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={submit}
            className="popover fixed inset-x-4 top-24 z-50 w-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xl shadow-black/40 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64"
          >
            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
              {symbol} alert
            </p>

            <div className="mt-2 flex rounded-md border border-[var(--border)] p-0.5">
              {(["above", "below"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setDirection(option)}
                  className={`flex-1 rounded px-2 py-1 text-xs capitalize transition-colors duration-150 ${
                    direction === option
                      ? "bg-[var(--surface-2)] text-[var(--text)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>

            <label
              htmlFor={`target-${coinId}`}
              className="mt-3 block text-xs text-[var(--text-muted)]"
            >
              Target price (USD)
            </label>
            <input
              id={`target-${coinId}`}
              type="number"
              min="0"
              step="any"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono text-sm tabular-nums outline-none focus:border-[var(--accent)]"
            />

            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Now {formatPrice(price)}
            </p>
            {alreadyPast && (
              <p className="mt-1 text-xs text-amber-400">
                Price is already past this target; it fires on the next crossing.
              </p>
            )}

            <button
              type="submit"
              className="mt-3 w-full rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
            >
              Create alert
            </button>
          </form>
        </>
      )}
    </div>
  );
}
