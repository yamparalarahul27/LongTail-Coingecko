"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowsClockwise";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { CodeIcon } from "@phosphor-icons/react/dist/csr/Code";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import { PauseIcon } from "@phosphor-icons/react/dist/csr/Pause";
import { CopySimpleIcon } from "@phosphor-icons/react/dist/csr/CopySimple";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ASSETS, CHANNELS, WS_FIELDS, attributes, flatten, object, validMint, type Json, type Snapshot } from "@/lib/explorer";

type StreamState = "idle" | "connecting" | "waiting" | "live" | "stopped" | "error";
type StreamEvent = { payload: Json; receivedAt: string; count: number };

const icons = { search: MagnifyingGlassIcon, refresh: ArrowsClockwiseIcon, arrow: ArrowRightIcon, code: CodeIcon, play: PlayIcon, stop: PauseIcon, copy: CopySimpleIcon };
function Icon({ name }: { name: keyof typeof icons }) {
  const Component = icons[name];
  return <Component size={18} weight="regular" aria-hidden="true" />;
}

function time(value?: string) { return value ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "—"; }
function short(value: string) { return `${value.slice(0, 6)}…${value.slice(-5)}`; }
function label(path: string) {
  return path.replace(/^data\.attributes\./, "").replace(/^data\./, "").replace(/_/g, " ");
}
function display(value: Json) {
  if (value === null) return "Not available";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "object") return JSON.stringify(value);
  if (value === "") return "Empty string";
  const str = String(value);
  if (/^-?\d+(\.\d+)?$/.test(str) && str.length < 80) {
    const n = Number(str);
    if (Number.isFinite(n)) return new Intl.NumberFormat("en-US", { maximumFractionDigits: Math.abs(n) > 1 ? 6 : 12 }).format(n);
  }
  return str;
}

