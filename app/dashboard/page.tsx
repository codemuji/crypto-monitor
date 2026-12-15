import { AlertBell } from "@/components/alert-bell";
import { AuthMenu } from "@/components/auth-menu";
import { ConnectionStatus } from "@/components/connection-status";
import { MarketsTable } from "@/components/markets-table";

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Markets</h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Top 100 coins by market cap
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AlertBell />
          <AuthMenu />
        </div>
      </header>
      <MarketsTable />
      <ConnectionStatus />
    </main>
  );
}
