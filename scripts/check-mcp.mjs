// Integration check against a running local pilot. Does not spend CoinGecko credits.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import assert from "node:assert/strict";
const origin = process.env.PROTEUS_ORIGIN || "http://127.0.0.1:3001";
const password = process.env.PROTEUS_OWNER_PASSWORD;
if (!password) throw new Error("Set PROTEUS_OWNER_PASSWORD.");
const login = await fetch(`${origin}/api/auth`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: origin },
  body: JSON.stringify({ name: "Owner", password }),
});
assert.equal(login.status, 200, "Owner login must succeed");
const cookie = login.headers.get("set-cookie").split(";")[0];
const headers = {
  "Content-Type": "application/json",
  Cookie: cookie,
  Origin: origin,
};
const state = await (await fetch(`${origin}/api/ops`, { headers })).json();
assert.ok(state.projects.length, "Add a real project in the UI first");
const post = async (action, input) => {
  const r = await fetch(`${origin}/api/ops`, {
    method: "POST",
    headers,
    body: JSON.stringify({ action, input }),
  });
  assert.ok(r.ok, `Action failed: ${action}, HTTP ${r.status}`);
  return r.json();
};
const key = await post("create_agent", {
  name: "Temporary MCP validation",
  projectIds: [state.projects[0].id],
});
const client = new Client({
  name: "proteus-integration-check",
  version: "0.1.0",
});
try {
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${origin}/api/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${key.token}` } },
    }),
  );
  const { tools } = await client.listTools();
  assert.equal(tools.length, 6);
  assert.ok(!tools.some((t) => t.name === "publish_report"));
  const result = await client.callTool({
    name: "list_cases",
    arguments: { status: "all" },
  });
  assert.ok(!result.isError);
  const payload = JSON.parse(result.content[0].text);
  assert.equal(payload.projects.length, 1);
  const missing = await client.callTool({
    name: "get_case_evidence",
    arguments: { caseId: crypto.randomUUID() },
  });
  assert.equal(missing.isError, true);
  const wrongScope = await client.callTool({
    name: "refresh_project",
    arguments: { projectId: crypto.randomUUID() },
  });
  assert.equal(wrongScope.isError, true);
  await post("revoke_agent", { keyId: key.id });
  await assert.rejects(client.listTools());
  const forbidden = await fetch(`${origin}/api/mcp`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key.token}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 99, method: "tools/list" }),
  });
  assert.equal(forbidden.status, 401);
  const unauthorized = await fetch(`${origin}/api/ops`);
  assert.equal(unauthorized.status, 401);
  console.log(
    "PASS: MCP initialization, six tools, project scope, error results, no publication tool, revocation, and unauthenticated access.",
  );
} finally {
  await client.close();
  await post("revoke_agent", { keyId: key.id });
}
