import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { mutate, readState } from "./store";
import type { Actor, State } from "./types";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const secret = () => randomBytes(32).toString("hex");
export function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function passwordMatches(password: string, encoded: string) {
  const [salt, digest] = encoded.split(":");
  return (
    !!salt &&
    !!digest &&
    timingSafeEqual(Buffer.from(digest, "hex"), scryptSync(password, salt, 64))
  );
}
export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const configured = process.env.PROTEUS_ORIGIN;
  if (process.env.NODE_ENV === "production" && !configured)
    throw new HttpError(503, "Configure PROTEUS_ORIGIN for production.");
  const allowed = configured
    ? new URL(configured).origin
    : new URL(request.url).origin;
  if (origin && origin !== allowed)
    throw new HttpError(403, "Origin not allowed.");
  if (!origin && request.headers.get("sec-fetch-site") === "cross-site")
    throw new HttpError(403, "Origin not allowed.");
}
export async function bootstrap() {
  const password = process.env.PROTEUS_OWNER_PASSWORD;
  if (!password || password.length < 12) return false;
  const current = await readState();
  if (!current.members.length) {
    const encoded = passwordHash(password);
    await mutate((s) => {
      if (!s.members.length)
        s.members.push({
          id: "owner",
          name: "Owner",
          role: "owner",
          passwordHash: encoded,
        });
    });
  }
  return true;
}
export async function actorFor(
  request: Request,
  agents = false,
): Promise<Actor> {
  const state = await readState();
  const bearer = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (bearer && agents) {
    const key = state.agents.find((k) => k.hash === hash(bearer));
    if (key)
      return {
        id: key.id,
        name: key.name,
        role: "agent",
        projectIds: key.projectIds,
      };
  }
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("proteus_session="))
    ?.slice(16);
  const session =
    cookie &&
    state.sessions.find(
      (s) => s.hash === hash(cookie) && s.expires > Date.now(),
    );
  const member =
    session && state.members.find((m) => m.id === session.memberId);
  if (!member || (agents && !bearer))
    throw new HttpError(401, "Sign in to Proteus.");
  return { id: member.id, name: member.name, role: member.role };
}
export function requireHuman(actor: Actor) {
  if (actor.role === "agent")
    throw new HttpError(403, "A signed-in person must perform this action.");
}
export function requireOwner(actor: Actor) {
  if (actor.role !== "owner")
    throw new HttpError(403, "Only the workspace owner can do this.");
}
export function projectAccess(actor: Actor, projectId: string) {
  if (actor.role === "agent" && !actor.projectIds?.includes(projectId))
    throw new HttpError(403, "This agent cannot access that project.");
}
export function audit(state: State, actor: Actor | string, action: string) {
  state.audit.unshift({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    actor: typeof actor === "string" ? actor : actor.name,
    action,
  });
  state.audit = state.audit.slice(0, 500);
}
export function errorResponse(error: unknown) {
  const status = error instanceof HttpError ? error.status : 500;
  return Response.json(
    {
      error:
        error instanceof HttpError
          ? error.message
          : "Request failed. Check server configuration and try again.",
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
