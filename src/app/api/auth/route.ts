import {
  actorFor,
  bootstrap,
  checkOrigin,
  errorResponse,
  hash,
  HttpError,
  passwordMatches,
  secret,
  audit,
} from "@/lib/ops/auth";
import { mutate, readState } from "@/lib/ops/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const configured = await bootstrap();
    if (!configured) return Response.json({ configured: false });
    try {
      return Response.json(
        { configured: true, member: await actorFor(request) },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {
      return Response.json({ configured: true, member: null });
    }
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    if (!(await bootstrap()))
      throw new HttpError(
        503,
        "Set PROTEUS_OWNER_PASSWORD to at least 12 characters in the server environment.",
      );
    const body = await request.json();
    if (
      typeof body.name !== "string" ||
      typeof body.password !== "string" ||
      body.password.length > 128
    )
      throw new HttpError(400, "Enter your name and password.");
    const bucket = "login";
    await mutate((s) => {
      const old = s.attempts[bucket];
      if (old && old.until > Date.now() && old.count >= 20)
        throw new HttpError(
          429,
          "Too many sign-in attempts. Try again in 15 minutes.",
        );
      s.attempts[bucket] = {
        count: old && old.until > Date.now() ? old.count + 1 : 1,
        until:
          old && old.until > Date.now() ? old.until : Date.now() + 15 * 60_000,
      };
    });
    const state = await readState();
    const member = state.members.find(
      (m) => m.name.toLowerCase() === body.name.trim().toLowerCase(),
    );
    // Run the same expensive hash even when the name does not exist.
    const encoded = member?.passwordHash || state.members[0].passwordHash;
    const matched = passwordMatches(body.password, encoded);
    if (!member || !matched)
      throw new HttpError(401, "Name or password is incorrect.");
    const token = secret();
    await mutate((s) => {
      s.sessions = s.sessions.filter((s) => s.expires > Date.now()).slice(-99);
      s.sessions.push({
        hash: hash(token),
        memberId: member.id,
        expires: Date.now() + 7 * 86400_000,
      });
      audit(s, member.name, "Signed in");
    });
    return Response.json(
      { ok: true },
      {
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": `proteus_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
        },
      },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
export async function DELETE(request: Request) {
  try {
    checkOrigin(request);
    await actorFor(request);
    const token = request.headers
      .get("cookie")
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("proteus_session="))
      ?.slice(16);
    await mutate((s) => {
      s.sessions = s.sessions.filter((x) => x.hash !== hash(token || ""));
    });
    return Response.json(
      { ok: true },
      {
        headers: {
          "Set-Cookie":
            "proteus_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0",
        },
      },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
