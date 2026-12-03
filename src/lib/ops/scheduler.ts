import { z } from "zod";
import { collectProject } from "./monitor";
import { HttpError } from "./auth";
import { mutate, readState } from "./store";
export const heartbeatSchema = z.object({
  id: z.string().uuid(),
  state: z.enum(["running", "stopped"]),
  nextRunAt: z.string().datetime(),
  intervalMs: z.number().int().min(1000).max(3600000),
  error: z.string().max(180).optional(),
});
export async function heartbeat(input: unknown) {
  const parsed = heartbeatSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(400, "Invalid runner heartbeat.");
  await mutate((s) => {
    s.monitoring ??= {};
    const previous = s.monitoring.runner;
    // An old process cannot overwrite a newer runner's live heartbeat or stop it.
    if (
      previous &&
      previous.id !== parsed.data.id &&
      previous.state === "running" &&
      Date.now() - Date.parse(previous.heartbeatAt) < 90_000
    )
      throw new HttpError(409, "Another monitoring runner is active.");
    s.monitoring.runner = {
      ...parsed.data,
      heartbeatAt: new Date().toISOString(),
    };
  });
}
export async function runCollectionCycle() {
  const id = crypto.randomUUID();
  const startedAt = new Date().toISOString();
  await mutate((s) => {
    s.monitoring ??= {};
    if (s.monitoring.lease && s.monitoring.lease.until > Date.now())
      throw new HttpError(409, "A collection cycle is already running.");
    s.monitoring.lease = { id, until: Date.now() + 180_000 };
  });
  const results: {
    projectId: string;
    status: "collected" | "recent" | "failed" | "busy";
  }[] = [];
  try {
    const state = await readState();
    for (const p of state.projects) {
      if (p.checkedAt && Date.now() - Date.parse(p.checkedAt) < 14 * 60_000) {
        results.push({ projectId: p.id, status: "recent" });
        continue;
      }
      try {
        await collectProject(
          { id: "scheduler", name: "Scheduler", role: "owner" },
          p.id,
          true,
        );
        results.push({ projectId: p.id, status: "collected" });
      } catch (error) {
        const status =
          error instanceof HttpError && error.status === 409
            ? "busy"
            : error instanceof HttpError && error.status === 429
              ? "recent"
              : "failed";
        results.push({ projectId: p.id, status });
      }
    }
    return { results };
  } finally {
    await mutate((s) => {
      if (s.monitoring?.lease?.id !== id) return;
      s.monitoring.lease = undefined;
      s.monitoring.lastCycle = {
        id,
        startedAt,
        finishedAt: new Date().toISOString(),
        collected: results.filter((r) => r.status === "collected").length,
        skipped: results.filter((r) => r.status === "recent").length,
        failed: results.filter((r) => r.status === "failed").length,
        busy: results.filter((r) => r.status === "busy").length,
      };
    });
  }
}
