# Proteus MVP — implementation and delivery

Proteus is a market-operations inbox for a small Solana team or agency. The recurring
job is reviewing market changes, assigning investigations, and preparing a reviewed
client/community update. Customer-owned AI handles interpretation through MCP;
Proteus owns observations, deterministic checks, shared state and approvals.

## Implemented scope

| Feature                                                         | Data/infrastructure                                    | Status                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------ |
| Up to three token projects, explicit pool and thresholds        | CoinGecko token-pool discovery                         | Implemented; live SOL onboarding checked                     |
| Persistent reference price, selected-pool reserves and activity | CoinGecko token + pool REST, SQLite/Postgres adapter   | SQLite verified; hosted Postgres pending                     |
| Reserve-decline and absolute-price rules                        | Deterministic code, adjacent snapshots ≤1h apart       | Unit-tested; no fabricated live incidents                    |
| Case inbox, ownership, statuses, notes, saved evidence          | Proteus database                                       | Implemented; permission and deduplication tests              |
| Six agent tools; project-scoped, revocable keys                 | Official MCP SDK, customer's assistant                 | SDK transport + real Codex fixture workflow verified         |
| Human-reviewed reports; public immutable publication            | Proteus UI and database                                | Browser workflow verified locally                            |
| Team accounts and activity record                               | Password hashes, HttpOnly sessions, server role checks | Implemented; private single-workspace pilot                  |
| Fifteen-minute collection hook                                  | Authenticated cron endpoint and portable helper        | Local runner + status verified; external scheduling deferred |
| Raw REST/WebSocket inspector                                    | Existing CoinGecko integration                         | Retained behind sign-in                                      |

## Acceptance criteria

- Project onboarding accepts a real Solana mint and a pool returned for it.
- A successful check saves values, source paths, retrieval times and HTTP statuses.
- Missing data stays unavailable. Failed requests do not erase prior observations.
- Rules do not compare snapshots over an hour apart or open repeated unresolved
  cases for the same project/rule. Resolving allows a later crossing to open a case.
- Every case preserves the exact before/after evidence that triggered it.
- Agent reads and writes are restricted to its selected projects. Revocation takes
  effect on future requests. Agent keys cannot use the human API or publish.
- Draft edits increase revision. Publication rejects an out-of-date revision and
  records human approval. Published content cannot be overwritten.
- Public reports do not expose private notes, credentials, member lists or raw
  workspace state. Reviewers explicitly approve what is published.
- Concurrent browser/cron/MCP writes cannot silently overwrite each other.
- Screens remain readable with ≥14px text; wide tables scroll within their container.

## Delivery gates

| Target, IST    | Gate                                                                     |
| -------------- | ------------------------------------------------------------------------ |
| 3–5 Dec        | Review the working local foundation; choose managed Postgres and hosting |
| 6–7 Dec        | Hosted persistence and fifteen-minute scheduler verified                 |
| 8–9 Dec        | Codex fixture passed; run Claude Code and real-market investigations     |
| 10–11 Dec      | Have a real operator prepare and approve a report                        |
| 12–13 Dec      | Pilot feedback, errors, permissions and deployment hardening             |
| 14 Dec         | Final screenshots, README verification and ≤3-minute video               |
| 15 Dec evening | Submit with working public links; preserve deadline buffer               |

The official deadline is 15 Dec 2026, 23:59 UTC, equivalent to 16 Dec 05:29 IST.
A local implementation does not complete deployment, pilot validation or submission.

## Boundaries

No autonomous trading, fund movement, market-maker certification, accounting,
transaction-cause guarantees, billing, generic workflow builder, or unattended AI
runner. Pool reserve value can change because of token prices and swaps. CoinGecko
liquidity-event coverage was not established by the earlier empty sample. Solana
RPC/indexer enrichment and Jupiter quotes are deferred until they serve a verified
user need. Do not turn a reference-price observation into an executable quote.

For a hackathon demo, use real observations or explicitly labeled replay/test
fixtures. Never present simulated threshold crossings as live detected incidents.
