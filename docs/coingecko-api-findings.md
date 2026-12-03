# CoinGecko API: access, data inventory, and technical findings

**Project:** Project Proteus · **Repository:** LongTail-Coingecko  
**Survey date:** 3 December 2026 · **Local timezone:** Asia/Kolkata (UTC+05:30)

This is a factual handoff for teammates. It records the data CoinGecko exposes,
what this project's key successfully retrieved, request mechanics, and limits.
It does not select a product idea or recommend a feature roadmap. Jupiter
experiments and Reddit research are outside this document's scope.

## 1. Evidence and how to read it

Three levels of certainty are used throughout:

- **Observed:** a request was made with the project's local key. HTTP status,
  request parameters, retrieval time, and response structure are retained.
- **Documented:** present in the official API reference, but not necessarily
  tested with this key, asset, parameter combination, or network.
- **Unverified:** access or behaviour has not been established by this survey.

The retained REST survey contains **56 requests: 52 HTTP 200 responses, two
400 responses, one 404 response, and one 401 response**. A successful response
can contain null fields or an empty array. It does not establish complete
coverage for every token, wallet, pool, or historical date.

Supporting files:

- [Sanitized request evidence and observed response schemas](evidence/coingecko-access-2026-12-03.json).
  Includes exact paths and parameters, UTC timestamps, status codes, request
  durations, field types, nulls, array lengths, and small response excerpts.
  Array schemas sample up to 20 items; excerpts are not complete responses.
- [Documented REST endpoint index](evidence/coingecko-endpoint-index-2026-12-03.csv).
  Contains **107 endpoint entries** from the official overview, grouped by
  family, with documented access tiers, reference links, and observed HTTP
  statuses where a matching path was tested. An untested endpoint is not an
  assertion of access. Check the JSON for request-specific outcomes.

No API key, authentication header values, private wallet keys, or local
environment files are included. The sample wallet addresses are public
addresses returned by the API, not a teammate's connected wallet.

## 2. Authentication and account limits

| Setting | Finding | Basis |
| --- | --- | --- |
| REST base URL | `https://pro-api.coingecko.com/api/v3` | Observed |
| Authentication header | `x-cg-pro-api-key` | Observed |
| Project environment names | `COINGECKO_API_KEY`, `COINGECKO_API_BASE_URL` | Local configuration |
| Local credential file | `.env.local`, ignored by Git | Checked locally |
| Account plan label | `Other` | Observed `/key` response; do not replace this with an assumed plan name |
| Account rate limit | **500 requests per minute** | Observed `/key` |
| Account monthly allocation | **500,000 call credits** | Observed `/key` |
| Per-key rate-limit field | `500` requests/minute | Observed `api_key_rate_limit_request_per_minute` |
| Per-key monthly-allocation field | `500000` | Observed `api_key_monthly_call_credit` |
| Latest retained usage | 52 account calls used; 499,948 remaining | Snapshot only; not a current balance |
| Hackathon access expiry | 31 December 2026 | Organizer terms, not returned by `/key` |

The exact usage-snapshot timestamp is in the JSON evidence. Earlier `/key`
values were different. These are counters at retrieval time, not allocations
of separate quotas to teammates. `/key` documents account-level totals across
all keys. The reference says configurable per-key controls are Enterprise-only;
the returned per-key fields do not establish access to those controls.

REST accounting and throughput:

- CoinGecko's public API FAQ describes one REST call as one credit. Each
  additional page or separately requested resource is another request.
- All requests, including 4xx and 5xx failures, count toward the per-minute
  rate limit. Do not assume an unsuccessful call is free of rate-limit impact.
- The nominal 500/minute ceiling averages to approximately 8.33 requests/second.
  That arithmetic does not establish a separate per-second or burst allowance.
- At 500 requests/minute, 500,000 REST requests would take 1,000 minutes
  (16 hours 40 minutes). Sustaining the minute ceiling throughout the month
  exceeds the monthly allocation.
- Spread over 30 days, 500,000 credits averages approximately 16,667/day,
  694/hour, or 11.6/minute. This is budgeting arithmetic, not another API limit.
- The public FAQ states monthly request volume resets at the start of the
  calendar month. Hackathon expiry is separate; do not assume a renewal or
  overage entitlement for this special allocation.
