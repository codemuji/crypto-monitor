# UI/UX

Design direction after Emil Kowalski's design engineering philosophy: taste is trained, unseen details compound, and frequency decides whether something should animate at all.

## Principles

1. **Frequency first.** Anything seen tens of times a day gets no animation. Prices update constantly; rows must feel instant, never animated.
2. **Feedback over decoration.** The only motion a tick gets is a decaying flash that tells you direction.
3. **The layout must not move.** Prices use tabular numerals and fixed-width columns so digits never shift neighbors.
4. **Defaults are the product.** Dark theme, sensible columns, one accent color. Most users never customize.

## Visual language

- **Theme:** dark by default.
- **Tokens (CSS variables):**

```css
--bg: #0a0a0b;
--surface: #111113;
--surface-2: #18181b;
--border: #27272a;
--text: #fafafa;
--text-muted: #a1a1aa;
--accent: #3b82f6;
--up: #22c55e;
--down: #ef4444;
```

- **Type:** Inter for UI; numbers in `ui-monospace` stack with `font-variant-numeric: tabular-nums`. Price column fixed width per breakpoint.
- **Density:** 48px table rows; the detail page breathes (24px+ section spacing).
- **One accent.** Green/red are reserved for price direction, never decoration.

## Motion tokens

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);   /* entering UI */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1); /* on-screen movement */
--duration-press: 160ms;
--duration-popover: 180ms;
--duration-modal: 260ms;
```

Built-in CSS easings are too weak; always use these curves. Never `ease-in` on UI.

## Frequency audit

| Interaction | Frequency | Decision |
|---|---|---|
| Price tick | hundreds/min | No entrance animation. Decaying background flash only, interruptible |
| Row hover | tens/day | Background color change only, no transform |
| Search / add-coin popover | occasional | Standard popover animation, 180ms |
| Add / remove watchlist row | occasional | 150ms collapse/expand |
| Confirm modal | rare | 260ms, centered |
| Login | rare | May carry a little delight |

## Component specs

### Price flash

```css
.price-cell {
  transition: background-color 200ms var(--ease-out);
}
.row[data-flash="up"]   .price-cell { background-color: color-mix(in srgb, var(--up) 14%, transparent); }
.row[data-flash="down"] .price-cell { background-color: color-mix(in srgb, var(--down) 14%, transparent); }
```

CSS transitions, never keyframes: the next tick interrupts and retargets the fade instead of restarting. The attribute is removed on transition end. Kept under `prefers-reduced-motion` because it carries meaning (direction), but no movement anywhere.

### Buttons / pressables

```css
.button {
  transition: transform var(--duration-press) var(--ease-out),
              background-color var(--duration-press) var(--ease-out);
}
.button:active { transform: scale(0.97); }
```

Hover styles only inside `@media (hover: hover) and (pointer: fine)`.

### Search / add-coin popover

- `transform-origin` at the trigger, not center.
- Enter from `scale(0.97)` + `opacity: 0` (never `scale(0)`).
- 180ms `--ease-out`; exit slightly faster than enter.
- Keyboard: `/` or `Cmd+K` opens, `Escape` closes, arrow keys navigate, `Enter` adds.

### Confirm modal

- Centered (`transform-origin: center` is correct here).
- 260ms enter / 200ms exit, backdrop fades.
- Used for remove-from-watchlist confirmation only if the row has unsaved context; otherwise remove instantly with undo toast.

### Skeletons

- Skeleton rows on first load, never a centered spinner.
- Subtle opacity pulse, 1.6s `ease-in-out`.

### Connection status

- Small dot + label in the table footer: "Live" (green), "Reconnecting…" (amber).
- No spinner. The dot pulses only while reconnecting.
- Stale prices get `opacity: 0.6` until the stream resumes.

### Sparkline

- Static inline SVG, 7d close prices, stroke 1.5px in `--up`/`--down` by 7d direction.
- No animation. It is data, not decoration.

### Chart (detail page)

- `lightweight-charts` area series, 1H / 24H / 7D tabs.
- Tab switch: crossfade 150ms, no slide.
- No entrance animation on data.

### Toasts (when alerts arrive)

- Use Sonner defaults; it already encodes these principles.

## Screens

### Dashboard

```
┌──────────────────────────────────────────────┐
│  ◦ logo        [ Search coins…  / ]   user ▾ │
├──────────────────────────────────────────────┤
│  Coin        Price        24h     7d   Mkt cap│
│  BTC   $...  $67,432.10  +2.4%  ╱╲    $1.3T  │
│  ETH   ...                                   │
├──────────────────────────────────────────────┤
│  ● Live · last update 12:04:33               │
└──────────────────────────────────────────────┘
```

- Mobile: rows become cards (coin + price + change), sparkline hidden below `sm`.
- Empty state: "Nothing here yet." + a search trigger button.

### Coin detail

- Back link, coin icon + name + symbol.
- Big price (tabular), 24h change chip, timeframe tabs, chart, stats grid (mcap, volume, 7d high/low).
- Primary action: Add / Remove from watchlist.

### Login

- Single card: email field, "Send magic link", one-sentence explanation.
- The one screen allowed a bit of delight (subtle stagger on the card contents).

## Accessibility

- Contrast ≥ 4.5:1 for all text; `--text-muted` only on `--bg`/`--surface`.
- `focus-visible` ring (2px accent, offset 2px) on every interactive element.
- No `aria-live` on prices: they update constantly and would spam screen readers. The table gets `aria-busy` while loading.
- `prefers-reduced-motion`: remove all transforms and movement; keep the price flash and opacity fades.

## Banned patterns

- `transition: all`
- `scale(0)` entrances
- `ease-in` on any UI element
- Animating table rows on every tick
- Layout-shifting digits (proportional numerals in price columns)
- Spinners where skeletons work
- Hover transforms on touch devices
- Duration > 300ms outside modals/drawers/toasts
