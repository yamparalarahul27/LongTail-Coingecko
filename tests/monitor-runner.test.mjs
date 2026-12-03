import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, access, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { once } from "node:events";

test(
  "runner collects without a browser, recovers from errors, rejects duplicates and stops gracefully",
  { timeout: 15000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "proteus-runner-test-"));
    let cycles = 0;
    const heartbeats = [];
    const server = createServer(async (request, response) => {
      if (request.headers.authorization !== "Bearer local-test-secret") {
        response.writeHead(401).end();
        return;
      }
      if (request.method === "POST") {
        let body = "";
        for await (const chunk of request) body += chunk;
        heartbeats.push(JSON.parse(body));
        response.setHeader("Content-Type", "application/json");
        response.end('{"ok":true}');
        return;
      }
      cycles++;
      if (cycles === 1) {
        response.writeHead(503).end();
        return;
      }
      response.setHeader("Content-Type", "application/json");
      response.end('{"results":[{"projectId":"test","status":"recent"}]}');
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const env = {
      ...process.env,
      PROTEUS_ORIGIN: `http://127.0.0.1:${server.address().port}`,
      CRON_SECRET: "local-test-secret",
      PROTEUS_RUNNER_LOCK: join(dir, "runner.pid"),
    };
    const script = resolve("scripts/monitor.mjs");
    const runner = spawn(
      process.execPath,
      [script, "--watch", "--interval-seconds=1"],
      { env, stdio: ["ignore", "pipe", "pipe"] },
    );
    let output = "";
    runner.stdout.on("data", (d) => {
      output += d;
    });
    runner.stderr.on("data", (d) => {
      output += d;
    });
    const exited = once(runner, "exit");
    try {
      const deadline = Date.now() + 8000;
      while (
        (cycles < 3 ||
          !heartbeats.some((h) => h.state === "running" && !h.error)) &&
        Date.now() < deadline
      )
        await new Promise((r) => setTimeout(r, 50));
      assert.ok(
        cycles >= 3,
        "At least three cycles should happen without any browser",
      );
      assert.ok(
        heartbeats.some((h) => h.error),
        "Failure must be surfaced",
      );
      assert.ok(
        heartbeats.at(-1).error === undefined,
        "A successful cycle clears the error",
      );
      const lock = await readFile(env.PROTEUS_RUNNER_LOCK, "utf8");
      const duplicate = spawn(process.execPath, [script, "--watch"], {
        env,
        stdio: "ignore",
      });
      assert.equal(
        (await once(duplicate, "exit"))[0],
        1,
        "Duplicate runner must fail",
      );
      assert.equal(
        await readFile(env.PROTEUS_RUNNER_LOCK, "utf8"),
        lock,
        "Duplicate must not alter active lock",
      );
      const stop = spawn(process.execPath, [script, "--stop"], {
        env,
        stdio: "ignore",
      });
      assert.equal((await once(stop, "exit"))[0], 0);
      assert.equal((await exited)[0], 0);
      assert.equal(heartbeats.at(-1).state, "stopped");
      await assert.rejects(access(env.PROTEUS_RUNNER_LOCK));
      assert.ok(
        !output.includes(env.CRON_SECRET),
        "Logs must not disclose credentials",
      );
    } finally {
      runner.kill("SIGTERM");
      server.close();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
