import { actorFor, errorResponse } from "@/lib/ops/auth";
import { getResource } from "@/lib/coingecko";
import { object, validMint, type Resource } from "@/lib/explorer";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try { await actorFor(request); } catch (error) { return errorResponse(error); }
  const mint = new URL(request.url).searchParams.get("mint") ?? "";
  if (!validMint(mint)) return Response.json({ error: "Enter a valid Solana mint address." }, { status: 400 });
  const path = `/onchain/networks/solana/tokens/${mint}`;
  const resources = await Promise.all([
    getResource("token", "Token market", `${path}?include=top_pools&include_composition=true`),
    getResource("info", "Token information", `${path}/info`),
    getResource("pools", "Pools", `${path}/pools?page=1&include=base_token,quote_token,dex`),
    getResource("holders", "Top holders", `${path}/top_holders`),
    getResource("history", "Holder history", `${path}/holders_chart?days=7`),
    getResource("traders", "Top traders", `${path}/top_traders`),
  ]);
  const pools = object(resources.find(r => r.id === "pools")?.data).data;
  const first = Array.isArray(pools) ? object(pools[0]) : {};
  const attrs = object(first.attributes);
  const pool = typeof attrs.address === "string" ? attrs.address : "";
  const relations = object(first.relationships);
  const side = object(object(relations.quote_token).data).id === `solana_${mint}` ? "quote" : "base";
  if (pool && validMint(pool)) {
    const poolPath = `/onchain/networks/solana/pools/${pool}`;
    resources.push(...await Promise.all([
      getResource("candles", "Pool candles", `${poolPath}/ohlcv/minute?aggregate=5&limit=20&currency=usd&token=${mint}`),
      getResource("trades", "Pool trades", `${poolPath}/trades`),
    ]));
  } else {
    for (const [id, label] of [["candles", "Pool candles"], ["trades", "Pool trades"]]) {
      resources.push({ id, label, endpoint: "", status: 0, data: null, error: "No pool returned for this asset.", retrievedAt: new Date().toISOString() } satisfies Resource);
    }
  }
  return Response.json({ mint, resources, pool, poolName: attrs.name ?? "", side }, { headers: { "Cache-Control": "no-store" } });
}