export function DataExplorer({ initialMint }: { initialMint?: string }) {
  const [mint, setMint] = useState<string>(initialMint || ASSETS[0].mint);
  const [draft, setDraft] = useState("");
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resourceId, setResourceId] = useState("token");
  const [mode, setMode] = useState<"rest" | "stream">("rest");
  const [query, setQuery] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [limit, setLimit] = useState(60);
  const [channelId, setChannelId] = useState("G1");
  const [poolOverride, setPoolOverride] = useState("");
  const [active, setActive] = useState(false);
  const [streamState, setStreamState] = useState<StreamState>("idle");
  const [streamMessage, setStreamMessage] = useState("Connect to receive actual market updates.");
  const [latest, setLatest] = useState<StreamEvent>();
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/coingecko/snapshot?mint=${mint}`, { signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not load this asset.");
      if (!controller.signal.aborted) { setSnapshot(body); setLoading(false); }
    }).catch(e => { if (!controller.signal.aborted) { setError(e.message); setLoading(false); } });
    return () => controller.abort();
  }, [mint, revision]);

  const token = attributes(snapshot?.resources.find(r => r.id === "token"));
  const info = attributes(snapshot?.resources.find(r => r.id === "info"));
  const coin = typeof token.coingecko_coin_id === "string" ? token.coingecko_coin_id : "";
  const channel = CHANNELS.find(c => c.id === channelId)!;
  const poolData = object(snapshot?.resources.find(r => r.id === "pools")?.data).data;
  const pools = Array.isArray(poolData) ? poolData.map(p => ({ attributes: object(object(p).attributes), relationships: object(object(p).relationships) })) : [];
  const streamPool = poolOverride || snapshot?.pool || "";
  const poolEntry = pools.find(p => p.attributes.address === streamPool);
  const poolName = typeof poolEntry?.attributes.name === "string" ? poolEntry.attributes.name : snapshot?.poolName;
  const poolSide = poolEntry ? object(object(poolEntry.relationships.quote_token).data).id === `solana_${mint}` ? "quote" : "base" : snapshot?.side ?? "base";
  const canConnect = !loading && !!snapshot && (channel.scope === "pool" ? !!streamPool : channel.scope === "coin" ? !!coin : true);

  useEffect(() => {
    if (!active || !snapshot) return;
    const params = new URLSearchParams({ channel: channelId, mint, pool: streamPool, coin, side: poolSide });
    const source = new EventSource(`/api/coingecko/stream?${params}`);
    source.addEventListener("status", event => {
      const data = JSON.parse(event.data);
      setStreamState(data.state); setStreamMessage(data.message);
      if (data.state === "stopped" || data.state === "error") { source.close(); setActive(false); }
    });
    source.addEventListener("update", event => {
      const data = JSON.parse(event.data) as StreamEvent;
      setLatest(data); setEvents(previous => [data, ...previous].slice(0, 20)); setStreamState("live"); setStreamMessage("Receiving market updates");
    });
    source.onerror = () => { source.close(); setActive(false); setStreamState("error"); setStreamMessage("Connection interrupted. Reconnect to try again."); };
    const hidden = () => { if (document.hidden) { source.close(); setActive(false); setStreamState("stopped"); setStreamMessage("Paused while this tab is hidden."); } };
    document.addEventListener("visibilitychange", hidden);
    return () => { source.close(); document.removeEventListener("visibilitychange", hidden); };
  }, [active, channelId, mint, snapshot, coin, streamPool, poolSide]);

  function stop(message = "Stream paused. Last received values are retained.") {
    setActive(false); setStreamState("stopped"); setStreamMessage(message);
  }
  function chooseAsset(value: string) {
    if (!validMint(value)) { setError("Enter a valid Solana mint address."); return; }
    stop(); setDraft(""); setPoolOverride(""); setLatest(undefined); setEvents([]); setSnapshot(undefined); setLoading(true); setError(""); setQuery(""); setLimit(60); setMint(value); setRevision(r => r + 1);
  }
  function chooseChannel(id: string) {
    stop("Connect to receive actual market updates."); setStreamState("idle"); setLatest(undefined); setEvents([]); setChannelId(id); setQuery("");
  }
  function refresh() { stop(); setError(""); setLoading(true); setRevision(r => r + 1); }
  function connect() { setLatest(undefined); setEvents([]); setActive(true); setStreamState("connecting"); setStreamMessage("Connecting to CoinGecko…"); }
  function changeMode(value: "rest" | "stream") { if (value === "rest" && active) stop(); setMode(value); setQuery(""); setLimit(60); setShowRaw(false); }

  const selected = snapshot?.resources.find(r => r.id === resourceId);
  const restFields = useMemo(() => selected ? flatten(selected.data) : [], [selected]);
  const streamFields = useMemo(() => {
    const received = latest ? flatten(latest.payload) : [];
    const byPath = new Map(received.map(f => [f.path, f]));
    const fields = Object.keys(WS_FIELDS[channelId]).map(path => ({ path, value: byPath.get(path)?.value ?? null, type: byPath.get(path)?.type ?? "pending", received: byPath.has(path) }));
    return [...fields, ...received.filter(f => !(f.path in WS_FIELDS[channelId])).map(f => ({ ...f, received: true }))];
  }, [latest, channelId]);
  const fields = mode === "rest" ? restFields : streamFields;
  const filtered = fields.filter(f => `${f.path} ${display(f.value)} ${mode === "stream" ? WS_FIELDS[channelId][f.path] ?? "" : ""}`.toLowerCase().includes(query.toLowerCase()));
  const empty = fields.filter(f => f.value === null || f.type.startsWith("empty")).length;
  const price = token.price_usd;
  const title = typeof token.name === "string" ? token.name : ASSETS.find(a => a.mint === mint)?.symbol ?? "Solana token";
  const symbol = typeof token.symbol === "string" ? token.symbol : "—";
  const raw = mode === "rest" ? selected?.data : latest?.payload ?? null;

  async function copy() {
    try { await navigator.clipboard.writeText(JSON.stringify(raw, null, 2)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setError("Clipboard unavailable. Select the JSON to copy it."); }
  }

  return (
    <div className="app-shell">
      <header className="app-header"><div className="header-inner">
        <Link href="/" className="wordmark"><Image src="/brand/tokenedge.svg" alt="" width={22} height={22} /><span>Proteus</span><span className="header-divider" /><span className="header-label">Data explorer</span></Link>
        <div className="header-links"><span className="network"><span className="solana-mark"><i /><i /><i /></span>Solana</span><a href="https://github.com/yamparalarahul27/LongTail-Coingecko/blob/main/docs/coingecko-api-findings.md" target="_blank" rel="noreferrer" className="external-link">API findings <ArrowUpRightIcon size={16} aria-hidden="true" /></a></div>
      </div></header>

      <main className="workspace">
        <div className="asset-toolbar">
          <div className="asset-presets" aria-label="Sample assets">{ASSETS.map(asset => <button key={asset.mint} aria-pressed={mint === asset.mint} onClick={() => chooseAsset(asset.mint)}>{asset.symbol}</button>)}</div>
          <form className="mint-form" onSubmit={e => { e.preventDefault(); chooseAsset(draft.trim()); }}><Icon name="search" /><input aria-label="Solana mint address" placeholder="Paste a Solana mint address" value={draft} onChange={e => setDraft(e.target.value)} spellCheck={false} autoComplete="off" /><button className="icon-button" aria-label="Load asset" type="submit"><Icon name="arrow" /></button></form>
          <button className="quiet-button" onClick={refresh} disabled={loading}><Icon name="refresh" /><span>{loading ? "Loading…" : "Refresh"}</span></button>
        </div>

        {error && <div role="alert" className="notice error-notice">{error}</div>}

        <section className="asset-strip" aria-label="Selected asset">
          <div className={`asset-emblem ${symbol === "SOL" ? "sol-emblem" : ""}`}>{symbol === "SOL" ? <span className="solana-mark"><i /><i /><i /></span> : String(symbol).slice(0, 1)}</div>
          <div className="asset-identity"><div className="asset-name"><h1>{title}</h1><span className="asset-symbol">{symbol}</span>{info.gt_verified === true && <span className="verified" title="GT Verified"><CheckCircleIcon size={16} aria-hidden="true" /> Verified</span>}</div><code title={mint}>{short(mint)}</code></div>
          <div className="asset-price"><span className="micro-label">Snapshot price</span><strong>{price != null ? `$${display(price)}` : "—"}</strong></div>
          <div className="asset-state"><span className={`status-dot ${loading ? "pending-dot" : ""}`} /><span>{loading ? "Fetching snapshot" : snapshot ? `${snapshot.resources.filter(r => r.status === 200).length} / 8 sources returned` : "No snapshot"}</span></div>
        </section>

        <div className="view-tabs" aria-label="Data delivery"><button aria-pressed={mode === "rest"} onClick={() => changeMode("rest")}>REST snapshot<span>{snapshot?.resources.length ?? 8}</span></button><button aria-pressed={mode === "stream"} onClick={() => changeMode("stream")}>WebSocket<span>5 channels</span></button><span className="tabs-note">One asset. Actual API responses.</span></div>

        <div className="explorer-layout">
          <aside className="source-sidebar" aria-label={mode === "rest" ? "REST sources" : "Streaming channels"}>
            <div className="sidebar-label">{mode === "rest" ? "Sources" : "Channels"}</div>
            {mode === "rest" ? (snapshot?.resources ?? ["Token market", "Token information", "Pools", "Top holders", "Holder history", "Top traders", "Pool candles", "Pool trades"].map((label, i) => ({ id: ["token", "info", "pools", "holders", "history", "traders", "candles", "trades"][i], label, status: 0, data: null }))).map(r => <button className="source-button" key={r.id} aria-pressed={resourceId === r.id} onClick={() => { setResourceId(r.id); setQuery(""); setLimit(60); setShowRaw(false); }}><span className={`source-indicator ${r.status === 200 ? "ok" : r.status > 0 ? "failed" : ""}`} /><span>{r.label}</span><span className="source-count">{r.status === 200 ? flatten(r.data).length : r.status || "—"}</span></button>) : CHANNELS.map(c => <button className="source-button" key={c.id} aria-pressed={channelId === c.id} onClick={() => chooseChannel(c.id)}><span className="channel-code">{c.id}</span><span>{c.name}</span><span className="source-count">{Object.keys(WS_FIELDS[c.id]).length}</span></button>)}
            <div className="sidebar-bottom"><span className="micro-label">Network</span><span>Solana mainnet</span><span className="micro-label">Provider</span><a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="external-link">CoinGecko API <ArrowUpRightIcon size={16} aria-hidden="true" /></a></div>
          </aside>

          <section className="data-panel" aria-label="Asset data table" aria-busy={mode === "rest" && loading}>
            <div className="panel-title"><div><h2>{mode === "rest" ? selected?.label ?? "Token market" : channel.name}<span className="count-badge">{fields.length} fields</span></h2><div className="endpoint" title={mode === "rest" ? selected?.endpoint : channel.channel}>{mode === "rest" ? selected?.endpoint ?? "Waiting for response…" : channel.channel}</div></div><button className={`quiet-button raw-button ${showRaw ? "selected-button" : ""}`} onClick={() => setShowRaw(v => !v)} aria-pressed={showRaw}><Icon name="code" />JSON</button></div>

            {mode === "stream" && <div className="stream-controls"><div><span className={`status-dot ${streamState === "live" ? "live-dot" : active ? "pending-dot" : "offline-dot"}`} /><span role="status">{streamMessage}</span></div><button className={active ? "quiet-button" : "primary-button"} disabled={!canConnect} onClick={() => active ? stop() : connect()}><Icon name={active ? "stop" : "play"} />{active ? "Pause" : "Connect"}</button></div>}
            {mode === "stream" && channel.scope === "pool" && <div className="pool-strip"><label htmlFor="stream-pool">Pool</label><select id="stream-pool" aria-label="Streaming pool" value={streamPool} disabled={!pools.length} onChange={e => { stop("Pool changed. Connect to receive its updates."); setLatest(undefined); setEvents([]); setPoolOverride(e.target.value); }}>{pools.length ? pools.map(p => <option key={String(p.attributes.address)} value={String(p.attributes.address)}>{String(p.attributes.name)} · {short(String(p.attributes.address))}</option>) : <option value="">Unavailable</option>}</select><code title={`${poolName} · ${streamPool}`}>{streamPool ? short(streamPool) : "—"}</code><span>{channel.id === "G5" ? "Base-token perspective" : channel.id === "G3" ? `${poolSide} token · 1m` : "Pool trades"}</span></div>}
            {mode === "stream" && !canConnect && !loading && <div className="notice">{channel.scope === "coin" ? "This token has no CoinGecko coin ID. Use Token price instead." : "No supported pool was returned for this asset."}</div>}
            {mode === "rest" && selected?.error && <div className="notice error-notice">{selected.error}</div>}

            <div className="table-toolbar"><div className="field-search"><Icon name="search" /><input aria-label="Filter data fields" placeholder="Filter fields or values…" value={query} onChange={e => { setQuery(e.target.value); setLimit(60); }} /></div><span>{mode === "rest" ? `${fields.length - empty} populated · ${empty} unavailable / empty` : `${latest?.count ?? 0} updates · ${channel.cadence}`}</span></div>

            {showRaw ? <div className="json-view"><button className="quiet-button" onClick={copy}><Icon name="copy" />{copied ? "Copied" : "Copy JSON"}</button><pre>{JSON.stringify(raw, null, 2)}</pre></div> : <div className="table-scroll" tabIndex={0} aria-label="Scrollable data fields"><table><thead><tr><th scope="col">Field</th><th scope="col">Value</th><th scope="col">Type</th><th scope="col">{mode === "rest" ? "Retrieved" : "Received"}</th></tr></thead><tbody>
              {loading && !snapshot && mode === "rest" ? Array.from({ length: 10 }, (_, i) => <tr key={i} aria-hidden="true"><td><span className="skeleton" /></td><td><span className="skeleton short-skeleton" /></td><td>—</td><td>—</td></tr>) : filtered.slice(0, limit).map(f => {
                const waiting = mode === "stream" && "received" in f && !f.received;
                return <tr key={f.path}><td><span className="field-label">{mode === "stream" ? WS_FIELDS[channelId][f.path] ?? label(f.path) : label(f.path)}</span><code className="field-path">{f.path}</code></td><td className={`value-cell ${f.value === null || waiting ? "muted-value" : ""}`} title={JSON.stringify(f.value)}>{waiting ? "Waiting for data" : display(f.value)}</td><td><span className={`type-badge ${f.type === "null" ? "null-badge" : ""}`}>{f.type}</span></td><td className="time-cell">{waiting ? "—" : time(mode === "rest" ? selected?.retrievedAt : latest?.receivedAt)}</td></tr>;
              })}
              {!loading && filtered.length === 0 && <tr><td colSpan={4} className="empty-cell">No matching fields.</td></tr>}
            </tbody></table></div>}

            <div className="table-footer"><span>{mode === "rest" ? (selected ? `HTTP ${selected.status || "—"} · ${time(selected.retrievedAt)}` : "Loading snapshot…") : latest ? `Last received ${time(latest.receivedAt)} · ${active ? "session active" : "retained snapshot"}` : "Documented fields · no streamed values yet"}</span>{!showRaw && filtered.length > limit ? <button onClick={() => setLimit(v => v + 100)}>Show 100 more ({filtered.length - limit} remaining)</button> : <span>{filtered.length} fields{query ? " matched" : ""}</span>}</div>

            {mode === "stream" && events.length > 0 && <details className="event-log"><summary>Recent messages <span>{events.length} retained</span></summary>{events.map(event => <div key={event.count}><time>{time(event.receivedAt)}</time><code>{JSON.stringify(event.payload)}</code></div>)}</details>}
          </section>
        </div>
        <footer className="workspace-footer"><span>Data by <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a></span><span>{mode === "stream" ? "0.1 credit / response · sessions stop after 2 min or 100 updates" : "Manual snapshots · first pool returned · values may be unavailable"}</span></footer>
      </main>
    </div>
  );
}
