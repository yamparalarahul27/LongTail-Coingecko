import {
  actorFor,
  checkOrigin,
  errorResponse,
  HttpError,
} from "@/lib/ops/auth";
import { execute, workspace } from "@/lib/ops/actions";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    return Response.json(await workspace(await actorFor(request)), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const actor = await actorFor(request);
    const raw = await request.text();
    if (raw.length > 20000) throw new HttpError(413, "Request too large.");
    const body = JSON.parse(raw);
    return Response.json(await execute(actor, body.action, body.input), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
