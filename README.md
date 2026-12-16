# Crypto Monitor

A live crypto price monitor: market table, coin detail chart, and a per-account watchlist.

## Stack

- **Next.js 16** (App Router, Turbopack, Cache Components) + TypeScript
- **Tailwind CSS v4**
- **Supabase** for auth (email + password, magic-link fallback) and watchlist persistence (Postgres + RLS)
- **CoinGecko** for market metadata and chart history (no API key required)
- **Binance WebSocket** for live prices (no API key required)
- **lightweight-charts** for the detail chart

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for modules, seams and decisions, and [docs/UI-UX.md](docs/UI-UX.md) for the design and motion rules.

```
Browser                          Scheduler (~1/min)
 ├─ WS ────────► Binance feed       └─ GET /api/cron/alerts ──► AlertEvaluator
 ├─ REST ──────► /api/markets    → MarketCatalog  → CoinGecko (cached 60s)
 ├─ REST ──────► /api/candles    → MarketCatalog  → CoinGecko (cached 5min)
 ├─ REST ──────► /api/watchlist  → WatchlistStore → Supabase (RLS)
 ├─ REST ──────► /api/alerts     → AlertStore     → Supabase (RLS)
 └─ REST ──────► /api/analysis   → MarketAnalyst  → OpenRouter (rate-limited)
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
   SUPABASE_SERVICE_ROLE_KEY=<service role key>   # server only, cron alerts
   CRON_SECRET=<random string>                    # bearer for /api/cron/alerts
   # Optional: raises CoinGecko rate limits
   COINGECKO_API_KEY=
   # Optional: enables AI market analysis on coin pages
   OPENROUTER_KEY=
   ```

3. Apply the database migrations: run `supabase/migrations/0001_watchlist.sql`,
   `0002_alerts.sql` and `0003_alerts_server_eval.sql` in the Supabase
   Dashboard (SQL Editor). 0003 must run before alert creation works.

4. Configure Auth (Dashboard → Authentication):

   - **URL Configuration**: Site URL is the deployed app; add
     `http://localhost:3000/**` and `https://<your-app>.vercel.app/**` to the
     redirect allowlist.
   - **Providers → Email**: turn **Confirm email** off. Password sign-up then
     returns a session immediately and sends no mail.
   - **Policies**: minimum password length `8`, leaked-password protection on.
   - **SMTP Settings** (reset emails): the built-in provider allows only 2
     emails/hour project-wide, so use Gmail instead — needs 2-Step
     Verification, then an app password:
     host `smtp.gmail.com`, port `465`, username = the Gmail address, password
     = the 16-character app password, sender = the same address.
   - **Email Templates**: point Magic Link and Reset Password at the token-hash
     route so links work in any browser:

     ```
     {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery
     ```

     Use `type=email` for the Magic Link template.

5. Start the dev server:

   ```bash
   npm run dev
   ```

## Price alerts

Alerts fire two ways: in the browser while a tab is open (instant toast +
browser notification), and server-side via `GET /api/cron/alerts`, which an
external scheduler should hit about once a minute:

```
curl -H "Authorization: Bearer $CRON_SECRET" https://<app>/api/cron/alerts
```

Any scheduler works — cron-job.org, a GitHub Actions cron, Supabase pg_cron.
(Vercel Cron on the Hobby plan only allows daily runs, too slow for alerts.)
Without a scheduler, alerts still work whenever the app is open.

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
