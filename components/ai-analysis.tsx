"use client";

import { useState } from "react";
import { useAlerts } from "@/lib/alerts-store";
import { formatPrice } from "@/lib/format";
import type { MarketAnalysis, PartialAnalysis } from "@/lib/types";

type State =
  | { status: "idle" }
  | { status: "streaming"; analysis: PartialAnalysis }
  | { status: "ready"; analysis: MarketAnalysis }
  | { status: "error"; message: string };

type StreamEvent =
  | { type: "partial"; analysis: PartialAnalysis }
  | { type: "final"; analysis: MarketAnalysis }
  | { type: "error"; message: string };

export function AiAnalysis({ coinId, symbol }: { coinId: string; symbol: string }) {
  const { create } = useAlerts();
  const [state, setState] = useState<State>({ status: "idle" });
  const [created, setCreated] = useState<Set<string>>(new Set());

  async function run() {
    setState({ status: "streaming", analysis: {} });

    try {
      const res = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coinId }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newline = buffer.indexOf("\n");
        while (newline >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          newline = buffer.indexOf("\n");
          if (!line) continue;

          const event = JSON.parse(line) as StreamEvent;
          if (event.type === "partial") {
            setState({ status: "streaming", analysis: event.analysis });
          } else if (event.type === "final") {
            setState({ status: "ready", analysis: event.analysis });
            finished = true;
          } else if (event.type === "error") {
            throw new Error(event.message);
          }
        }
      }

      if (!finished) throw new Error("Stream ended unexpectedly");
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

  const streaming = state.status === "streaming";
  const analysis =
    state.status === "streaming" || state.status === "ready"
      ? state.analysis
      : null;
  const complete = state.status === "ready" ? state.analysis : null;

  return (
    <section className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium">AI analysis</h2>
          {complete && (
            <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
              {complete.model}
            </span>
          )}
          {streaming && (
            <span className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent)]" />
              streaming
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void run()}
          disabled={streaming}
          className="h-8 rounded-md bg-[var(--accent)] px-3 text-xs font-medium text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-60"
        >
          {streaming ? "Analyzing…" : complete ? "Re-analyze" : "Analyze"}
        </button>
      </div>

      {state.status === "idle" && (
        <p className="mt-3 text-sm text-[var(--text-muted)]">
          Ask the model to read this coin&apos;s snapshot and suggest alert levels.
        </p>
      )}

      {streaming && !analysis?.summary && (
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

      {analysis && (
        <div className="mt-3 space-y-4">
          {analysis.summary && (
            <p className="text-sm leading-relaxed">{analysis.summary}</p>
          )}

          {analysis.signals && analysis.signals.length > 0 && (
            <ul className="space-y-1.5">
              {analysis.signals.map((signal, i) => (
                <li key={i} className="text-sm">
                  <span className="font-medium">{signal.label}: </span>
                  <span className="text-[var(--text-muted)]">{signal.detail}</span>
                </li>
              ))}
            </ul>
          )}

          {analysis.risks && analysis.risks.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Risks</p>
              <ul className="mt-1 list-inside list-disc text-sm text-[var(--text-muted)]">
                {analysis.risks.map((risk, i) => (
                  <li key={i}>{risk}</li>
                ))}
              </ul>
            </div>
          )}

          {complete && complete.suggestedAlerts.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Suggested alerts
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {complete.suggestedAlerts.map((alert) => {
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

          {complete && (
            <p className="text-xs text-[var(--text-muted)]">
              AI-generated analysis, not financial advice. It can be wrong.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
