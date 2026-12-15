import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AiAnalysis } from "@/components/ai-analysis";
import { AlertButton } from "@/components/alert-button";
import { CandlesChart } from "@/components/candles-chart";
import { LivePrice } from "@/components/live-price";
import { WatchButton } from "@/components/watch-button";
import { formatCompact } from "@/lib/format";
import { getCoin } from "@/lib/market-catalog";

export default function CoinPage({ params }: PageProps<"/coin/[id]">) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <Link
        href="/dashboard"
        className="text-sm text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text)]"
      >
        ← Markets
      </Link>

      <Suspense fallback={<DetailSkeleton />}>
        <CoinDetail params={params} />
      </Suspense>
    </main>
  );
}

async function CoinDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const coin = await getCoin(id);
  if (!coin) notFound();

  return (
    <>
      <header className="mt-6 flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coin.imageUrl}
          alt=""
          width={40}
          height={40}
          className="h-10 w-10 rounded-full"
        />
        <div>
          <div className="flex items-center gap-1">
            <h1 className="text-2xl font-semibold tracking-tight">{coin.name}</h1>
            <WatchButton coinId={coin.id} symbol={coin.symbol} />
            <AlertButton coinId={coin.id} symbol={coin.symbol} price={coin.price} />
          </div>
          <p className="text-sm uppercase text-[var(--text-muted)]">{coin.symbol}</p>
        </div>
      </header>

      <LivePrice coin={coin} />

      <CandlesChart coinId={coin.id} symbol={coin.symbol} />

      <AiAnalysis coinId={coin.id} symbol={coin.symbol} />

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Market cap" value={`$${formatCompact(coin.marketCap)}`} />
        <Stat label="24h volume" value={`$${formatCompact(coin.volume24h)}`} />
        <Stat label="7d prices" value={`${coin.sparkline7d.length} points`} />
      </dl>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <dt className="text-xs text-[var(--text-muted)]">{label}</dt>
      <dd className="mt-1 font-mono text-sm tabular-nums">{value}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="mt-6 space-y-6" aria-busy="true">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 animate-pulse rounded-full bg-[var(--surface-2)]" />
        <div className="space-y-2">
          <div className="h-5 w-32 animate-pulse rounded bg-[var(--surface-2)]" />
          <div className="h-3 w-12 animate-pulse rounded bg-[var(--surface-2)]" />
        </div>
      </div>
      <div className="h-10 w-48 animate-pulse rounded bg-[var(--surface-2)]" />
      <div className="h-80 animate-pulse rounded-xl bg-[var(--surface-2)]" />
    </div>
  );
}
