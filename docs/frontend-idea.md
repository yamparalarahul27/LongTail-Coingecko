# Frontend Idea — what we built

Proteus is a local Solana market-operations workspace. A team can monitor selected
token pools, investigate changes using its own AI assistant, and prepare reports
that a person reviews before publication.

This document records the current implementation for teammate review. The working
code is already on `main`; this PR adds its frontend and workflow handoff.

## Interface

| Screen            | What works today                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Projects          | Add a mint, select a pool, set thresholds, collect a baseline, inspect reference price and pool reserves, and refresh a project.   |
| Collection status | See runner liveness, next check, latest collection counts, and failures. Stale heartbeats are distinguished from an active runner. |
| Inbox             | Review threshold cases with before/after evidence; assign an owner, change status, and add investigation notes.                    |
| Reports           | Generate and edit a draft, review a specific revision, approve publication, and export Markdown. Published versions are immutable. |
| Connect AI        | Create and revoke project-scoped agent keys; view Claude Code/Codex connection instructions and available tools.                   |
| Workspace         | Manage team access and passwords, read monitoring instructions, and inspect recorded activity.                                     |
| Data explorer     | Inspect original CoinGecko REST responses and explicitly connected WebSocket streams.                                              |

The light visual foundation comes from the earlier Token Edge work. Typography is
Geist Sans for UI, Geist Mono for data, and Geist Pixel Square for the wordmark.
Text starts at 14px, controls use Phosphor icons, and wide tables scroll within
their container on smaller screens.

## Completed workflow

1. Add a real Solana token and explicitly choose its pool.
2. Collect timestamped observations using CoinGecko token and pool data.
3. Compare consecutive successful observations, no more than one hour apart.
   Configured reserve-value declines or absolute price movements can open a case.
   Repeated crossings do not create duplicate unresolved cases for the same rule.
4. Use a scoped MCP connection to inspect evidence and save an agent-authored finding.
5. Create a report draft, add team context, and have a signed-in person approve it.
   Agents cannot approve or publish reports.

The six MCP tools are `list_cases`, `get_case_evidence`, `refresh_project`,
`get_market_context`, `save_investigation`, and `draft_report`.

## Data and local operation

CoinGecko supplies token identity, pool discovery, reference prices, pool reserves,
volume/activity, and on-demand trades and candles. Proteus supplies persistence,
deterministic rules, cases, team context, agent permissions, and report approval.

SQLite persists the local workspace. A Postgres adapter is implemented but has not
been validated against a hosted database. The separate local runner checks every
15 minutes without requiring a browser or AI session. It still requires an awake
computer and a running app server. No OS startup service or cloud deployment has
been installed.

SOL and BUMP were configured locally with real provider observations. Local
snapshots, passwords, keys, and runner logs are excluded from Git. A USD reserve
decline is an observation, not proof that liquidity was withdrawn.

## Verification completed

| Check                                             | Result                                                                                                                                                     |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live CoinGecko onboarding and baseline collection | SOL and BUMP configured locally; selected pools and observations verified.                                                                                 |
| Local runner                                      | Initial real collection completed; independent HTTP tests verified browser-free cycles, temporary-error recovery, duplicate protection, and graceful stop. |
| Failure retention                                 | Tests confirmed failed provider requests retain previous observations and release the collection lease.                                                    |
| Real Codex workflow                               | An actual Codex session read a clearly labeled isolated fixture, saved a cited investigation, and persisted a report draft for human review.               |
| Approval boundary                                 | The agent draft remained unapproved and publicly inaccessible; the authenticated review queue contained it.                                                |
| UI checks                                         | Desktop and 390px mobile layouts checked, including 14px collection-status text and no page overflow.                                                      |
| Automated checks                                  | Eight tests, ESLint, TypeScript, and a production Webpack build passed for the implementation.                                                             |

The Codex fixture modeled a 20% reserve-value decline. It was simulated test data,
not a detected real-market incident. The isolated workspace was removed afterward;
the [saved checks](evidence/codex-workflow-local.json) and
[generated draft](evidence/codex-report-draft.md) remain reviewable.

## Still to validate

- A useful investigation of a genuine threshold case using real market evidence.
- A real operator's report review and feedback on recurring usefulness.
- An actual Claude Code session; connection instructions alone do not establish compatibility.
- Hosted Postgres, deployment, and external scheduling when hosting is authorized.
- Final submission screenshots, a three-minute demo, and public submission links.

See [setup and operation](../README.md), [MVP acceptance criteria](proteus-mvp.md),
and the [CoinGecko data inventory](coingecko-api-findings.md).
