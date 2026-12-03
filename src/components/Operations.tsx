"use client";
import Link from "next/link";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { TrayIcon } from "@phosphor-icons/react/dist/csr/Tray";
import { SquaresFourIcon } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { FileTextIcon } from "@phosphor-icons/react/dist/csr/FileText";
import { PlugsConnectedIcon } from "@phosphor-icons/react/dist/csr/PlugsConnected";
import { GearSixIcon } from "@phosphor-icons/react/dist/csr/GearSix";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { SignOutIcon } from "@phosphor-icons/react/dist/csr/SignOut";
import type { Case, Project, Report, Workspace } from "@/lib/ops/types";
import { percent } from "@/lib/ops/rules";
import { monitoringStatus } from "@/lib/ops/monitoring-status";
import type { Monitoring } from "@/lib/ops/types";
type Tab = "projects" | "inbox" | "reports" | "agents" | "settings";
const money = (v: number | null | undefined) =>
  v == null
    ? "Unavailable"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: v < 1 ? 8 : 2,
      }).format(v);
const date = (s?: string) =>
  s
    ? new Date(s).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Not collected";
const short = (s: string) => `${s.slice(0, 6)}…${s.slice(-4)}`;
async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { cache: "no-store", ...options });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || "Request failed.");
  return value;
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ops-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <div className="ops-empty">{children}</div>;
}
export function Operations() {
  const [auth, setAuth] = useState<{
    configured: boolean;
    member?: unknown;
  } | null>(null);
  const [data, setData] = useState<Workspace | null>(null);
  const [tab, setTab] = useState<Tab>("projects");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [adding, setAdding] = useState(false);
  const [newToken, setNewToken] = useState("");
  const [now, setNow] = useState(0);
  const reload = useCallback(async () => {
    const value = await api<Workspace>("/api/ops");
    setData(value);
    setNow(Date.now());
  }, []);
  useEffect(() => {
    api<{ configured: boolean; member?: unknown }>("/api/auth")
      .then(async (value) => {
        setAuth(value);
        if (value.member) await reload();
      })
      .catch((e) => setError(e.message));
  }, [reload]);
  const authenticated = Boolean(data);
  useEffect(() => {
    if (!authenticated) return;
    const refresh = () => {
      if (document.visibilityState === "visible")
        reload().catch((e) =>
          setError(e instanceof Error ? e.message : "Workspace sync failed."),
        );
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [authenticated, reload]);
  async function run<T>(
    action: string,
    input: unknown,
  ): Promise<T | undefined> {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const value = await api<T>("/api/ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, input }),
      });
      if (action !== "change_password") await reload();
      return value;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }
  const counts = data?.cases.filter((c) => c.status !== "resolved").length || 0;
  const currentCase = data?.cases.find((c) => c.id === selected);
  const currentReport = data?.reports.find((r) => r.id === selected);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(values)),
      });
      await reload();
      setAuth({ configured: true, member: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }
  const nav = [
    ["projects", "Projects", SquaresFourIcon],
    ["inbox", "Inbox", TrayIcon],
    ["reports", "Reports", FileTextIcon],
    ["agents", "Connect AI", PlugsConnectedIcon],
    ["settings", "Workspace", GearSixIcon],
  ] as const;
  return (
    <div className="ops-shell">
      <header className="app-header">
        <div className="ops-header">
          <Link className="wordmark" href="/">
            <Image src="/brand/tokenedge.svg" width="23" height="23" alt="" />
            <span>Proteus</span>
          </Link>
          <div className="header-links">
            <span className="network">
              <span className="status-dot" />
              Solana
            </span>
            {data && (
              <a href="/explorer">
                Data explorer <ArrowUpRightIcon size={16} />
              </a>
            )}
          </div>
        </div>
      </header>
      {!auth || (auth.member && !data) ? (
        <main className="ops-login">
          <h1>Opening workspace…</h1>
          {error && <p role="alert">{error}</p>}
        </main>
      ) : !data ? (
        <main className="ops-login">
          <div className="ops-login-mark">
            <SquaresFourIcon size={24} />
          </div>
          <h1>Market operations, together.</h1>
          {!auth.configured ? (
            <>
              <p className="ops-muted">
                Set an owner password to open your workspace.
              </p>
              <pre>PROTEUS_OWNER_PASSWORD=…</pre>
              <p className="ops-muted">
                Use at least 12 characters in your server environment, restart,
                then sign in as Owner.
              </p>
              <Link className="quiet-button" href="/">
                Check configuration
              </Link>
            </>
          ) : (
            <>
              <p className="ops-muted">
                Sign in to your team’s Proteus workspace.
              </p>
              <form onSubmit={login} className="ops-stack">
                <Field label="Name">
                  <input
                    name="name"
                    autoComplete="username"
                    required
                    defaultValue="Owner"
                  />
                </Field>
                <Field label="Password">
                  <input
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    maxLength={128}
                    required
                  />
                </Field>
                <button className="primary-button" disabled={busy}>
                  Sign in
                </button>
              </form>
            </>
          )}
          {error && (
            <p className="ops-error" role="alert">
              {error}
            </p>
          )}
        </main>
      ) : (
        <div className="ops-layout">
          <aside className="ops-nav">
            <div className="ops-workspace-name">
              Team workspace
              <span className="ops-muted">
                {data.projects.length} / 3 projects
              </span>
            </div>
            <nav>
              {nav.map(([id, label, Icon]) => (
                <button
                  key={id}
                  aria-current={tab === id ? "page" : undefined}
                  onClick={() => {
                    setTab(id);
                    setSelected("");
                    setMessage("");
                  }}
                >
                  <Icon size={19} />
                  {label}
                  {id === "inbox" && counts > 0 && (
                    <span className="ops-pill">{counts}</span>
                  )}
                </button>
              ))}
            </nav>
            <div className="ops-nav-bottom">
              <span>{data.member.name}</span>
              <span className="ops-muted">
                {data.member.role} · {data.storage}
              </span>
              <button
                className="quiet-button"
                onClick={async () => {
                  await api("/api/auth", { method: "DELETE" });
                  setData(null);
                  setAuth({ configured: true });
                }}
              >
                <SignOutIcon size={17} />
                Sign out
              </button>
              <a
                href="https://www.coingecko.com/en/api"
                target="_blank"
                rel="noreferrer"
              >
                Data by CoinGecko API <ArrowUpRightIcon size={14} />
              </a>
            </div>
          </aside>
          <main className="ops-main">
            <div className="ops-page-title">
              <h1>{nav.find((n) => n[0] === tab)?.[1]}</h1>
              <div className="ops-actions">
                <button
                  className="quiet-button"
                  disabled={busy}
                  onClick={() => reload().catch((e) => setError(e.message))}
                >
                  <ArrowClockwiseIcon size={17} />
                  Sync workspace
                </button>
                {tab === "projects" && (
                  <button
                    className="primary-button"
                    disabled={data.projects.length >= 3}
                    onClick={() => setAdding(!adding)}
                  >
                    <PlusIcon size={17} />
                    Add project
                  </button>
                )}
              </div>
            </div>
            {error && (
              <div role="alert" className="ops-notice ops-error">
                <WarningCircleIcon size={18} />
                {error}
              </div>
            )}
            {message && (
              <div role="status" className="ops-notice">
                <CheckCircleIcon size={18} />
                {message}
              </div>
            )}
            {tab === "projects" && (
              <>
                {adding && (
                  <AddProject
                    busy={busy}
                    discover={(mint) => run("discover", { mint })}
                    add={async (input) => {
                      if (await run("add_project", input)) {
                        setAdding(false);
                        setMessage(
                          "Project added. Monitoring begins with its first successful snapshot.",
                        );
                      }
                    }}
                    cancel={() => setAdding(false)}
                  />
                )}
                <div className="ops-summary">
                  <span>
                    <strong>{data.projects.length}</strong> monitored projects
                  </span>
                  <span>
                    <strong>{counts}</strong> unresolved cases
                  </span>
                  <span>15-minute collection interval</span>
                </div>
                <MonitoringState monitoring={data.monitoring} now={now} />
                {!data.projects.length ? (
                  <Empty>
                    <SquaresFourIcon size={28} />
                    <h2>Add your first Solana project</h2>
                    <p>
                      Choose a token and pool. Proteus saves observations and
                      opens cases when your rules are crossed.
                    </p>
                    <button
                      className="primary-button"
                      onClick={() => setAdding(true)}
                    >
                      <PlusIcon size={17} />
                      Add project
                    </button>
                  </Empty>
                ) : (
                  <div className="ops-table-wrap">
                    <table className="ops-table">
                      <thead>
                        <tr>
                          <th>Project</th>
                          <th>Price</th>
                          <th>Pool reserve value</th>
                          <th>Last checked</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {data.projects.map((p) => {
                          const o = data.observations.find(
                            (o) => o.projectId === p.id,
                          );
                          return (
                            <tr key={p.id}>
                              <td>
                                <button
                                  className="ops-link"
                                  onClick={() =>
                                    setSelected(selected === p.id ? "" : p.id)
                                  }
                                >
                                  {p.name}
                                </button>
                                <span className="ops-muted ops-block">
                                  {p.symbol} · {short(p.mint)}
                                </span>
                              </td>
                              <td className="ops-number">{money(o?.price)}</td>
                              <td className="ops-number">
                                {money(o?.reserve)}
                              </td>
                              <td>
                                <span className={p.error ? "ops-error" : ""}>
                                  {p.error
                                    ? "Collection failed"
                                    : date(p.checkedAt)}
                                </span>
                                {p.checkedAt &&
                                  now - Date.parse(p.checkedAt) >
                                    30 * 60_000 && (
                                    <span className="ops-warning ops-block">
                                      Stale snapshot
                                    </span>
                                  )}
                              </td>
                              <td>
                                <button
                                  className="quiet-button"
                                  disabled={busy}
                                  onClick={() =>
                                    run("refresh_project", { projectId: p.id })
                                  }
                                >
                                  <ArrowClockwiseIcon size={16} />
                                  Check
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {data.projects
                  .filter((p) => p.id === selected)
                  .map((p) => (
                    <ProjectDetail
                      key={p.id}
                      project={p}
                      busy={busy}
                      run={run}
                    />
                  ))}
                <p className="ops-footnote">
                  Rules compare adjacent snapshots no more than one hour apart.
                  A drop in USD reserve value does not establish a liquidity
                  withdrawal. Collection runs while the local runner or a
                  configured scheduler is active.
                </p>
              </>
            )}
            {tab === "inbox" && (
              <>
                <div className="ops-summary">
                  <span>
                    <strong>{counts}</strong> cases need review
                  </span>
                  <span>Rule crossings, with saved evidence</span>
                </div>
                {!data.cases.length ? (
                  <Empty>
                    <TrayIcon size={28} />
                    <h2>No cases yet</h2>
                    <p>
                      Cases appear when a configured threshold is crossed. No
                      cases does not mean a token is safe.
                    </p>
                  </Empty>
                ) : (
                  <div className="ops-split">
                    <div className="ops-list">
                      {data.cases.map((c) => (
                        <button
                          className={selected === c.id ? "is-selected" : ""}
                          key={c.id}
                          onClick={() => setSelected(c.id)}
                        >
                          <span className="ops-list-heading">
                            {
                              data.projects.find((p) => p.id === c.projectId)
                                ?.name
                            }
                            <span className="ops-pill">{c.status}</span>
                          </span>
                          <strong>{c.title}</strong>
                          <span className="ops-muted">
                            {c.change.toFixed(2)}% · {date(c.createdAt)}
                          </span>
                        </button>
                      ))}
                    </div>
                    {currentCase ? (
                      <CaseDetail
                        key={`${currentCase.id}:${currentCase.updatedAt}`}
                        item={currentCase}
                        data={data}
                        run={run}
                        busy={busy}
                      />
                    ) : (
                      <Empty>Select a case to inspect its evidence.</Empty>
                    )}
                  </div>
                )}
              </>
            )}
            {tab === "reports" && (
              <>
                <form
                  className="ops-inline-form"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const f = new FormData(event.currentTarget);
                    const report = await run<Report>("draft_report", {
                      projectId: f.get("projectId"),
                      title: f.get("title"),
                    });
                    if (report) setSelected(report.id);
                  }}
                >
                  <select name="projectId" aria-label="Report project" required>
                    <option value="">Choose project</option>
                    {data.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    name="title"
                    aria-label="Report title"
                    placeholder="Weekly market review"
                    maxLength={120}
                    required
                  />
                  <button
                    className="primary-button"
                    disabled={busy || !data.projects.length}
                  >
                    <PlusIcon size={17} />
                    Draft report
                  </button>
                </form>
                {!data.reports.length ? (
                  <Empty>
                    <FileTextIcon size={28} />
                    <h2>Your first report starts with observations</h2>
                    <p>
                      Generate a factual draft, add team context, then review
                      before publishing.
                    </p>
                  </Empty>
                ) : (
                  <div className="ops-split">
                    <div className="ops-list">
                      {data.reports.map((r) => (
                        <button
                          className={selected === r.id ? "is-selected" : ""}
                          key={r.id}
                          onClick={() => setSelected(r.id)}
                        >
                          <strong>{r.title}</strong>
                          <span className="ops-muted">
                            {
                              data.projects.find((p) => p.id === r.projectId)
                                ?.name
                            }
                          </span>
                          <span className="ops-pill">
                            {r.publishedAt
                              ? "Published"
                              : r.agent
                                ? "Agent draft"
                                : "Draft"}
                          </span>
                        </button>
                      ))}
                    </div>
                    {currentReport ? (
                      <ReportDetail
                        key={`${currentReport.id}:${currentReport.revision}:${currentReport.publishedAt}`}
                        report={currentReport}
                        busy={busy}
                        run={run}
                      />
                    ) : (
                      <Empty>Select a report to review.</Empty>
                    )}
                  </div>
                )}
              </>
            )}
            {tab === "agents" && (
              <>
                <div className="ops-card">
                  <h2>
                    <PlugsConnectedIcon size={19} />
                    Use your own AI
                  </h2>
                  <p>
                    Connect Claude Code or Codex. Your assistant can inspect
                    cases, fetch market context, save findings, and draft
                    reports. Publication stays with your team.
                  </p>
                  <div className="ops-tool-list">
                    {[
                      "list_cases",
                      "get_case_evidence",
                      "refresh_project",
                      "get_market_context",
                      "save_investigation",
                      "draft_report",
                    ].map((t) => (
                      <code key={t}>{t}</code>
                    ))}
                  </div>
                </div>
                {data.member.role === "owner" && (
                  <div className="ops-card">
                    <h2>Agent access</h2>
                    <form
                      className="ops-stack"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        const result = await run<{ token: string }>(
                          "create_agent",
                          {
                            name: f.get("name"),
                            projectIds: f.getAll("projectId"),
                          },
                        );
                        if (result) setNewToken(result.token);
                      }}
                    >
                      <Field label="Connection name">
                        <input
                          name="name"
                          placeholder="Team Claude"
                          maxLength={60}
                          required
                        />
                      </Field>
                      <fieldset>
                        <legend>Projects this agent can access</legend>
                        {data.projects.map((p) => (
                          <label className="ops-checkbox" key={p.id}>
                            <input
                              type="checkbox"
                              name="projectId"
                              value={p.id}
                            />
                            {p.name}
                          </label>
                        ))}
                      </fieldset>
                      <button
                        className="primary-button"
                        disabled={busy || !data.projects.length}
                      >
                        Create scoped key
                      </button>
                    </form>
                    {newToken && (
                      <div className="ops-token">
                        <strong>
                          Copy this key now. It is shown only once.
                        </strong>
                        <code>{newToken}</code>
                        <button
                          className="quiet-button"
                          onClick={() => {
                            navigator.clipboard
                              .writeText(newToken)
                              .then(() => setMessage("Agent key copied."))
                              .catch(() =>
                                setError(
                                  "Copy failed. Select and copy the key manually.",
                                ),
                              );
                          }}
                        >
                          Copy key
                        </button>
                        <button
                          className="quiet-button"
                          onClick={() => setNewToken("")}
                        >
                          Hide key
                        </button>
                      </div>
                    )}
                    {data.agents.map((a) => (
                      <div className="ops-key-row" key={a.id}>
                        <div>
                          {a.name}
                          <span className="ops-muted ops-block">
                            {a.projectIds.length} project(s) ·{" "}
                            {date(a.createdAt)}
                          </span>
                        </div>
                        <button
                          className="quiet-button"
                          disabled={busy}
                          onClick={() => run("revoke_agent", { keyId: a.id })}
                        >
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="ops-card">
                  <h2>Connect</h2>
                  <p>
                    Set <code>PROTEUS_AGENT_TOKEN</code> in your terminal to the
                    scoped key. Replace the URL with your Proteus deployment.
                  </p>
                  <pre>{`# Claude Code\nclaude mcp add --transport http proteus https://YOUR_HOST/api/mcp --header "Authorization: Bearer $PROTEUS_AGENT_TOKEN"\n\n# Codex\ncodex mcp add proteus --url https://YOUR_HOST/api/mcp --bearer-token-env-var PROTEUS_AGENT_TOKEN`}</pre>
                  <h2>Try this</h2>
                  <p className="ops-prompt">
                    Review open Proteus cases. Inspect the evidence and recent
                    market context. Save an investigation with observations,
                    hypotheses, unknowns, and follow-up steps. Draft a weekly
                    report for human approval.
                  </p>
                  <p className="ops-muted">
                    Monitoring runs without AI. Investigations run when you ask
                    your assistant; unattended AI execution is outside this
                    pilot.
                  </p>
                </div>
              </>
            )}
            {tab === "settings" && (
              <>
                <div className="ops-card">
                  <h2>Your account</h2>
                  <p className="ops-muted">
                    {data.member.name} · {data.member.role}
                  </p>
                  <form
                    className="ops-inline-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      if (await run("change_password", Object.fromEntries(f))) {
                        setData(null);
                        setAuth({ configured: true });
                        setMessage("");
                      }
                    }}
                  >
                    <input
                      type="password"
                      name="current"
                      autoComplete="current-password"
                      aria-label="Current password"
                      placeholder="Current password"
                      required
                      maxLength={128}
                    />
                    <input
                      type="password"
                      name="password"
                      autoComplete="new-password"
                      aria-label="New password"
                      placeholder="New password · 12+ characters"
                      minLength={12}
                      maxLength={128}
                      required
                    />
                    <button className="quiet-button" disabled={busy}>
                      Change password
                    </button>
                  </form>
                  <button
                    className="quiet-button"
                    onClick={async () => {
                      await api("/api/auth", { method: "DELETE" });
                      setData(null);
                      setAuth({ configured: true });
                    }}
                  >
                    Sign out
                  </button>
                </div>
                <div className="ops-card">
                  <h2>Team</h2>
                  {data.members.map((m) => (
                    <div className="ops-key-row" key={m.id}>
                      <span>{m.name}</span>
                      <span className="ops-muted">{m.role}</span>
                      {data.member.role === "owner" && m.role !== "owner" && (
                        <button
                          className="quiet-button"
                          disabled={busy}
                          onClick={() =>
                            run("remove_member", { memberId: m.id })
                          }
                        >
                          Remove access
                        </button>
                      )}
                    </div>
                  ))}
                  {data.member.role === "owner" && (
                    <form
                      className="ops-inline-form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const f = new FormData(form);
                        if (await run("add_member", Object.fromEntries(f))) {
                          form.reset();
                          setMessage(
                            "Member added. Share their credentials privately.",
                          );
                        }
                      }}
                    >
                      <input
                        name="name"
                        placeholder="Member name"
                        aria-label="Member name"
                        minLength={2}
                        maxLength={40}
                        required
                      />
                      <input
                        name="password"
                        type="password"
                        placeholder="Initial password · 12+ characters"
                        aria-label="Member password"
                        minLength={12}
                        maxLength={128}
                        required
                      />
                      <button className="primary-button" disabled={busy}>
                        Add member
                      </button>
                    </form>
                  )}
                </div>
                <div className="ops-card">
                  <h2>Monitoring</h2>
                  <MonitoringState monitoring={data.monitoring} now={now} />
                  <p>
                    Start the local runner in a separate terminal. It keeps
                    collecting with the browser closed while this app server and
                    your computer remain running.
                  </p>
                  <pre>npm run monitor:watch{`\n`}npm run monitor:stop</pre>
                  <p>
                    Configure your scheduler to call <code>GET /api/cron</code>{" "}
                    every 15 minutes with{" "}
                    <code>Authorization: Bearer CRON_SECRET</code>. Snapshots
                    are retained up to the latest 5,000 across this workspace.
                  </p>
                  <p className="ops-muted">
                    Storage: {data.storage}. Up to three projects and ten
                    members. This pilot has no payment or transaction-signing
                    functionality.
                  </p>
                </div>
                <div className="ops-card">
                  <h2>Activity</h2>
                  {data.audit.length ? (
                    data.audit.map((a) => (
                      <div className="ops-audit" key={a.id}>
                        <span>
                          {a.action}
                          <span className="ops-muted ops-block">{a.actor}</span>
                        </span>
                        <time className="ops-muted">{date(a.at)}</time>
                      </div>
                    ))
                  ) : (
                    <p>No activity recorded.</p>
                  )}
                </div>
              </>
            )}
            <footer className="ops-footer">
              <a href="https://www.coingecko.com/en/api">
                Data by CoinGecko API
              </a>
              <span>Observations, not guarantees.</span>
            </footer>
          </main>
        </div>
      )}
    </div>
  );
}
type Run = <T>(action: string, input: unknown) => Promise<T | undefined>;
function AddProject({
  busy,
  discover,
  add,
  cancel,
}: {
  busy: boolean;
  discover: (mint: string) => Promise<unknown>;
  add: (input: unknown) => Promise<void>;
  cancel: () => void;
}) {
  const [mint, setMint] = useState("");
  const [found, setFound] = useState<{
    name: string;
    symbol: string;
    pools: { address: string; name: string; reserve: number | null }[];
  } | null>(null);
  return (
    <section className="ops-card">
      <h2>Add project</h2>
      <form
        className="ops-inline-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await discover(mint);
          if (result) setFound(result as NonNullable<typeof found>);
        }}
      >
        <input
          aria-label="Solana token mint"
          placeholder="Solana token mint"
          value={mint}
          onChange={(e) => {
            setMint(e.target.value);
            setFound(null);
          }}
          required
        />
        <button className="quiet-button" disabled={busy}>
          Find pools
        </button>
        <button type="button" className="quiet-button" onClick={cancel}>
          Cancel
        </button>
      </form>
      {found && (
        <form
          className="ops-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            await add({
              mint,
              name: f.get("name"),
              pool: f.get("pool"),
              reserveThreshold: Number(f.get("reserveThreshold")),
              priceThreshold: Number(f.get("priceThreshold")),
            });
          }}
        >
          <div className="ops-form-grid">
            <Field label="Project name">
              <input
                name="name"
                defaultValue={found.name}
                maxLength={60}
                required
              />
            </Field>
            <Field label="Pool to monitor">
              <select name="pool">
                {found.pools.map((p) => (
                  <option value={p.address} key={p.address}>
                    {p.name} · {money(p.reserve)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Reserve value decline threshold · %">
              <input
                type="number"
                name="reserveThreshold"
                min={1}
                max={100}
                defaultValue={10}
                required
              />
            </Field>
            <Field label="Absolute price movement threshold · %">
              <input
                type="number"
                name="priceThreshold"
                min={1}
                max={100}
                defaultValue={5}
                required
              />
            </Field>
          </div>
          <button className="primary-button" disabled={busy}>
            Save and collect baseline
          </button>
        </form>
      )}
    </section>
  );
}
function ProjectDetail({
  project: p,
  busy,
  run,
}: {
  project: Project;
  busy: boolean;
  run: Run;
}) {
  return (
    <section className="ops-card">
      <h2>{p.name}</h2>
      <p className="ops-muted">Selected pool: {p.poolName}</p>
      <code className="ops-address">{p.pool}</code>
      {p.error && <p className="ops-error">{p.error}</p>}
      <form
        className="ops-inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run("update_rules", {
            projectId: p.id,
            reserveThreshold: Number(f.get("reserve")),
            priceThreshold: Number(f.get("price")),
          });
        }}
      >
        <Field label="Reserve decline · %">
          <input
            type="number"
            name="reserve"
            min={1}
            max={100}
            defaultValue={p.reserveThreshold}
            required
          />
        </Field>
        <Field label="Price movement · %">
          <input
            type="number"
            name="price"
            min={1}
            max={100}
            defaultValue={p.priceThreshold}
            required
          />
        </Field>
        <button className="quiet-button" disabled={busy}>
          Save rules
        </button>
      </form>
      <a className="quiet-button" href={`/explorer?mint=${p.mint}`}>
        Inspect data <ArrowUpRightIcon size={16} />
      </a>
    </section>
  );
}
function CaseDetail({
  item: c,
  data,
  busy,
  run,
}: {
  item: Case;
  data: Workspace;
  busy: boolean;
  run: Run;
}) {
  const [context, setContext] = useState("");
  const value = c.rule === "reserve" ? c.before.reserve : c.before.price;
  const next = c.rule === "reserve" ? c.after.reserve : c.after.price;
  const change = percent(value, next);
  return (
    <section className="ops-card ops-case">
      <div className="ops-case-heading">
        <span className="ops-pill">
          {c.rule === "reserve" ? "Reserve value" : "Price"}
        </span>
        <code>{c.id.slice(0, 8)}</code>
      </div>
      <h2>{c.title}</h2>
      <p className="ops-muted">
        {data.projects.find((p) => p.id === c.projectId)?.name} ·{" "}
        {date(c.createdAt)}
      </p>
      <div className="ops-evidence">
        <div>
          <span>Before</span>
          <strong>{money(value)}</strong>
          <time>{date(c.before.at)}</time>
        </div>
        <div>
          <span>After</span>
          <strong>{money(next)}</strong>
          <time>{date(c.after.at)}</time>
        </div>
        <div>
          <span>Change</span>
          <strong>{change?.toFixed(2)}%</strong>
          <span>Adjacent snapshots</span>
        </div>
      </div>
      <p className="ops-footnote">
        An observed change is not a causal explanation. USD reserve changes can
        reflect token prices, swaps, or liquidity movements.
      </p>
      <details>
        <summary>Source evidence</summary>
        <pre>
          {JSON.stringify({ before: c.before, after: c.after }, null, 2)}
        </pre>
      </details>
      <form
        className="ops-inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run("update_case", {
            caseId: c.id,
            status: f.get("status"),
            owner: f.get("owner"),
          });
        }}
      >
        <select name="status" aria-label="Case status" defaultValue={c.status}>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="resolved">Resolved</option>
        </select>
        <select name="owner" aria-label="Case owner" defaultValue={c.owner}>
          <option value="">Unassigned</option>
          {data.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <button className="quiet-button" disabled={busy}>
          Update case
        </button>
      </form>
      <h2>Investigation</h2>
      {c.notes.map((n) => (
        <div className="ops-note" key={n.id}>
          <span className="ops-muted">
            {n.author} · {n.agent ? "Agent finding · unreviewed" : "Team note"}{" "}
            · {date(n.at)}
          </span>
          <p>{n.body}</p>
        </div>
      ))}
      <form
        className="ops-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          await run("save_investigation", {
            caseId: c.id,
            body: f.get("body"),
          });
        }}
      >
        <textarea
          aria-label="Investigation note"
          name="body"
          placeholder="Add evidence, context, unknowns, and next steps…"
          rows={4}
          maxLength={12000}
          required
        />
        <div className="ops-actions">
          <button className="primary-button" disabled={busy}>
            Save note
          </button>
          <button
            type="button"
            className="quiet-button"
            disabled={busy}
            onClick={async () => {
              const result = await run("get_market_context", {
                projectId: c.projectId,
              });
              if (result) setContext(JSON.stringify(result, null, 2));
            }}
          >
            Fetch market context
          </button>
        </div>
      </form>
      {context && (
        <details open>
          <summary>Recent market context · sample</summary>
          <pre>{context}</pre>
        </details>
      )}
    </section>
  );
}
function ReportDetail({
  report: r,
  busy,
  run,
}: {
  report: Report;
  busy: boolean;
  run: Run;
}) {
  const [body, setBody] = useState(r.body);
  const [title, setTitle] = useState(r.title);
  const dirty = body !== r.body || title !== r.title;
  function download() {
    const url = URL.createObjectURL(
      new Blob(
        [
          `# ${r.title}\n\n${r.body}\n\nData by CoinGecko API — https://www.coingecko.com/en/api`,
        ],
        { type: "text/markdown" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `proteus-${r.id.slice(0, 8)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="ops-card">
      <div className="ops-case-heading">
        <span className="ops-pill">
          {r.publishedAt ? "Published" : "Needs human review"}
        </span>
        <span className="ops-muted">Revision {r.revision}</span>
      </div>
      {r.publishedAt ? (
        <>
          <h2>{r.title}</h2>
          <div className="report-body">{r.body}</div>
          <p className="ops-muted">
            Approved by {r.approvedBy} · {date(r.publishedAt)}
          </p>
          <a
            className="primary-button"
            href={`/reports/${r.id}`}
            target="_blank"
            rel="noreferrer"
          >
            Open public report <ArrowUpRightIcon size={16} />
          </a>
        </>
      ) : (
        <>
          <Field label="Title">
            <input
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Report body">
            <textarea
              rows={18}
              value={body}
              maxLength={12000}
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          <p className="ops-footnote">
            Review the facts and team context. Approval publishes this report at
            a public URL. Published versions cannot be edited.
          </p>
          <div className="ops-actions">
            <button
              className="quiet-button"
              disabled={busy || !dirty || !body.trim() || !title.trim()}
              onClick={() =>
                run("edit_report", {
                  reportId: r.id,
                  revision: r.revision,
                  title,
                  body,
                })
              }
            >
              Save changes
            </button>
            <button
              className="primary-button"
              disabled={busy || dirty}
              onClick={() =>
                run("publish_report", { reportId: r.id, revision: r.revision })
              }
            >
              <CheckCircleIcon size={17} />
              Approve and publish
            </button>
          </div>
        </>
      )}
      <button className="quiet-button ops-download" onClick={download}>
        Export Markdown
      </button>
    </section>
  );
}

function MonitoringState({
  monitoring,
  now,
}: {
  monitoring?: Monitoring;
  now: number;
}) {
  const status = monitoringStatus(monitoring, now);
  const runner = monitoring?.runner;
  const cycle = monitoring?.lastCycle;
  return (
    <section
      className={`ops-monitoring ops-monitoring-${status.tone}`}
      aria-label="Collection status"
    >
      <div>
        <span
          className={`status-dot ${status.tone === "ok" ? "" : "pending-dot"}`}
        />
        <strong>{status.label}</strong>
        {runner?.state === "running" && (
          <span className="ops-muted">Next check {date(runner.nextRunAt)}</span>
        )}
      </div>
      {cycle ? (
        <p>
          Last cycle {date(cycle.finishedAt)} · {cycle.collected} collected ·{" "}
          {cycle.skipped} recent · {cycle.failed} failed
          {cycle.busy ? ` · ${cycle.busy} busy` : ""}
        </p>
      ) : (
        <p>No background collection cycle recorded.</p>
      )}
      {runner?.error && <p className="ops-error">{runner.error}</p>}
      {cycle && cycle.failed > 0 && (
        <p className="ops-warning">
          Previous successful evidence is retained for failed checks.
        </p>
      )}
    </section>
  );
}
