import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { detectCases, percent } from "../src/lib/ops/rules";
import type { Observation, Project } from "../src/lib/ops/types";
import { mutate, readState } from "../src/lib/ops/store";
import {
  actorFor,
  checkOrigin,
  hash,
  HttpError,
  passwordHash,
  passwordMatches,
} from "../src/lib/ops/auth";
import { caseEvidence, execute } from "../src/lib/ops/actions";
const dir = mkdtempSync(join(tmpdir(), "proteus-test-"));
process.env.PROTEUS_DB_PATH = join(dir, "test.sqlite");
delete process.env.DATABASE_URL;
const project: Project = {
  id: crypto.randomUUID(),
  name: "Test fixture",
  mint: "So11111111111111111111111111111111111111112",
  symbol: "SOL",
  pool: "pool",
  poolName: "Test pool",
  reserveThreshold: 10,
  priceThreshold: 5,
  createdAt: new Date().toISOString(),
};
const observation = (
  reserve: number | null,
  price: number | null,
  at: string,
): Observation => ({
  id: crypto.randomUUID(),
  projectId: project.id,
  at,
  reserve,
  price,
  volume24h: null,
  buys24h: null,
  sells24h: null,
  sources: [],
});
const before = observation(
  100,
  100,
  new Date(Date.now() - 900000).toISOString(),
);
const after = observation(85, 106, new Date().toISOString());
const owner = { id: "owner", name: "Owner", role: "owner" as const };
const agent = {
  id: "agent",
  name: "Test agent",
  role: "agent" as const,
  projectIds: [project.id],
};
test("threshold detection handles declines, absolute price moves, missing values and deduplication", () => {
  const cases = detectCases(project, before, after, []);
  assert.equal(cases.length, 2);
  assert.equal(cases[0].change, -15);
  assert.equal(detectCases(project, before, after, cases).length, 0);
  assert.equal(
    detectCases(
      project,
      before,
      after,
      cases.map((c) => ({ ...c, status: "resolved" })),
    ).length,
    2,
  );
  assert.equal(
    detectCases(project, before, observation(110, 99, after.at), []).length,
    0,
  );
  assert.equal(
    detectCases(project, before, observation(null, null, after.at), []).length,
    0,
  );
  assert.equal(percent(0, 100), null);
});
test("collection gaps do not become threshold cases", async () => {
  const { acceptObservation } = await import("../src/lib/ops/rules");
  const state = {
    members: [],
    sessions: [],
    agents: [],
    projects: [{ ...project }],
    observations: [before],
    cases: [],
    reports: [],
    audit: [],
    attempts: {},
  };
  acceptObservation(state, project.id, {
    ...after,
    at: new Date(Date.parse(before.at) + 2 * 3600000).toISOString(),
  });
  assert.equal(state.cases.length, 0);
  assert.equal(state.observations.length, 2);
});
test("persistent writes, scoped tools and publication controls", async () => {
  const c = detectCases(project, before, after, [])[0];
  await mutate((s) => {
    s.projects.push(project);
    s.observations.push(after, before);
    s.cases.push(c);
  });
  await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      mutate((s) => {
        s.audit.push({
          id: String(i),
          at: after.at,
          actor: "test",
          action: "concurrent",
        });
      }),
    ),
  );
  assert.equal((await readState()).audit.length, 8);
  await assert.rejects(
    caseEvidence({ ...agent, projectIds: [] }, c.id),
    (e: unknown) => e instanceof HttpError && e.status === 403,
  );
  await execute(agent, "save_investigation", {
    caseId: c.id,
    body: "Test evidence finding; no causal claim.",
  });
  assert.equal((await readState()).cases[0].notes[0].agent, true);
  await assert.rejects(
    execute(agent, "update_rules", {
      projectId: project.id,
      reserveThreshold: 1,
      priceThreshold: 1,
    }),
  );
  const draft = (await execute(agent, "draft_report", {
    projectId: project.id,
    title: "Test draft",
  })) as { id: string; revision: number };
  await assert.rejects(
    execute(agent, "publish_report", { reportId: draft.id, revision: 1 }),
  );
  await execute(owner, "edit_report", {
    reportId: draft.id,
    revision: 1,
    title: "Reviewed",
    body: "Reviewed test fixture.",
  });
  await assert.rejects(
    execute(owner, "publish_report", { reportId: draft.id, revision: 1 }),
  );
  await execute(owner, "publish_report", { reportId: draft.id, revision: 2 });
  assert.equal((await readState()).reports[0].approvedBy, "Owner");
  await assert.rejects(
    execute(owner, "edit_report", {
      reportId: draft.id,
      revision: 2,
      title: "Change",
      body: "Change",
    }),
  );
});
test("agent credentials are revocable and browser origins are checked", async () => {
  await mutate((s) => {
    s.agents.push({
      id: crypto.randomUUID(),
      name: "Test key",
      hash: hash("test-secret"),
      projectIds: [project.id],
      createdAt: after.at,
    });
  });
  const request = new Request("http://localhost:3001/api/mcp", {
    headers: { authorization: "Bearer test-secret" },
  });
  assert.equal((await actorFor(request, true)).role, "agent");
  await mutate((s) => {
    s.agents = [];
  });
  await assert.rejects(actorFor(request, true));
  assert.throws(() =>
    checkOrigin(
      new Request("http://localhost:3001/api/ops", {
        headers: { origin: "https://attacker.invalid" },
      }),
    ),
  );
  const encoded = passwordHash("sufficient-password");
  assert.equal(passwordMatches("sufficient-password", encoded), true);
  assert.equal(passwordMatches("wrong", encoded), false);
});
test.after(() => rmSync(dir, { recursive: true, force: true }));

