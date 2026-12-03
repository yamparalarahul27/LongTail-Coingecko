export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type Resource = { id: string; label: string; endpoint: string; status: number; data: Json; retrievedAt: string; error?: string };
export type Snapshot = { mint: string; resources: Resource[]; pool: string; poolName: string; side: "base" | "quote" };
export const ASSETS = [
  { symbol: "SOL", mint: "So11111111111111111111111111111111111111112" },
  { symbol: "USDC", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
  { symbol: "BUMP", mint: "EHSuvcLSDTncngAeDpJS728cqBCaG3MerxpnpfuFSDSR" },
] as const;
export const CHANNELS = [
  { id: "G1", name: "Token price", channel: "OnchainSimpleTokenPrice", scope: "token", cadence: "Up to ~1s on active tokens" },
  { id: "C1", name: "Coin price", channel: "CGSimplePrice", scope: "coin", cadence: "Up to ~10s on active coins" },
  { id: "G2", name: "Pool trades", channel: "OnchainTrade", scope: "pool", cadence: "Up to ~0.1s on active pools" },
  { id: "G3", name: "Pool candles", channel: "OnchainOHLCV", scope: "pool", cadence: "1-minute candles · updates up to ~1s" },
  { id: "G5", name: "Pool activity", channel: "OnchainPoolStats", scope: "pool", cadence: "On activity · ~7s after swaps" },
] as const;
export const WS_FIELDS: Record<string, Record<string, string>> = {
  G1: { c: "Channel", n: "Network", ta: "Token address", p: "Price · USD", pp: "24h change · %", m: "Market cap · USD", v: "24h volume · USD", r: "Top pool reserve · USD", tr: "Token reserve, all pools · USD", pa: "Top pool address", t: "Updated · Unix seconds" },
  C1: { c: "Channel", i: "Coin ID", vs: "Quote currency", p: "Price", pp: "24h change · %", pp7d: "7d change · %", pp30d: "30d change · %", pp60d: "60d change · %", pp1y: "1y change · %", m: "Market cap", cs: "Circulating supply", fdv: "Fully diluted value", v: "24h volume", t: "Updated · Unix seconds" },
  G2: { c: "Channel", n: "Network", pa: "Pool address", tx: "Transaction", txf: "Sender", bn: "Block", ty: "Side · b / s", to: "Base token amount", toq: "Quote token amount", vo: "Volume · USD", pc: "Price · native", pu: "Price · USD", t: "Updated · Unix milliseconds" },
  G3: { ch: "Channel", n: "Network", pa: "Pool address", to: "Token side", i: "Interval", o: "Open · USD", h: "High · USD", l: "Low · USD", c: "Close · USD", v: "Volume · USD", t: "Candle open · Unix seconds" },
  G5: { c: "Channel", n: "Network", pa: "Pool address", ...Object.fromEntries(["m5", "m15", "m30", "h1", "h6", "h24"].flatMap(window => Object.entries({ b: "Buys", s: "Sells", by: "Buyers", sl: "Sellers", bvo: "Buy volume · USD", svo: "Sell volume · USD" }).map(([key, label]) => [`${window}.${key}`, `${window} · ${label}`]))), t: "Updated · Unix seconds" },
};
export type Field = { path: string; value: Json; type: string };
export function flatten(value: Json, prefix = ""): Field[] {
  if (value === null || typeof value !== "object") return [{ path: prefix || "value", value, type: value === null ? "null" : typeof value }];
  if (Array.isArray(value)) return value.length ? value.flatMap((item, i) => flatten(item, `${prefix}[${i}]`)) : [{ path: prefix, value, type: "empty array" }];
  if (!Object.keys(value).length) return [{ path: prefix, value, type: "empty object" }];
  return Object.entries(value).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key));
}
export function object(value: Json | undefined): Record<string, Json> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
export function attributes(resource?: Resource) { return object(object(object(resource?.data).data).attributes); }
export const validMint = (mint: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint);
