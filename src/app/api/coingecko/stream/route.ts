import { actorFor, errorResponse } from "@/lib/ops/auth";
import WebSocket from "ws";
import { CHANNELS, validMint } from "@/lib/explorer";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function GET(request: Request) {
  try { await actorFor(request); } catch (error) { return errorResponse(error); }
  const params = new URL(request.url).searchParams;
  const channel = CHANNELS.find(c => c.id === params.get("channel"));
  const mint = params.get("mint") ?? "";
  const pool = params.get("pool") ?? "";
  const coin = params.get("coin") ?? "";
  const side = params.get("side") === "quote" ? "quote" : "base";
  if (!channel || !validMint(mint) || (channel.scope === "pool" && !validMint(pool)) || (channel.scope === "coin" && !/^[a-z0-9-]{1,100}$/.test(coin))) {
    return Response.json({ error: "This channel needs a valid token, pool or CoinGecko coin ID." }, { status: 400 });
  }
  const key = process.env.COINGECKO_API_KEY;
  if (!key) return Response.json({ error: "CoinGecko key is not configured." }, { status: 503 });
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      let closed = false;
      let updates = 0;
      const socket = new WebSocket("wss://stream.coingecko.com/v1", { headers: { "x-cg-pro-api-key": key }, handshakeTimeout: 15_000 });
      // Always handle errors, including a connection aborted before handlers below attach.
      socket.on("error", () => {});
      const send = (event: string, value: unknown) => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(value).replaceAll(key, "[redacted]")}\n\n`)); } catch { cleanup(); }
      };
      const heartbeat = setInterval(() => send("heartbeat", { at: Date.now() }), 15_000);
      const timer = setTimeout(() => finish("Session finished · 2-minute limit. Reconnect to continue."), 120_000);
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat); clearTimeout(timer);
        request.signal.removeEventListener("abort", cleanup);
        if (socket.readyState === WebSocket.CONNECTING) socket.terminate(); else socket.close();
        try { controller.close(); } catch { /* The browser may already have disconnected. */ }
      };
      const finish = (message: string) => { send("status", { state: "stopped", message }); cleanup(); };
      request.signal.addEventListener("abort", cleanup, { once: true });
      if (request.signal.aborted) { cleanup(); return; }
      send("status", { state: "connecting", message: "Connecting to CoinGecko…" });
      const identifier = JSON.stringify({ channel: channel.channel });
      socket.on("open", () => socket.send(JSON.stringify({ command: "subscribe", identifier })));
      socket.on("message", raw => {
        let value;
        try { value = JSON.parse(raw.toString()); } catch { return; }
        if (value.type === "confirm_subscription") {
          const data = channel.scope === "coin"
            ? { coin_id: [coin], vs_currencies: ["usd"], action: "set_tokens" }
            : channel.scope === "token" ? { "network_id:token_addresses": [`solana:${mint}`], action: "set_tokens" }
              : { "network_id:pool_addresses": [`solana:${pool}`], action: "set_pools", ...(channel.id === "G3" ? { interval: "1m", token: side } : {}) };
          socket.send(JSON.stringify({ command: "message", identifier, data: JSON.stringify(data) }));
          send("status", { state: "waiting", message: "Subscribed · waiting for market activity" });
        }
        const payload = value.message && typeof value.message === "object" ? value.message : value;
        if (payload.c === channel.id || payload.ch === channel.id) {
          updates++;
          send("update", { payload, receivedAt: new Date().toISOString(), count: updates });
          if (updates >= 100) finish("Session finished · 100 updates received. Reconnect to continue.");
        } else if ((typeof value.code === "number" && value.code >= 4000) || value.type === "reject_subscription") {
          send("status", { state: "error", message: "CoinGecko rejected this subscription. Check channel access and asset coverage." }); cleanup();
        }
      });
      socket.on("error", () => { send("status", { state: "error", message: "WebSocket connection failed. Check CoinGecko access or try again." }); cleanup(); });
      socket.on("close", () => { if (!closed) finish("CoinGecko closed the connection. Reconnect to continue."); });
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" } });
}