test("failed provider collection retains successful evidence and releases its lease", async () => {
  const { collectProject } = await import("../src/lib/ops/monitor");
  const original = globalThis.fetch;
  const key = process.env.COINGECKO_API_KEY;
  process.env.COINGECKO_API_KEY = "test-provider-key";
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: "Test provider unavailable" }), {
      status: 503,
    });
  try {
    const previous = (await readState()).observations;
    await mutate((s) => {
      const p = s.projects.find((p) => p.id === project.id)!;
      p.checkedAt = new Date(Date.now() - 20 * 60000).toISOString();
    });
    const checkedAt = (await readState()).projects[0].checkedAt;
    await assert.rejects(collectProject(owner, project.id, true));
    const state = await readState();
    assert.deepEqual(state.observations, previous);
    assert.equal(state.projects[0].checkedAt, checkedAt);
    assert.equal(state.projects[0].leaseUntil, undefined);
    assert.ok(state.projects[0].error);
  } finally {
    globalThis.fetch = original;
    if (key === undefined) delete process.env.COINGECKO_API_KEY;
    else process.env.COINGECKO_API_KEY = key;
  }
});
test("runner liveness uses heartbeat age and a stopped process cannot appear active", async () => {
  const { monitoringStatus } = await import("../src/lib/ops/monitoring-status");
  const now = Date.now();
  const runner = {
    id: crypto.randomUUID(),
    state: "running" as const,
    heartbeatAt: new Date(now).toISOString(),
    nextRunAt: new Date(now + 900000).toISOString(),
    intervalMs: 900000,
  };
  assert.equal(monitoringStatus({ runner }, now).tone, "ok");
  assert.equal(monitoringStatus({ runner }, now + 91000).tone, "warning");
  assert.equal(
    monitoringStatus({ runner: { ...runner, state: "stopped" } }, now).label,
    "Local runner stopped",
  );
});
test("heartbeat ownership and cycle leases reject competing runners", async () => {
  const { heartbeat, runCollectionCycle } =
    await import("../src/lib/ops/scheduler");
  const runner = {
    id: crypto.randomUUID(),
    state: "running",
    nextRunAt: new Date(Date.now() + 900000).toISOString(),
    intervalMs: 900000,
  };
  await heartbeat(runner);
  await assert.rejects(
    heartbeat({ ...runner, id: crypto.randomUUID() }),
    (e: unknown) => e instanceof HttpError && e.status === 409,
  );
  await mutate((s) => {
    s.monitoring!.lease = {
      id: crypto.randomUUID(),
      until: Date.now() + 60000,
    };
  });
  await assert.rejects(
    runCollectionCycle(),
    (e: unknown) => e instanceof HttpError && e.status === 409,
  );
  await heartbeat({ ...runner, state: "stopped" });
});
