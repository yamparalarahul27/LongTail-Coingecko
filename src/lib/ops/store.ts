import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import postgres from "postgres";
import type { State } from "./types";

const fresh = (): State => ({
  members: [],
  sessions: [],
  agents: [],
  projects: [],
  observations: [],
  cases: [],
  reports: [],
  audit: [],
  attempts: {},
});
type RecordRow = { revision: number; body: string };
const globals = globalThis as unknown as {
  proteusDb?: DatabaseSync;
  proteusSql?: ReturnType<typeof postgres>;
  proteusReady?: Promise<void>;
};
export function storageMode() {
  return process.env.DATABASE_URL ? "Postgres" : "Local SQLite";
}
function local() {
  if (process.env.VERCEL && !process.env.DATABASE_URL)
    throw new Error(
      "Set DATABASE_URL before deploying. Local SQLite requires persistent disk.",
    );
  if (!globals.proteusDb) {
    const path = resolve(process.env.PROTEUS_DB_PATH || ".data/proteus.sqlite");
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(path);
    db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS proteus_workspace (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, body TEXT NOT NULL)",
    );
    db.prepare("INSERT OR IGNORE INTO proteus_workspace VALUES (1,0,?)").run(
      JSON.stringify(fresh()),
    );
    globals.proteusDb = db;
  }
  return globals.proteusDb;
}
async function cloud() {
  const sql = (globals.proteusSql ??= postgres(process.env.DATABASE_URL!, {
    max: 3,
    prepare: false,
    connect_timeout: 10,
  }));
  await (globals.proteusReady ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS proteus_workspace (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, body TEXT NOT NULL)`;
    await sql`INSERT INTO proteus_workspace (id,revision,body) VALUES (1,0,${JSON.stringify(fresh())}) ON CONFLICT (id) DO NOTHING`;
  })().catch((error) => {
    globals.proteusReady = undefined;
    throw error;
  }));
  return sql;
}
async function readRow(): Promise<RecordRow> {
  if (process.env.DATABASE_URL) {
    const sql = await cloud();
    return (
      await sql<
        RecordRow[]
      >`SELECT revision, body FROM proteus_workspace WHERE id=1`
    )[0];
  }
  return local()
    .prepare("SELECT revision, body FROM proteus_workspace WHERE id=1")
    .get() as RecordRow;
}
export async function readState(): Promise<State> {
  return JSON.parse((await readRow()).body);
}
// Compare-and-swap prevents lost writes across browser, cron and MCP workers.
// Mutations are synchronous and may retry: keep side effects outside this callback.
export async function mutate<T>(fn: (state: State) => T): Promise<T> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const row = await readRow();
    const state: State = JSON.parse(row.body);
    const result = fn(state);
    const body = JSON.stringify(state);
    let updated: boolean;
    if (process.env.DATABASE_URL) {
      const sql = await cloud();
      const rows =
        await sql`UPDATE proteus_workspace SET body=${body}, revision=revision+1 WHERE id=1 AND revision=${row.revision} RETURNING id`;
      updated = rows.length === 1;
    } else
      updated =
        local()
          .prepare(
            "UPDATE proteus_workspace SET body=?,revision=revision+1 WHERE id=1 AND revision=?",
          )
          .run(body, row.revision).changes === 1;
    if (updated) return result;
  }
  throw new Error("Workspace is busy. Please retry.");
}
