"use client";

import {
  AreaSeries,
  ColorType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { useTick } from "@/lib/tick-store";
import type { Candle } from "@/lib/types";

const TABS = [
  { id: "1H", days: 1, windowMs: 60 * 60 * 1000 },
  { id: "24H", days: 1, windowMs: 24 * 60 * 60 * 1000 },
  { id: "7D", days: 7, windowMs: 7 * 24 * 60 * 60 * 1000 },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function CandlesChart({
  coinId,
  symbol,
}: {
  coinId: string;
  symbol: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const lastTimeRef = useRef<UTCTimestamp | null>(null);

  const [tab, setTab] = useState<TabId>("24H");
  const [failed, setFailed] = useState(false);

  const activeTab = TABS.find((t) => t.id === tab) ?? TABS[1];
  const tick = useTick(symbol);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: 320,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#a1a1aa",
        attributionLogo: false,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: "rgba(39, 39, 42, 0.6)" },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true },
      crosshair: {
        horzLine: { labelBackgroundColor: "#3b82f6" },
        vertLine: { labelBackgroundColor: "#3b82f6" },
      },
    });

    const series = chart.addSeries(AreaSeries, {
      lineColor: "#3b82f6",
      topColor: "rgba(59, 130, 246, 0.35)",
      bottomColor: "rgba(59, 130, 246, 0)",
      lineWidth: 2,
      priceLineVisible: false,
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const observer = new ResizeObserver(() => {
      chart.applyOptions({ width: el.clientWidth });
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      lastTimeRef.current = null;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const res = await fetch(`/api/candles?id=${coinId}&days=${activeTab.days}`);
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const candles = (await res.json()) as Candle[];
        if (ignore) return;

        const cutoff = Date.now() - activeTab.windowMs;
        const points = candles
          .filter((c) => c.t >= cutoff)
          .map((c) => ({ time: Math.floor(c.t / 1000) as UTCTimestamp, value: c.p }));

        seriesRef.current?.setData(points);
        chartRef.current?.timeScale().fitContent();
        lastTimeRef.current = points.length
          ? points[points.length - 1].time
          : null;
        setFailed(false);
      } catch {
        if (!ignore) setFailed(true);
      }
    }

    void load();
    // Keep the history fresh while the page is open; live ticks fill the gap.
    const timer = setInterval(() => void load(), 60_000);

    return () => {
      ignore = true;
      clearInterval(timer);
    };
  }, [coinId, activeTab]);

  // Fold each live tick into the last chart point so the line moves in real time,
  // without waiting for the next history refresh.
  useEffect(() => {
    const series = seriesRef.current;
    const lastTime = lastTimeRef.current;
    if (!tick || !series || lastTime === null) return;
    series.update({ time: lastTime, value: tick.price });
  }, [tick]);

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center gap-1" role="tablist" aria-label="Time range">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === tab}
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
              t.id === tab
                ? "bg-[var(--surface-2)] text-[var(--text)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {t.id}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">
        <div ref={containerRef} className="w-full" />
      </div>

      {failed && (
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Could not load chart data.
        </p>
      )}
    </section>
  );
}
