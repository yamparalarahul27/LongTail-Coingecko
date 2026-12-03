import { timingSafeEqual } from "node:crypto";
import { collectProject } from "@/lib/ops/monitor";
import { readState } from "@/lib/ops/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const received = request.headers
    .get("authorization")
    ?.replace(/^Bearer /, "");
  if (
    !expected ||
    !received ||
    expected.length !== received.length ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(received))
  )
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const state = await readState();
  const results = [];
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
    } catch {
      results.push({ projectId: p.id, status: "failed_or_busy" });
    }
  }
  return Response.json(
    { results },
    { headers: { "Cache-Control": "no-store" } },
  );
}