- MCP data calls consume API requests too. A teammate's local calls, the
  application's requests, and streaming responses can share the same account
  budget. There was no rate-limit saturation test or quota-exhaustion test.

Sources: [API usage](https://docs.coingecko.com/reference/api-usage),
[errors and rate limits](https://docs.coingecko.com/docs/errors-and-rate-limits),
[API FAQ and credit accounting](https://www.coingecko.com/en/api),
[MCP accounting](https://docs.coingecko.com/ai-integration/mcp-server),
[hackathon terms](https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data).

## 3. Verified data families

HTTP 200 below means a sample request succeeded. It is not a claim that all
related endpoints or all assets have data. Exact requests are in the evidence.

| Data family | Tested endpoints or resource | Observed information |
| --- | --- | --- |
| Health and usage | `/ping`, `/key` | Server response, account/key quotas and usage |
| Coin reference price | `/simple/price?ids=solana...` | USD price, market cap, volume, change, last-updated time |
| Onchain token prices | `/onchain/simple/networks/solana/token_price/{addresses}` | Address-indexed USD prices and requested market/volume/reserve metrics |
| Token market data | `/onchain/networks/solana/tokens/{address}` | Token identity, supply fields, price, FDV, market cap, reserve, volume, related pools |
| Batched token data | `/onchain/networks/solana/tokens/multi/{addresses}` | Two tokens in one response; related pools and composition requested |
| Token metadata and indicators | `/onchain/networks/solana/tokens/{address}/info` | Social links, description, images, GT scores, verification, holder distribution, authority indicators |
| Network and DEX directory | `/onchain/networks`, `/onchain/networks/solana/dexes` | Network/DEX IDs and names; 100 network records on sampled page, 40 Solana DEX records |
| Pool lookup and discovery | Token pools, specific pool, search, new pools, trending pools, megafilter | Pool identity, DEX relationships, creation time, prices, reserves, volume and transaction counts |
| Pool charts | `/onchain/networks/solana/pools/{pool}/ohlcv/minute` | Twelve requested five-minute OHLCV candles |
| Token charts | `/onchain/networks/solana/tokens/{token}/ohlcv/minute` | Token-level OHLCV; three candles requested |
| Recent trading | Pool trades and token trades | Wallets, signatures, timestamps, buy/sell side, amounts, prices, USD volume, anomaly flag |
| Top holders | Token `/top_holders` | Ten wrapped-SOL holder entries; a fresh-token sample returned an empty array |
| Holder history | Token `/holders_chart?days=7` | Historical holder-count series; corrected request succeeded |
| Top traders | Token `/top_traders` for BUMP | Wallet-level token trading statistics and PnL fields |
| Liquidity events | Pool `/liquidity_events` on a PumpSwap sample | Endpoint accepted the request but returned no events; actual event rows were not verified |
| Wallet balances | `/onchain/wallets/{address}/balances?networks=solana` | Portfolio totals, holdings, quantities, prices, values, liquidity, network update time |
| Wallet trades | `/onchain/networks/solana/wallets/{address}/trades` | Three requested Solana trade records |
| Wallet PnL | `/onchain/wallets/{address}/pnl?networks=solana` | Realized/unrealized totals and per-token trading statistics |
| Wallet transfers | `/onchain/networks/solana/wallets/{address}/transfers` | Three token transfer records, directions, amounts, addresses, timestamps |
| Listed coin search and detail | `/search`, `/coins/markets`, `/coins/solana` | Coin identity, platform mappings, market/supply data, links, historical extremes, notices |
| Coin history and charts | Coin `/history`, `/market_chart`, `/ohlc` | Historical price/market-cap/volume points, dated snapshot, OHLC; sampled coin OHLC returned 48 rows |
| Categories and trending | `/coins/categories`, `/search/trending` | Category metrics and trending coins, RWAs, NFTs, categories |
| Global market data | `/global` | Market-wide totals, counts, dominance and update information |
| Derivatives | `/derivatives` | Sample returned 100 tickers with prices, funding, open interest, basis, spread, volume and venues |
| RWA directory and markets | `/rwas/list`, `/rwas/markets`, `/rwas/issuers/list` | Asset/issuer identity and tokenized-asset aggregate market data; sampled markets included Gold and Nvidia |
| NFT collection markets | `/nfts/markets?per_page=2` | Collection floor prices, market cap, volume, supply, owners and sales metrics; not individual NFT artwork/ownership |
| News | `/news?per_page=2` | Article metadata, URLs, author/source, publication time, related coin IDs |
| Insights | `/insights?per_page=2` | Titles, descriptions, related coin IDs and publication times |
| Public treasuries | `/companies/public_treasury/bitcoin` | Aggregate holdings/value, market-cap dominance and company records |
| Exchange data | `/exchanges/binance` | Venue metadata, trust metrics, volume, tickers, notices |

The RWA, NFT, exchange, derivatives, and treasury examples are broader API
coverage checks, not evidence that those samples are Solana-only. Network
filters and asset mappings must be inspected separately.

Source: [official endpoint overview](https://docs.coingecko.com/reference/endpoint-overview).
The CSV indexes the remaining documented variants, such as individual RWA
detail/tickers/history, NFT history/tickers, derivatives venues and underlyings,
coin gainers/losers, treasury histories, and additional global series. Those
variants are not all live-tested here.

## 4. Detailed field inventory

Field names below were observed in successful responses unless explicitly
marked documented. A field being present does not mean its value is populated
or that it will appear for every asset. The JSON records nested field types.

### Token identity, supply and market snapshot

| Group | Fields |
| --- | --- |
| Identity | `address`, `name`, `symbol`, `decimals`, `image_url`, `coingecko_coin_id` |
| Supply | `total_supply`, `normalized_total_supply` |
| Value | `price_usd`, `fdv_usd`, `market_cap_usd` |
| Reserves | `total_reserve_in_usd` |
| Activity | `volume_usd.h24` |
| Relationships | `relationships.top_pools.data[].id`, related pool type |
| Launchpad | `launchpad_details.graduation_percentage`, `completed`, `completed_at`, `migrated_destination_pool_address` |

`total_supply` and normalized supply have different units. Do not apply token
decimals twice. The token-data reference defines `total_reserve_in_usd` as the
requested token's reserve across pools, not the sum of both assets in every
pair. Pool `reserve_in_usd` is a different field and must not be interchanged.
Unverified market cap may be null. FDV is not a substitute for verified market
cap unless explicitly labelled as such.

Sources: [token data](https://docs.coingecko.com/reference/token-data-contract-address),
[batched token data](https://docs.coingecko.com/reference/tokens-data-contract-addresses).

### Token metadata, holder distribution and indicators

| Group | Fields |
| --- | --- |
| Images and text | `image.thumb/small/large`, `banner_image_url`, `description` |
| Links | `websites`, `discord_url`, `farcaster_url`, `zora_url`, `telegram_handle`, `twitter_handle` |
| Categorization | `categories`, `gt_category_ids` |
| Provider scores | `gt_score`, `gt_score_details.pool/transaction/creation/info/holders`, `gt_verified` |
| Holders | `holders.count`, `holders.distribution_percentage`, `holders.last_updated` |
| Solana distribution buckets | `top_10`, `11_20`, `21_40`, `rest` |
| Authority indicators | `mint_authority`, `freeze_authority` |
| Other indicators | `is_honeypot`, `is_nsfw`, `developer_address`, `developer_holding_percentage` |

Authority values in the samples were strings such as `"yes"` and `"no"`;
`is_honeypot` was `"unknown"`, not a verified negative. Holder data is documented
as beta. Distribution includes all wallet types, including exchanges and
treasuries. Scores and verification badges are provider indicators, not an
independent security audit or proof of future sellability. Metadata may be
unvetted; see the reference's verification caveats.

The pool-megafilter reference explicitly says its `no_honeypot` check is not
supported for Solana. It must not be treated as a verified Solana honeypot
screen merely because the parameter exists for other networks.

Source: [token information](https://docs.coingecko.com/reference/token-info-contract-address).

### Pools and activity windows

| Group | Fields |
| --- | --- |
| Identity | `address`, `name`, and, on specific-pool responses, `pool_name` |
| Relationships | Base-token, quote-token and DEX IDs |
| Age and fees | `pool_created_at`, `pool_fee_percentage` where returned |
| Prices | `base_token_price_usd`, `quote_token_price_usd`, native-currency prices, reciprocal pair prices; token-pool responses also returned `token_price_usd` |
| Value | `reserve_in_usd`, `fdv_usd`, `market_cap_usd`, `locked_liquidity_percentage` where returned |
| Windows | `price_change_percentage`, `volume_usd`, `transactions` |
| Observed windows | `m5`, `m15`, `m30`, `h1`, `h6`, `h24` |
| Transaction counts | `buys`, `sells`, `buyers`, `sellers`, `unique_traders` within available windows |
| Composition | With composition requested, related pools can expose base/quote balances and per-side USD liquidity; see the multi-token evidence schema |

Window counts are rolling windows, not independent buckets to add together.
Pool lists and single-pool responses can expose different fields. Base/quote
orientation must be read from relationships rather than inferred from a symbol.

Sources: [token pools](https://docs.coingecko.com/reference/top-pools-contract-address),
[pool data](https://docs.coingecko.com/reference/pool-address),
[pool filtering](https://docs.coingecko.com/reference/pools-megafilter).

### Trades, charts, holders and traders

| Resource | Observed fields or structure |
| --- | --- |
| Trade | `block_number`, `block_timestamp`, `tx_hash`, `tx_from_address`, `kind`, `from_token_address`, `to_token_address`, `from_token_amount`, `to_token_amount`, `price_from_in_usd`, `price_to_in_usd`, token-denominated price fields, `volume_in_usd`, `is_anomalous` |
| Wallet trade additions | `pool_address`, `pool_dex` |
| Onchain OHLCV | `ohlcv_list`: arrays of `[timestamp, open, high, low, close, volume]` |
| Coin market chart | `prices`, `market_caps`, `total_volumes`: timestamp/value arrays |
| Coin OHLC | Arrays of `[timestamp, open, high, low, close]`; no volume in this endpoint |
| Top holder | Rank, address, label, amount, percentage, value, explorer link; optional trading/PnL fields may be null |
| Holder history | `token_holders_list` series |
| Top trader | `address`, `realized_pnl_usd`, `unrealized_pnl_usd`, `token_balance`, average buy/sell prices, buy/sell counts, token amounts and USD totals, `explorer_url` |

Historical chart prices are observations, not a historical executable quote.
Provider-supplied PnL has its own accounting methodology; these requests do not
establish tax-ready cost basis, transfer reconciliation or fee completeness.

### Wallets

| Resource | Observed fields |
| --- | --- |
| Portfolio header | `wallet_address`, `total_value_usd`, `total_holdings`, `networks` |
| Network totals | Network ID, value, holdings and `last_updated_at` |
| Holding | `network`, `address`, `token_type`, `name`, `symbol`, `decimals`, `coingecko_coin_id`, `balance_raw`, `balance`, `price_usd`, `value_usd`, `h24_price_change_percentage`, `total_reserve_in_usd` |
| PnL header | `total_realized_pnl_usd`, `total_unrealized_pnl_usd`, `total_tokens`, network breakdown, `token_stats` |
| PnL token stats | Token identity, realized/unrealized PnL, average buy/sell prices, counts, quantities and USD totals |
| Transfer | `block_number`, `tx_hash`, `direction`, `token_address`, `amount_raw`, `amount`, `block_timestamp`, `from_address`, `to_address`, `name`, `symbol`, `decimals` |

Balance totals are scoped to the requested networks and filters. They are not
necessarily a wallet's entire cross-chain portfolio. The balance reference
documents null price/value fields for unresolved assets and recommends deriving
human units from `balance_raw / 10^decimals` when needed. Networks from different
VM families must be queried separately, e.g. Solana separately from EVM chains.
The transfer endpoint currently excludes native SOL transfers; it cannot serve
as a complete SOL cashflow ledger.

Sources: [balances](https://docs.coingecko.com/reference/wallet-token-balances),
[trades](https://docs.coingecko.com/reference/wallet-trades),
[PnL](https://docs.coingecko.com/reference/wallet-pnl),
[transfers](https://docs.coingecko.com/reference/wallet-token-transfers).

### Broader market datasets

| Dataset | Representative observed fields |
| --- | --- |
| Coin markets | `current_price`, `market_cap`, rank, FDV, total volume, high/low, price and cap changes, circulating/total/max supply, ATH/ATL and dates, `last_updated` |
| Coin details | Platform and contract mappings, categories, description, links, images, notices, listing information, sentiment, watchlist count and `market_data` |
| Derivatives | `market`, `symbol`, `index_id`, `coin_id`, `rwa_id`, `exchange_id`, `price`, `price_percentage_change_24h`, `contract_type`, `index`, `basis`, `spread`, `funding_rate`, `open_interest`, `volume_24h`, `last_traded_at`, `expired_at` |
| RWA markets | `id`, `symbol`, `name`, `asset_type`, `image`, `tokenized_market_data`: price, market cap, volume, high/low, changes and update time |
| NFT markets | Collection ID/contract/platform, identity/images, native currency, floor price, market cap, volume, unique-address counts, supply, one-day sales, average sale price and change metrics |
| News | `title`, `url`, `image`, `author`, `posted_at`, `type`, `source_name`, `related_coin_ids` |
| Insights | `title`, `description`, `related_coin_ids`, `posted_at` |
| Treasury | `total_holdings`, `total_value_usd`, `market_cap_dominance`, `companies` |
| Exchange | Identity, country/year, links, centralization/incentive flags, notices, trust score/rank, coin/pair counts, volume, tickers and updates |

These are data inventories, not guarantees that every venue or asset is covered.
NFT collection statistics do not supply the full NFT Edge experience from the
old repository: individual wallet NFT ownership, traits, rich media and listings
are separate requirements not verified by the collection-market probe.

## 5. Batching, pagination and historical limits

The following limits are from the linked references unless marked observed.
They were not tested at maximum load.

| Resource | Parameters and documented limits | Verification |
| --- | --- | --- |
| Onchain simple token prices | Up to 100 addresses/request on Analyst+; comma-separated; missing addresses can be omitted | One-address request observed; 100-address limit documented |
| Onchain multi-token data | Up to 50 addresses/request on Analyst+; `include=top_pools`; `include_composition=true` requires top-pool inclusion | Two-token batch observed; 50-address limit documented |
| Token pool list | Up to 20 pools/page; pagination beyond 10 pages requires Analyst+ | Page 1 returned 20; deep pagination not tested |
| Pool megafilter | Up to 20/page; network, DEX, reserve, activity, age, token and other filters | `networks=solana&page=1` returned 20 |
| Pool OHLCV | `timeframe` day/hour/minute/second; use `aggregate`; max 1,000 candles/request; max six-month span/call; page backward using `before_timestamp` | Five-minute pool candles observed; second bars, deep history and maximums not tested |
| OHLCV aggregates | Day: 1; hour: 1/4/12; minute: 1/5/15; second: 1/15/30 | Documented |
| OHLCV history | Analyst+ documented back to September 2021, depending on when the pool was tracked | Deep historical access not live-tested |
| Holder history | `days=7`, `30`, or `max` | `days=1` returned 400; `days=7` succeeded |
| Wallet balances | `page`; `per_page` 1–100, default 50; network, type, minimum value and reserve filters | `per_page=3`, `networks=solana` observed |
| Wallet PnL | `page`; `per_page` 1–300, default 100; sort by realized/unrealized PnL or buy/sell USD totals | `per_page=3` observed |
| Wallet trades | Cursor pagination; `per_page` 1–300, default 100; optional token and anomaly filters | Three rows requested and returned |
| Wallet transfers | Cursor pagination; `per_page` 1–300, default 100 | Three rows requested and returned |
| Wallet trade/transfer windows | Omit `from`/`to` for latest seven days; provide both for a window no longer than 30 days | Defaults observed; window boundaries not tested |
| Liquidity events | Cursor pagination; documented Solana support currently PumpSwap and Meteora DAMM v2 | Supported PumpSwap request returned empty data; Raydium CLMM request returned 400 |

For cursor endpoints, use `meta.next_cursor` unchanged; null means there is no
next page. Expired/invalid cursors can return 400. Fetching one page is not a
complete wallet or market history.

For OHLCV, empty trading intervals are skipped by default. The pool endpoint
documents `include_empty_intervals=true` to fill them with the previous close
and zero volume. Filled candles must not be confused with observed trades.
`before_timestamp` includes the candle containing that time, which can contain
trades later than the cutoff within the same interval; it is not automatically
a strict historical information cutoff.
Onchain OHLCV timestamps are Unix seconds; coin-chart timestamps are generally
milliseconds. Inspect each endpoint rather than applying one timestamp unit
globally. Onchain history supports token/base/quote and currency selectors;
record those parameters with the data to preserve orientation and units.

Sources: [simple token prices](https://docs.coingecko.com/reference/onchain-simple-price),
[token batching](https://docs.coingecko.com/reference/tokens-data-contract-addresses),
[pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address),
[holder history](https://docs.coingecko.com/reference/token-holders-chart-token-address),
[liquidity events](https://docs.coingecko.com/reference/pool-liquidity-events-contract-address),
and the wallet references above.

## 6. WebSocket and webhook access

The hackathon access material includes REST and WebSocket. **This survey did
not open a WebSocket connection**, verify subscriptions with the key, or measure
stream freshness. The following are documented capabilities, not live results.

| Channel | Code | Data |
| --- | --- | --- |
| `CGSimplePrice` | C1 | Listed-coin price updates |
| `OnchainSimpleTokenPrice` | G1 | Onchain token-price updates |
| `OnchainTrade` | G2 | Pool trades |
| `OnchainOHLCV` | G3 | Pool candle updates |
| `OnchainPoolStats` | G5 | Rolling pool buy/sell statistics |

The general WebSocket reference states:

- Analyst and higher self-serve plans: up to 10 concurrent sockets; Basic: 5.
  This special key's connection ceiling has not been verified independently.
- Up to 100 token/pool subscriptions per channel, per socket.
- Each returned response costs 0.1 monthly credit. This is a different billing
  unit from a REST request; streaming also draws on the monthly budget.
- Server ping interval: 10 seconds; no pong within 20 seconds closes the socket.
- Clients must handle disconnections and reconnection. The service is beta and
  excluded from the API platform SLA described in that reference.

At 0.1 credit/response, 500,000 otherwise unused credits would represent five
million streaming responses. This is only arithmetic, not a throughput guarantee
or a separate streaming allowance.

**Webhooks are excluded from standard hackathon access.** The organizer directs
builders to request them separately from CoinGecko support. Do not mark webhook
delivery as configured or available on this key.

Sources: [WebSocket reference](https://docs.coingecko.com/websocket/index),
[hackathon access terms](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data).

## 7. Errors and boundaries actually observed

| Test | HTTP result | Interpretation |
| --- | --- | --- |
| USDC holder history with `days=1` | 400; message lists 7, 30, max | Invalid parameter, not lack of plan access; corrected seven-day request succeeded |
| USDC top traders | 404 Not found | Asset-specific data was not returned; cannot conclude the whole endpoint is unavailable |
| BUMP top traders | 200 with trader records | Same endpoint family has working Solana data for another token |
| Raydium CLMM pool liquidity events | 400; network/DEX not tracked | Documented DEX coverage restriction |
| PumpSwap liquidity events | 200 with empty array | Request accepted; no event rows returned in the sample |
| `/coins/solana/circulating_supply_chart?days=1` | 401 with CoinGecko code `10005` | Explicit Enterprise-only restriction, despite the same key working elsewhere |

HTTP status alone is insufficient to diagnose authentication. Inspect the
CoinGecko error body: `10005` denotes plan restriction, while `10002`, `10010`
and `10011` concern missing keys or key/base-URL mismatch. The reference also
lists 429 for excessive request frequency, 500/503 server failures and 10014
invalid parameters. Those codes were not all deliberately induced.

No retry storm or saturation test was performed. Transient failures, rate
limiting, invalid parameters, plan restrictions and empty datasets should remain
distinct outcomes in any consuming code.

## 8. Data-quality and freshness observations

- A newly created token returned a price while market cap, reserves, volume,
  holder count and supply-related values were missing, null or unresolved.
  Another field reported normalized supply as `"0.0"` alongside null raw supply;
  that is not sufficient evidence of a real zero circulating supply.
- A fresh-token holder endpoint returned `data: []`. No holders were returned;
  this does not prove there are zero holders.
- USDC returned enabled mint and freeze authorities. An enabled authority alone
  is not a complete verdict about an asset.
- Wrapped SOL and native SOL use different identifiers and datasets. Native
  coin market cap must not be replaced with a wrapped-token market cap.
- The first sampled SOL pool was a SOL pair with another token, not a presumed
  SOL/USDC benchmark. A first or highly ranked pool is not automatically the
  desired market or a trustworthy executable venue.
- A sampled pool's latest trade was about 47 minutes older than retrieval time.
  Successful HTTP retrieval is not proof that the underlying market is active.
- Different endpoints produced different price snapshots. A cross-source price
  difference is not automatically a realizable arbitrage or execution loss.
- Request durations in the retained survey ranged from 0.49 to 2.92 seconds.
  These are single-run client timings, not an SLA or representative benchmark.
- Several fetched reference pages showed a cache/update-frequency heading
  without a numeric value. A universal 10-second or 30-second freshness promise
  was not established. Preserve retrieval time and resource update/trade time
  separately; check endpoint-specific documentation before choosing a TTL.

Numeric amounts and prices frequently arrive as decimal strings. Preserve their
precision; use integer token units or decimal arithmetic for financial
calculations. Null, missing, zero, false and `"unknown"` are different states.
CoinGecko coin IDs, network IDs, token mints and pool addresses are also different
identifier classes; a symbol or name is not a unique asset identifier.

## 9. What these responses do not establish

CoinGecko's verified market and wallet data does not by itself establish:

- A current executable sell quote for a chosen quantity, an executable route,
  a minimum received amount or a guaranteed future exit price.
- A signed/assembled swap transaction, wallet-specific simulation success,
  complete network-fee estimate or transaction submission service.
- Full pool tick/order-book depth from a single reserve number. Token reserves,
  pool reserves and active executable depth are different measures.
- Proof that a token is safe, immune to a rug, free from manipulation, or
  permanently unsellable. Missing routes are not a CoinGecko finding here.
- A complete native-SOL transfer ledger or a reconciled tax report.
- Complete metadata or history for every new or unlisted token.
- Individual NFT ownership and rich media from collection market endpoints.
- Enterprise-only API access. The tested supply-history endpoint was rejected;
  other Enterprise entries remain documented rather than tested entitlements.

This section defines the limits of the findings; it does not prescribe adding
another provider or committing to a particular application.

## 10. Reproducing a read-only check

The application can read its server-only variables from `.env.local` through
Next.js. A shell command needs the variables exported into that shell first;
the file is not automatically loaded by curl. Never put a real key into a
tracked example, URL, frontend environment variable or screenshot.

With `COINGECKO_API_KEY` already available in the shell environment:

```bash
curl --fail-with-body --silent --show-error \
  'https://pro-api.coingecko.com/api/v3/ping' \
  --header "x-cg-pro-api-key: ${COINGECKO_API_KEY}"
```

```bash
curl --fail-with-body --silent --show-error \
  'https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/So11111111111111111111111111111111111111112/info' \
  --header "x-cg-pro-api-key: ${COINGECKO_API_KEY}"
```

The exact tested paths and parameters for the wider survey are in the JSON.
Keep credential values in an approved local secret store and coordinate access
between teammates without posting keys to the repository. Organizer terms
prohibit sharing/selling keys outside the authorized project context and
require data attribution wherever CoinGecko data is displayed.

Source: [authentication](https://docs.coingecko.com/reference/authentication),
[hackathon terms and attribution requirements](https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data).

Official TypeScript and Python SDKs expose these resources as client methods;
they do not add data coverage or remove REST limits. CoinGecko also supplies a
live-data MCP server, documentation MCP server and agent skill. These are
development interfaces to the API/docs, not additional application data
entitlements. MCP registration and remote authentication are separate from
Next.js loading `.env.local`. None of those skills or MCP servers was installed
as part of this survey.

References: [SDKs](https://docs.coingecko.com/docs/sdk),
[Codex integration](https://docs.coingecko.com/ai-integration/openai-codex),
[MCP server](https://docs.coingecko.com/ai-integration/mcp-server).

## 11. Remaining verification limits

The documented REST index is broader than the live survey. Untested work includes
all historical ranges, all pagination maxima, all batch maxima, all filter
combinations, individual RWA/NFT/treasury detail variants, every network and
asset, and WebSocket authentication/subscriptions. The survey did not validate
provider calculations against independent onchain state. Rate ceilings were
read from `/key`, not experimentally exhausted.

Use this document as a dated access and data inventory, with the evidence as the
record of what was actually observed. Access, schemas, coverage and organizer
terms can change; recheck the official references and account response before
depending on a limit.
