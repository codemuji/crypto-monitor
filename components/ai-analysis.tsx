"use client";

import { useState } from "react";
import { useAlerts } from "@/lib/alerts-store";
import { formatPrice } from "@/lib/format";
import type { MarketAnalysis } from "@/lib/types";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; analysis: MarketAnalysis };

export function AiAnalysis({ coinId, symbol }: { coinId: string; symbol: string }) {
  const { create } = useAlerts();
  const [state, setState] = useState<State>({ status: "idle" });
  const [created, setCreated] = useState<Set<string>>(new Set());

  async function run() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coinId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? `Request failed (${res.status})`);
      }
      setState({ status: "ready", analysis: data as MarketAnalysis });
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof Error ? err.message : "Analysis failed",
      });
    }
  }

  async function createSuggestedAlert(key: string, direction: "above" | "below", price: number) {
    await create({ coinId, symbol, direction, targetPrice: price });
    setCreated((prev) => new Set(prev).add(key));
  }

  return (
    <section className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium">AI analysis</h2>
          {state.status === "ready" && (
            <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
              {state.analysis.model}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void run()}
          disabled={state.status === "loading"}
          className="h-8 rounded-md bg-[var(--accent)] px-3 text-xs font-medium text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-60"
        >
          {state.status === "loading" ? "Analyzing…" : state.status === "ready" ? "Re-analyze" : "Analyze"}
        </button>
      </div>

      {state.status === "idle" && (
        <p className="mt-3 text-sm text-[var(--text-muted)]">
          Ask the model to read this coin&apos;s snapshot and suggest alert levels.
        </p>
      )}

      {state.status === "loading" && (
        <div className="mt-4 space-y-2" aria-busy="true">
          <div className="h-3 w-full animate-pulse rounded bg-[var(--surface-2)]" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-[var(--surface-2)]" />
          <div className="h-3 w-3/5 animate-pulse rounded bg-[var(--surface-2)]" />
        </div>
      )}

      {state.status === "error" && (
        <p className="mt-3 text-sm text-[var(--text-muted)]">
          Could not analyze. {state.message}
        </p>
      )}

      {state.status === "ready" && (
        <div className="mt-3 space-y-4">
          <p className="text-sm leading-relaxed">{state.analysis.summary}</p>

          {state.analysis.signals.length > 0 && (
            <ul className="space-y-1.5">
              {state.analysis.signals.map((signal) => (
                <li key={signal.label} className="text-sm">
                  <span className="font-medium">{signal.label}: </span>
                  <span className="text-[var(--text-muted)]">{signal.detail}</span>
                </li>
              ))}
            </ul>
          )}

          {state.analysis.risks.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Risks</p>
              <ul className="mt-1 list-inside list-disc text-sm text-[var(--text-muted)]">
                {state.analysis.risks.map((risk) => (
                  <li key={risk}>{risk}</li>
                ))}
              </ul>
            </div>
          )}

          {state.analysis.suggestedAlerts.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Suggested alerts
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {state.analysis.suggestedAlerts.map((alert) => {
                  const key = `${alert.direction}-${alert.price}`;
                  const done = created.has(key);
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        disabled={done}
                        title={alert.reason}
                        onClick={() => void createSuggestedAlert(key, alert.direction, alert.price)}
                        className="rounded-full border border-[var(--border)] px-3 py-1 text-xs transition-[transform,color,border-color] duration-150 ease-[var(--ease-out)] hover:border-[var(--accent)] active:scale-[0.97] disabled:opacity-60"
                      >
                        {done ? "✓ " : "+ "}
                        {symbol} {alert.direction} {formatPrice(alert.price)}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <p className="text-xs text-[var(--text-muted)]">
            AI-generated analysis, not financial advice. It can be wrong.
          </p>
        </div>
      )}
    </section>
  );
}
