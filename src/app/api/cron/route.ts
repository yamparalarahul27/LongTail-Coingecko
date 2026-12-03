import { timingSafeEqual } from "node:crypto";
import { heartbeat, runCollectionCycle } from "@/lib/ops/scheduler";
import { errorResponse, HttpError } from "@/lib/ops/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
function authorize(request: Request) {
  const expected = process.env.CRON_SECRET;
  const received = request.headers
    .get("authorization")
    ?.replace(/^Bearer /, "");
  if (
    !expected ||
    !received ||
    Buffer.byteLength(expected) !== Buffer.byteLength(received) ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(received))
  )
    throw new HttpError(401, "Unauthorized");
}
export async function GET(request: Request) {
  try {
    authorize(request);
    return Response.json(await runCollectionCycle(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: Request) {
  try {
    authorize(request);
    const raw = await request.text();
    if (raw.length > 2000) throw new HttpError(413, "Heartbeat too large.");
    await heartbeat(JSON.parse(raw));
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
