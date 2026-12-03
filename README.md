# Project Proteus

Proteus is a Solana market-operations workspace for small teams. Monitor selected
token pools, investigate changes from your own Claude Code or Codex, and publish
reports after human review. Built for the [Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail).

**Intended domain:** [protesu.defitriangle.xyz](https://protesu.defitriangle.xyz).
This repository does not establish that the domain is deployed.

## Run locally

Requires **Node.js 22.17+** (including `node:sqlite`) and npm.

```bash
npm ci
cp .env.example .env.local
# Fill COINGECKO_API_KEY, a unique PROTEUS_OWNER_PASSWORD (12+ characters),
# PROTEUS_ORIGIN and a random CRON_SECRET. Never commit these values.
npm run dev -- --hostname 127.0.0.1
```

Open [127.0.0.1:3001](http://127.0.0.1:3001). Sign in as **Owner** with your
configured password. The password initializes the owner only on an empty database;
changing the environment later does not reset an existing account. Use Workspace
→ Your account to change a password; this revokes that user's sessions. The pilot
has no email delivery or self-service account recovery.

Local storage is `.data/proteus.sqlite`, ignored by Git. It persists across restarts
and contains private workspace context. Keep it and backups on protected, encrypted
disk. The database is not automatically copied to a hosted deployment.

```bash
npm test              # Isolated rule, storage and permission tests; no paid API calls
npm run lint
npm run typecheck
npm run build
npm run start
```

If Turbopack cannot bind its worker port in a restricted environment, use
`npm run build -- --webpack`. Production compilation was verified with Webpack.

## Working workflow

1. Add a token mint, select one returned pool, and set reserve/price thresholds.
2. Collect a baseline. Configure the scheduler below for background collection.
3. Consecutive observations can open a case. Assign an owner and review saved
   before/after evidence, source paths, HTTP status, and retrieval timestamps.
4. Connect your assistant under **Connect AI**. It can investigate and save findings.
5. Draft a seven-day review, edit the context, then **Approve and publish**.
   Published reports have a public URL; drafts, case notes and member lists remain
   private. Reports preserve their first/latest source evidence. Publication is
   immutable: make a new report to correct a published version.

The compact light UI retains the Token Edge palette, Geist Sans, Geist Mono and
Geist Pixel Square wordmark, Phosphor icons, and a 14px minimum font size. The
original REST/WebSocket inspector remains at `/explorer`, behind sign-in.

## How CoinGecko API is used

- Onboarding: Solana token pools and token relationships identify the token and
  available pools. Pool selection is explicit, not inferred from the first result.
- Collection: token market data plus the selected pool, two REST requests per check.
  Saved metrics include reference price, pool reserve value, 24h volume and buy/sell
  counts when populated. Nulls remain null.
- Investigation: bounded recent pool trades and OHLCV, two calls on demand,
  limited to once per minute per project. These are samples, not complete ledgers.
- Inspector: existing REST payload explorer and C1/G1/G2/G3/G5 WebSocket channels.
  Streams run only on explicit connection and have time/update limits.
- Provider keys stay server-side. Public views and exports credit CoinGecko.

Rules compare the **same selected pool** and adjacent successful snapshots no more
than one hour apart. Reserve rules trigger on percentage declines; price rules on
absolute percentage movement. At most one unresolved case per project/rule is open.
Failed collection retains prior evidence and surfaces an error. Missing metrics do
not become zero; stale snapshots are labeled. Provider retrieval time is not a
promise that the upstream data is current.

USD pool reserve changes can reflect prices and swaps as well as liquidity changes.
Proteus does not certify withdrawals, wallet identity, market-maker obligations,
security, or sellability. Rolling 24-hour activity windows are never added together.
A report clearly describes observed coverage; starting today does not give a full
week of historical monitoring.

See [verified API findings](docs/coingecko-api-findings.md) and
[MVP scope and acceptance criteria](docs/proteus-mvp.md).

## How Solana is used

Projects are identified by Solana token mint and pool addresses. All collection and
investigation endpoints use CoinGecko's `solana` network. No wallet connection,
private wallet key, custom program or transaction signature is required. Solana RPC
and Jupiter are deliberately deferred until transaction verification or routed
quotes are part of the product.

## Bring your own agent

In **Connect AI**, create an agent key scoped to selected projects. Copy it once and
set `PROTEUS_AGENT_TOKEN` in your terminal. The server stores only its hash; revoking
it blocks future requests. Member credentials and provider keys are not agent keys.

```bash
# Use your actual deployment origin; HTTP loopback is suitable for local testing.
# Claude Code
claude mcp add --transport http proteus https://YOUR_HOST/api/mcp \
  --header "Authorization: Bearer $PROTEUS_AGENT_TOKEN"

# Codex
codex mcp add proteus --url https://YOUR_HOST/api/mcp \
  --bearer-token-env-var PROTEUS_AGENT_TOKEN
```

| Tool                 | Function                                         |
| -------------------- | ------------------------------------------------ |
| `list_cases`         | Accessible projects and bounded cases            |
| `get_case_evidence`  | Before/after observations, notes and caveats     |
| `refresh_project`    | Rate-limited fresh snapshot; consumes credits    |
| `get_market_context` | Bounded trades and candles for a configured pool |
| `save_investigation` | Append an explicitly agent-authored finding      |
| `draft_report`       | Submit a draft, never publish                    |

Try: “Review open Proteus cases. Inspect evidence and market context, distinguish
observations from hypotheses, cite observation IDs and timestamps, save findings,
and draft a weekly update for human review.”

MCP uses the official SDK's stateless Streamable HTTP transport. An integration
check verifies initialization, tool discovery, scoped access and revocation:

```bash
# Requires a running local app and at least one saved project.
# Creates and revokes a temporary agent key. No CoinGecko calls are made.
node --env-file=.env.local scripts/check-mcp.mjs
```

A real local Codex session was also verified end to end: `list_cases` →
`get_case_evidence` → `save_investigation` → `draft_report`. It saved an investigation
and report with evidence references, while leaving the case open and the report
unapproved and publicly inaccessible. This used an isolated, clearly labeled
simulated case; it did not modify pilot data or consume CoinGecko credits.

Reproduce it with a built app and an authenticated Codex CLI:

```bash
npm run build -- --webpack
node scripts/check-codex-workflow.mjs
```

The test starts a separate server on port 3002, uses temporary project-scoped
credentials, verifies stored output and the authenticated review queue, and stops
and removes its isolated workspace afterward. It uses Codex model usage. Read the
[recorded checks](docs/evidence/codex-workflow-local.json) and
[generated report draft](docs/evidence/codex-report-draft.md).

Noninteractive Codex requires explicit approval for the two write tools. The test
sets per-invocation `approval_mode="approve"` only for `save_investigation` and
`draft_report`, following the [Codex MCP configuration reference](https://learn.chatgpt.com/docs/extend/mcp).
It does not change global configuration or enable publication. Interactive users
can approve draft-writing tool calls when prompted. Claude Code sessions remain
unverified.
Agents cannot change rules, manage members/keys, resolve cases, approve or publish.
External metadata and notes are treated as untrusted content, not instructions.
Proteus computes metrics; the customer's assistant reasons over evidence and saves
proposals. Monitoring does not require AI. Unattended AI runners are not included.

## Hosting and scheduling

For an ephemeral/serverless deployment, set `DATABASE_URL` to a private managed
Postgres connection; SQLite is refused on Vercel without Postgres. The app creates
one `proteus_workspace` table using its server credential. Do not expose it via a
public database API. Use TLS and encrypted storage as required by your provider.
The Postgres adapter uses revision-based compare-and-swap to avoid lost writes.
It still needs live validation against the chosen managed database.

Set the production HTTPS `PROTEUS_ORIGIN`, owner bootstrap password, CoinGecko key,
`DATABASE_URL`, and `CRON_SECRET` as deployment secrets. The origin must match the
browser exactly. Production cookies are Secure and HttpOnly. Members share a single
workspace; this is a private pilot, not multi-tenant SaaS. Each deployment needs its
own database. Operator membership can be removed by the owner, revoking sessions.

Configure a scheduler to call `GET /api/cron` every 15 minutes with
`Authorization: Bearer <CRON_SECRET>`. No scheduler is silently installed by this
repository. A portable one-shot helper is provided:

```bash
npm run monitor
# Example system cron, using the actual Node/npm paths for your environment:
# */15 * * * * cd /path/to/Proteus && /path/to/npm run monitor
```

The collector skips recent snapshots and takes a 90-second project lease to avoid
overlapping calls. Manual refresh is limited to once per minute per project.
Three projects × two calls × 96 checks/day ≈ **17,280 REST calls per 30 days**,
before onboarding, investigation, retries, and inspector/stream usage.

Pilot limits: three projects, ten members, ten agent keys, 5,000 shared snapshots,
100 reports, 100 notes per case, 500 activity entries. Cases are retained; the UI
shows the latest 200. This bounded document storage model should be replaced with
normalized tables before expanding beyond a small pilot.

Commercial launch also needs an ongoing CoinGecko plan after hackathon access
ends. Confirm rights for project-specific evidence delivered to third-party AI
clients; this app is not an unrestricted API proxy. See
[CoinGecko licensing guidance](https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses).

## What was built during Long Tail

From 3 December 2026: persistent project monitoring, threshold cases, team sessions,
project-scoped agent tools, investigation notes, report review/publication, and
scheduler support. The earlier Token Edge UI contributes visual foundations; the
operations workflow is new. No fabricated observations are seeded into the app.

Remaining submission work: configure and verify hosting/Postgres/scheduler, run a real
Claude Code session, collect pilot feedback, capture two to four final
screenshots, record the three-minute demo, and submit before **15 December 2026,
23:59 UTC (16 December, 05:29 IST)**.
