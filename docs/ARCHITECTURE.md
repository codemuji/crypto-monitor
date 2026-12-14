# Architecture

Crypto price monitor: Next.js (App Router) + Tailwind, deployed on Vercel, accounts via Supabase, live prices over the exchange WebSocket, metadata from CoinGecko.

## System shape

```
Browser (Next.js app)
 ├─ WS ────────► Exchange feed (Binance first; Coinbase/Kraken behind the same seam)
 ├─ REST ──────► /api/markets    → MarketCatalog   → CoinGecko (cached 60s)
 ├─ REST ──────► /api/watchlist  → WatchlistStore  → Supabase Postgres
 ├─ REST ──────► /api/candles    → MarketCatalog   → CoinGecko market_chart (cached 5min)
 └─ Auth ──────► Supabase Auth
```

Deploy: Vercel (app + API routes) and Supabase (Postgres + Auth), both free tier.

## Vocabulary

- **Module** — anything with an interface and an implementation.
- **Interface** — the surface a module exposes; what callers may know.
- **Depth** — a lot of hidden implementation behind a small interface.
- **Seam** — the place where an interface lives, so either side can change without the other knowing.
- **Adapter** — a concrete implementation plugged into a seam.
- **Locality** — understanding or changing one thing requires reading one place.
- **Leverage** — one change to a module pays off in many call sites.

Rule of thumb: a module earns its existence by concentrating complexity. If it only forwards calls, delete it.

## Modules

### MarketCatalog (server-only)

```ts
type Coin = {
  id: string;        // coingecko id, "bitcoin"
  symbol: string;    // "btc"
  name: string;      // "Bitcoin"
  price: number;
  change24h: number; // percent
  marketCap: number;
  volume24h: number;
  sparkline7d: number[];
  imageUrl: string;
};

getMarkets(): Promise<Coin[]>;
getCoin(id: string): Promise<Coin | null>;
searchMarkets(q: string): Promise<Coin[]>;
getCandles(id: string, days: 1 | 7 | 30): Promise<{ t: number; p: number }[]>;
```

**Hides:** the CoinGecko HTTP client, the API key, caching and revalidation, rate-limit behavior, retries, and the mapping from CoinGecko's response shape to `Coin`.
**Never imported by client components.** The client sees only the `/api/*` routes.

### PriceStream (client-only)

```ts
type Tick = { symbol: string; price: number; change24h: number; ts: number };

subscribe(symbols: string[], onTick: (tick: Tick) => void): () => void;
```

**Hides:** which exchange we use, the WS URL and message format, ping/pong, reconnection with backoff, and symbol mapping (`coinId` → exchange symbol).
**Adapter:** `BinanceFeed implements ExchangeFeed`. One adapter is a hypothetical seam: keep the interface, do not build `CoinbaseFeed` until geo-blocking actually forces it.

### TickStore (client-only)

```ts
useTick(symbol: string): Tick | undefined;
```

**Hides:** the fan-out. Ticks land in a module-level store; each table row subscribes to its own symbol via `useSyncExternalStore`, so one price change re-renders one row, not the table. This is the locality payoff.

### WatchlistStore

```ts
list(): Promise<WatchlistItem[]>;
add(coinId: string, symbol: string): Promise<void>;
remove(coinId: string): Promise<void>;
reorder(coinIds: string[]): Promise<void>;
```

**Hides:** the Supabase client, resolving the authenticated user, optimistic updates with rollback, and `sort_order` bookkeeping.

### Auth (thin)

```ts
getUser(): Promise<User | null>;
signInWithOtp(email: string): Promise<void>;
signOut(): Promise<void>;
```

Deliberately thin: it is mostly Supabase glue. If it grows past forwarding, it becomes a real module.

## Seams

| Seam | Interface | Adapters today | Second adapter when |
|---|---|---|---|
| Exchange | `ExchangeFeed` | Binance | Binance is geo-blocked or a second venue is wanted |
| Metadata | `MarketCatalog` | CoinGecko | CoinGecko quota becomes a problem |
| Persistence | `WatchlistStore` | Supabase | Never, realistically |

## Data model

```sql
create table watchlist_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  coin_id    text not null,
  symbol     text not null,
  sort_order int  not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, coin_id)
);

alter table watchlist_items enable row level security;

create policy "own rows" on watchlist_items
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());
```

## Routes

| Route | Module | Notes |
|---|---|---|
| `GET /api/markets` | MarketCatalog | cached 60s |
| `GET /api/candles?id=&days=` | MarketCatalog | cached 5min |
| `GET/POST/PATCH/DELETE /api/watchlist` | WatchlistStore | auth required |
| `/` | UI | redirect to `/dashboard` or `/login` |
| `/dashboard` | UI | watchlist table |
| `/coin/[id]` | UI | detail + chart |
| `/login` | UI | magic-link auth |

## Tick flow

```
WS message → BinanceFeed normalizes → TickStore.set(tick)
   → only rows subscribed to that symbol re-render
   → row sets a data-flash="up|down" attribute consumed by CSS
```

## Decisions and YAGNI notes

- **No Redis.** Next's per-route cache at 60s is enough at this scale.
- **No server-side WS hub.** The browser connects to the exchange directly; revisit when server-side alerts exist.
- **No ORM.** Supabase client plus SQL migrations is enough.
- **Detail chart from CoinGecko `market_chart`** (cached 5min) for MVP, not exchange klines: one provider, no symbol-mapping problem. Swap if quota hurts.
- **Alerts, portfolio, news are explicitly out of scope** for v1.

## Environment

```
COINGECKO_API_KEY=            # server only
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

## Build order

1. Scaffold Next.js + Tailwind, dark layout, empty table
2. `MarketCatalog` + `/api/markets` + static table
3. `PriceStream` (Binance adapter) + `TickStore` + live rows
4. Coin detail page + chart
5. Supabase auth + `WatchlistStore` persistence
6. Deploy to Vercel
