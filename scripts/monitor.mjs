// Run every 15 minutes using your scheduler. No AI runtime is required.
const origin = process.env.PROTEUS_ORIGIN;
const secret = process.env.CRON_SECRET;
if (!origin || !secret) throw new Error("Set PROTEUS_ORIGIN and CRON_SECRET.");
const response = await fetch(new URL("/api/cron", origin), {
  headers: { Authorization: `Bearer ${secret}` },
  signal: AbortSignal.timeout(60_000),
});
if (!response.ok) throw new Error(`Monitoring failed: HTTP ${response.status}`);
console.log(await response.json());
