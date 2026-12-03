# Project Proteus

Project Proteus is a Solana project being developed for the [CoinGecko API × Superteam Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail).

**Website:** [protesu.defitriangle.xyz](https://protesu.defitriangle.xyz)

The repository currently contains a minimal Next.js starter. The product concept and hackathon track are still to be defined; CoinGecko data, Solana integrations, and wallet connections are not implemented yet.

## Development

Requires Node.js 20.9 or newer and npm.

```bash
npm ci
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

- `src/app/page.tsx` — starter homepage
- `src/app/layout.tsx` — root layout and project metadata
- `src/app/globals.css` — global styles and Tailwind CSS
- `.github/workflows/ci.yml` — lint, typecheck, and production build checks

Stack: Next.js App Router, React, TypeScript, and Tailwind CSS 4.

## API findings

See the [CoinGecko API findings](docs/coingecko-api-findings.md) for verified
data fields, account quotas, pagination and historical limits, error cases,
WebSocket documentation, and sanitized request evidence. This is a technical
inventory for teammates, not a product proposal.

## Project context

The hackathon focuses on building on Solana using CoinGecko data. Consult the [official brief](https://superteam.fun/earn/hackathon/long-tail) for tracks, eligibility, and submission requirements before choosing the product scope.

Keep API credentials in local environment files or deployment secrets. Never commit real credentials or expose private API keys through `NEXT_PUBLIC_` variables.
