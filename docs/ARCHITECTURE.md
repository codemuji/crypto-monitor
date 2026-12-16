# Architecture

Crypto price monitor: Next.js (App Router) + Tailwind, deployed on Vercel, accounts via Supabase, live prices over the exchange WebSocket, metadata from CoinGecko.

## System shape

```
Browser (Next.js app)
 ├─ WS ────────► Exchange feed (Binance first; Coinbase/Kraken behind the same seam)
 ├─ REST ──────► /api/markets    → MarketCatalog   → CoinGecko (cached 60s, retried)
 ├─ REST ──────► /api/watchlist  → WatchlistStore  → Supabase Postgres
 ├─ REST ──────► /api/alerts     → AlertStore      → Supabase Postgres
 ├─ REST ──────► /api/analysis   → MarketAnalyst   → OpenRouter (rate-limited per IP)
 ├─ REST ──────► /api/candles    → MarketCatalog   → CoinGecko market_chart (cached 5min)
 ├─ Cron ──────► /api/cron/alerts → AlertEvaluator → Binance REST + Supabase (service role)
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

### AlertStore (client) + AlertEvaluator (server)

Two engines share one rule (`shouldTrigger` in `lib/alert-rules.ts`):

- **Client** (`lib/alerts-store.ts`): subscribes to ticks for each active alert's resolved `binance_pair`, fires a toast + browser notification, deactivates the row. Only runs while a tab is open.
- **Server** (`lib/alert-eval.ts`, behind `GET /api/cron/alerts`): an external scheduler hits the route with `Authorization: Bearer $CRON_SECRET`; it reads all active alerts via the service-role client, fetches Binance prices in one batched call, applies the same crossing rule against the stored `last_price`, and marks crossed alerts `active=false, triggered_at=now`.

**Hides:** which exchange pairs exist (`resolveUsdtPair` in `lib/binance-markets.ts`, cached `exchangeInfo`), how alerts persist, and how the scheduler is wired. Alerts store `binance_pair` resolved at creation so neither engine relies on the `SYMBOLUSDT` guess — coins with no Binance USDT market are rejected at creation instead of silently never firing.

### Auth (thin)

```ts
signIn(email, password): Promise<AuthState>;   // server actions
signUp(email, password): Promise<AuthState>;
requestReset(email): Promise<AuthState>;
updatePassword(password): Promise<AuthState>;
sendMagicLink(email): Promise<AuthState>;      // fallback
signOut(): Promise<void>;
```

Password is the primary credential; magic link stays as a fallback so accounts created before passwords existed are never locked out. Every action returns `{ message, tone, field? }` so the form puts the error under the offending input, and Supabase error codes are mapped to human copy instead of being shown raw.

`/auth/confirm` verifies either shape of email link: `token_hash` + `type` (our templates — works in any browser because no PKCE verifier cookie is needed) or `code` (default templates that bounce through `/auth/v1/verify`). For `type=recovery` it lands on `/auth/set-password`, which requires the recovery session `/auth/confirm` just created and is a blocking route by design.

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

Alerts follow the same RLS pattern, plus `binance_pair` (resolved at creation) and `last_price` (crossing baseline for the cron evaluator) — see `supabase/migrations/0002_alerts.sql` and `0003_alerts_server_eval.sql`.

## Routes

| Route | Module | Notes |
|---|---|---|
| `GET /api/markets` | MarketCatalog | cached 60s, retries 429/5xx |
| `GET /api/candles?id=&days=` | MarketCatalog | cached 5min |
| `GET/POST/PATCH/DELETE /api/watchlist` | WatchlistStore | auth required |
| `GET/POST/PATCH/DELETE /api/alerts` | AlertStore | auth required; POST resolves the Binance pair |
| `POST /api/analysis` | MarketAnalyst | streams NDJSON; 10 req / 5 min per IP |
| `GET /api/cron/alerts` | AlertEvaluator | `Authorization: Bearer $CRON_SECRET`; meant for a ~1/min scheduler |
| `/` | UI | redirect to `/dashboard` |
| `/dashboard` | UI | markets table |
| `/coin/[id]` | UI | detail + chart + AI analysis |
| `/login` | UI | password sign-in, sign-up, reset request, magic-link fallback |
| `/auth/confirm` | Auth | verifies `token_hash` or a PKCE `code`; recovery lands on set-password |
| `/auth/set-password` | UI | requires the recovery session; blocking route |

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
- **Alerts shipped post-v1** as two engines sharing `shouldTrigger`: client-side ticks while a tab is open, plus a cron route for when it isn't. The cron needs an external scheduler — Vercel Cron on Hobby only allows daily runs, so use cron-job.org, GitHub Actions, or Supabase pg_cron for ~1/min.
- **Alert crossing, not level.** An alert fires when price crosses the target; sitting beyond it never fires. `last_price` on the row gives the server engine the same baseline semantics as the client.
- **In-memory rate limit on `/api/analysis`.** Per-instance on serverless — a speed bump, not a guarantee. Upgrade to a shared store if abuse shows up.
- **Service-role key stays server-only** in `lib/supabase/admin.ts`, used solely by the cron evaluator which has no user session.
- **Password first, magic link second.** Password sign-in removes the round trip through email. The link stays because Supabase's built-in sender allows 2 emails/hour project-wide (that is why the magic-link flow felt slow) and because accounts created before passwords existed must not be locked out.
- **No email confirmation.** Sign-up returns a session immediately and sends nothing, so the email cap never touches the happy path. The trade is that a typo'd address creates an account whose owner can never reset it, which is why the reset flow has to be solid.
- **Gmail SMTP for reset mail.** A `vercel.app` host cannot be domain-verified (Resend needs DNS), and the built-in provider is capped at 2/hour. Reset-only volume is tiny, so a Gmail app password is sufficient; revisit when a real domain exists.
- **Portfolio, news are explicitly out of scope** for now.

## Environment

```
COINGECKO_API_KEY=            # server only, optional
OPENROUTER_KEY=               # server only, AI analysis
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=    # server only, cron alert evaluator (bypasses RLS)
CRON_SECRET=                  # bearer token for /api/cron/alerts
```

## Build order

1. Scaffold Next.js + Tailwind, dark layout, empty table
2. `MarketCatalog` + `/api/markets` + static table
3. `PriceStream` (Binance adapter) + `TickStore` + live rows
4. Coin detail page + chart
5. Supabase auth + `WatchlistStore` persistence
6. Deploy to Vercel
