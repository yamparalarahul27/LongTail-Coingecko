// Browser-independent local collector. AI is never invoked by this process.
import { mkdir, open, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
const origin = process.env.PROTEUS_ORIGIN;
const secret = process.env.CRON_SECRET;
const lockPath = resolve(
  process.env.PROTEUS_RUNNER_LOCK || ".data/monitor.pid",
);
const stopPath = `${lockPath}.stop`;
const args = process.argv.slice(2);
if (args.includes("--stop")) {
  try {
    const lock = JSON.parse(await readFile(lockPath, "utf8"));
    await writeFile(stopPath, lock.id, { mode: 0o600 });
    console.log(
      "Stop requested. The runner will finish its current check and exit.",
    );
  } catch (error) {
    if (error.code === "ENOENT") console.log("No local runner found.");
    else throw error;
  }
} else {
  if (!origin || !secret)
    throw new Error("Set PROTEUS_ORIGIN and CRON_SECRET.");
  const headers = {
    Authorization: `Bearer ${secret}`,
    "Content-Type": "application/json",
  };
  async function request(method, body) {
    const response = await fetch(new URL("/api/cron", origin), {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(method === "POST" ? 10_000 : 125_000),
    });
    if (!response.ok)
      throw Object.assign(
        new Error(`Monitoring ${method} failed: HTTP ${response.status}`),
        { status: response.status },
      );
    return response.json();
  }
  if (!args.includes("--watch")) console.log(await request("GET"));
  else {
    const secondsArg = args.find((arg) =>
      arg.startsWith("--interval-seconds="),
    );
    const intervalMs = secondsArg
      ? Number(secondsArg.split("=")[1]) * 1000
      : 15 * 60_000;
    if (
      !Number.isInteger(intervalMs) ||
      intervalMs < 1000 ||
      intervalMs > 3600000
    )
      throw new Error(
        "Interval must be 1–3600 seconds. Use 900 for normal monitoring.",
      );
    const id = randomUUID();
    await mkdir(dirname(lockPath), { recursive: true, mode: 0o700 });
    try {
      const file = await open(lockPath, "wx", 0o600);
      await file.writeFile(
        JSON.stringify({
          id,
          pid: process.pid,
          origin,
          startedAt: new Date().toISOString(),
        }),
      );
      await file.close();
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const previous = JSON.parse(await readFile(lockPath, "utf8"));
      let alive = true;
      try {
        process.kill(previous.pid, 0);
      } catch (e) {
        if (e.code === "ESRCH") alive = false;
      }
      if (alive)
        throw new Error(
          "A runner lock already exists. Use npm run monitor:stop first.",
        );
      await unlink(lockPath);
      console.log(
        "Removed a stale runner lock. Run the command again to start.",
      );
      process.exitCode = 1;
    }
    if (!process.exitCode) {
      let stopping = false,
        nextRunAt = Date.now(),
        heartbeatAt = 0,
        lastError;
      process.on("SIGINT", () => {
        stopping = true;
      });
      process.on("SIGTERM", () => {
        stopping = true;
      });
      const beat = (state) =>
        request("POST", {
          id,
          state,
          nextRunAt: new Date(nextRunAt).toISOString(),
          intervalMs,
          ...(lastError ? { error: lastError } : {}),
        });
      async function sendHeartbeat() {
        try {
          await beat("running");
        } catch (error) {
          if (error.status && error.status < 500) throw error;
          lastError = "App server is unreachable; retrying within one minute.";
          console.error(lastError);
          nextRunAt = Math.min(nextRunAt, Date.now() + 60_000);
        }
        heartbeatAt = Date.now();
      }
      try {
        await sendHeartbeat();
        console.log(
          `Proteus monitoring ${origin} every ${intervalMs / 1000}s. PID ${process.pid}.`,
        );
        while (!stopping) {
          try {
            if ((await readFile(stopPath, "utf8")) === id) stopping = true;
          } catch (e) {
            if (e.code !== "ENOENT") throw e;
          }
          if (stopping) break;
          if (Date.now() >= nextRunAt) {
            let retrySoon = false;
            try {
              const result = await request("GET");
              const failed = result.results.filter(
                (r) => r.status === "failed",
              ).length;
              lastError = failed
                ? `${failed} project check(s) failed; previous evidence retained.`
                : undefined;
              console.log(
                JSON.stringify({ at: new Date().toISOString(), ...result }),
              );
            } catch (error) {
              lastError = error.message.replaceAll(secret, "[redacted]");
              retrySoon = true;
              console.error(lastError);
            }
            // Schedule from completion; never overlap or catch up in a burst after sleep.
            nextRunAt =
              Date.now() +
              (retrySoon ? Math.min(intervalMs, 60_000) : intervalMs);
            await sendHeartbeat();
          } else if (Date.now() - heartbeatAt >= 30_000) {
            await sendHeartbeat();
          }
          await new Promise((resolve) =>
            setTimeout(
              resolve,
              Math.min(1000, Math.max(1, nextRunAt - Date.now())),
            ),
          );
        }
      } catch (error) {
        lastError = error.message.replaceAll(secret, "[redacted]");
        console.error(lastError);
        process.exitCode = 1;
      } finally {
        await beat("stopped").catch(() => {});
        try {
          if (JSON.parse(await readFile(lockPath, "utf8")).id === id)
            await unlink(lockPath);
        } catch {}
        try {
          if ((await readFile(stopPath, "utf8")) === id) await unlink(stopPath);
        } catch {}
        console.log("Local monitoring stopped.");
      }
    }
  }
}
