import type { Monitoring } from "./types";
export function monitoringStatus(
  monitoring: Monitoring | undefined,
  now: number,
) {
  const runner = monitoring?.runner;
  if (runner?.state === "stopped")
    return { label: "Local runner stopped", tone: "muted" };
  if (!runner) return { label: "No local runner connected", tone: "muted" };
  if (now - Date.parse(runner.heartbeatAt) > 90_000)
    return { label: "Local runner not responding", tone: "warning" };
  if (runner.error)
    return { label: "Local runner needs attention", tone: "warning" };
  return { label: "Local runner active", tone: "ok" };
}
