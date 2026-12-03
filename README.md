# Project Proteus

Project Proteus is a Solana project being developed for the [CoinGecko API × Superteam Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail).

**Website:** [protesu.defitriangle.xyz](https://protesu.defitriangle.xyz)

The repository currently contains a compact CoinGecko data explorer. Inspect
REST snapshots and actual WebSocket payloads for one Solana asset, with field
names, values, types, timestamps, and raw JSON. The product scope remains open.

## Development

Requires Node.js 20.9 or newer and npm.

```bash
npm ci
cp .env.example .env.local
# Set COINGECKO_API_KEY in .env.local, then:
npm run dev
```

Open [localhost:3001](http://localhost:3001).

```bash
npm run lint       # ESLint
npm run typecheck  # Generate Next.js route types and check TypeScript
npm run build      # Production build
npm run start      # Serve the production build on port 3001
```

## Structure

- `src/app/page.tsx` — data explorer
- `src/app/layout.tsx` — root layout and project metadata
- `src/components/DataExplorer.tsx` — asset selection, dense tables and stream controls
- `src/app/api/coingecko/` — server-side REST requests and WebSocket-to-SSE bridge
- `src/lib/explorer.ts` — field inspection and documented channel mappings
- `src/app/globals.css` — Token Edge light palette and compact typography
- `.github/workflows/ci.yml` — lint, typecheck, and production build checks

Stack: Next.js App Router, React, TypeScript, and Tailwind CSS 4.

## Explorer

- Choose SOL, USDC, BUMP, or paste a Solana mint address. These are sample assets,
  not endorsements. Each load requests up to eight REST endpoints; refresh is manual.
- Inspect token markets, metadata, pools, holders, holder history, traders,
  candles, and trades. Source failures, null values, and empty arrays stay visible.
  Pool and wallet coverage can vary; this explorer does not connect a wallet.
- The WebSocket view supports C1, G1, G2, G3 and G5. Select a pool for pool channels,
  then connect. C1 needs the asset's CoinGecko coin ID. G3 follows the selected
  asset's side; G2 and G5 report the pool's base-token perspective.
- The API key stays on the server. The browser receives payloads through a
  same-origin SSE connection. Pause, channel/asset changes, navigation, and hiding
  the tab close the upstream stream. Each session is bounded to two minutes or
  100 market updates. Reconnect explicitly to continue; streaming consumes credits.
- Documented WebSocket fields are shown before connecting, with pending values.
  Received fields come from real payloads; there are no fabricated fallback values.
  Paused values are retained and labelled as a snapshot. JSON preserves the
  original response values; the table formats numbers for readability.

The light palette, geometric logo, and pixel wordmark font were recovered from
the [pre-dark-theme Token Edge source](https://github.com/yamparalarahul27/CIDS/commit/789f3ef).
Typography uses Geist Sans for UI, Geist Mono for data, and Geist Pixel Square
for the wordmark. The interface uses a 4px spacing basis, fine borders, compact
rows, a 14px minimum text size (including metadata) and an 18px asset heading.
Controls use Phosphor icons with consistent regular weight and 40px minimum
button heights; the mint input uses 16px text on mobile.

The stream route requires a Node.js runtime with outbound WebSocket support and
an HTTP host that supports streaming responses for the configured duration.
This change does not deploy the app or configure hosting secrets. The API
findings document below records the earlier survey; this explorer additionally
verified all five WebSocket channels live on 3 December 2026.

## API findings

See the [CoinGecko API findings](docs/coingecko-api-findings.md) for verified
data fields, account quotas, pagination and historical limits, error cases,
WebSocket documentation, and sanitized request evidence. This is a technical
inventory for teammates, not a product proposal.

## Project context

The hackathon focuses on building on Solana using CoinGecko data. Consult the [official brief](https://superteam.fun/earn/hackathon/long-tail) for tracks, eligibility, and submission requirements before choosing the product scope.

Keep API credentials in local environment files or deployment secrets. Never commit real credentials or expose private API keys through `NEXT_PUBLIC_` variables.
