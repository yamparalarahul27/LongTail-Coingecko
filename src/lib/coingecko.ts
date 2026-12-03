import type { Json, Resource } from "./explorer";

export async function getResource(id: string, label: string, endpoint: string): Promise<Resource> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) return { id, label, endpoint, status: 503, data: null, retrievedAt: new Date().toISOString(), error: "Configure COINGECKO_API_KEY in .env.local." };
  try {
    const response = await fetch(`https://pro-api.coingecko.com/api/v3${endpoint}`, {
      headers: { "x-cg-pro-api-key": key, Accept: "application/json" }, signal: AbortSignal.timeout(20_000), cache: "no-store",
    });
    const text = (await response.text()).replaceAll(key, "[redacted]");
    let data: Json;
    try { data = JSON.parse(text); } catch { data = null; }
    return { id, label, endpoint, status: response.status, data, retrievedAt: new Date().toISOString(), ...(!response.ok ? { error: response.status === 429 ? "Rate limit reached. Wait before refreshing." : `CoinGecko returned HTTP ${response.status}. Inspect the response for details.` } : {}) };
  } catch {
    return { id, label, endpoint, status: 502, data: null, retrievedAt: new Date().toISOString(), error: "CoinGecko could not be reached. Try refreshing." };
  }
}
