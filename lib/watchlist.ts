import { createClient } from "@/lib/supabase/server";
import type { WatchlistItem } from "./types";

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

type Row = {
  id: string;
  coin_id: string;
  symbol: string;
  sort_order: number;
};

async function getSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims.sub ?? null };
}

export async function listWatchlist(): Promise<Result<WatchlistItem[]>> {
  const { supabase, userId } = await getSession();
  if (!userId) return { ok: false, status: 401, error: "Not signed in" };

  const { data, error } = await supabase
    .from("watchlist_items")
    .select("id, coin_id, symbol, sort_order")
    .order("sort_order")
    .order("created_at");

  if (error) return { ok: false, status: 500, error: error.message };

  const rows = (data ?? []) as Row[];
  return {
    ok: true,
    data: rows.map((row) => ({
      id: row.id,
      coinId: row.coin_id,
      symbol: row.symbol,
      sortOrder: row.sort_order,
    })),
  };
}

export async function addToWatchlist(
  coinId: string,
  symbol: string,
): Promise<Result<null>> {
  const { supabase, userId } = await getSession();
  if (!userId) return { ok: false, status: 401, error: "Not signed in" };

  const { error } = await supabase
    .from("watchlist_items")
    .upsert(
      { user_id: userId, coin_id: coinId, symbol },
      { onConflict: "user_id,coin_id", ignoreDuplicates: true },
    );

  if (error) return { ok: false, status: 500, error: error.message };
  return { ok: true, data: null };
}

export async function removeFromWatchlist(coinId: string): Promise<Result<null>> {
  const { supabase, userId } = await getSession();
  if (!userId) return { ok: false, status: 401, error: "Not signed in" };

  const { error } = await supabase
    .from("watchlist_items")
    .delete()
    .eq("coin_id", coinId);

  if (error) return { ok: false, status: 500, error: error.message };
  return { ok: true, data: null };
}
