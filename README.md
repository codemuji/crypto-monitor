# Crypto Monitor

A live crypto price monitor: market table, coin detail chart, and a per-account watchlist.

## Stack

- **Next.js 16** (App Router, Turbopack, Cache Components) + TypeScript
- **Tailwind CSS v4**
- **Supabase** for auth (magic link) and watchlist persistence (Postgres + RLS)
- **CoinGecko** for market metadata and chart history (no API key required)
- **Binance WebSocket** for live prices (no API key required)
- **lightweight-charts** for the detail chart

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for modules, seams and decisions, and [docs/UI-UX.md](docs/UI-UX.md) for the design and motion rules.

```
Browser
 ├─ WS ────────► Binance feed (ExchangeFeed adapter)
 ├─ REST ──────► /api/markets    → MarketCatalog  → CoinGecko (cached 60s)
 ├─ REST ──────► /api/candles    → MarketCatalog  → CoinGecko (cached 5min)
 └─ REST ──────► /api/watchlist  → WatchlistStore → Supabase (RLS)
```

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local`:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
   # Optional: raises CoinGecko rate limits
   COINGECKO_API_KEY=
   ```

3. Apply the database migration: run `supabase/migrations/0001_watchlist.sql`
   in the Supabase Dashboard (SQL Editor).

4. Configure Auth redirect URLs (Dashboard → Authentication → URL
   Configuration): Site URL `http://localhost:3000`, redirect
   `http://localhost:3000/auth/callback`.

5. Point the Magic Link email template at the token-hash route so links work
   in any browser (Authentication → Email Templates → Magic Link):

   ```
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
   ```

5. Start the dev server:

   ```bash
   npm run dev
   ```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with Turbopack |
| `npm run build` | Production build + type check |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |

## Notes

- Prices update over one WebSocket connection; only the affected table row re-renders.
- The detail chart folds live ticks into its last point and refreshes history every 60s.
- Signed-out visitors can browse markets; starring a coin prompts sign-in.
