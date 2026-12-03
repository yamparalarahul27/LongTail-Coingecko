import type { Case, Observation, Project, State } from "./types";
export function percent(before: number | null, after: number | null) {
  return before !== null && after !== null && before > 0
    ? ((after - before) / before) * 100
    : null;
}
export function detectCases(
  project: Project,
  before: Observation,
  after: Observation,
  existing: Case[],
): Case[] {
  const cases: Case[] = [];
  for (const rule of ["reserve", "price"] as const) {
    const change = percent(before[rule], after[rule]);
    const crossed =
      change !== null &&
      (rule === "reserve"
        ? change <= -project.reserveThreshold
        : Math.abs(change) >= project.priceThreshold);
    if (
      !crossed ||
      existing.some(
        (c) =>
          c.projectId === project.id &&
          c.rule === rule &&
          c.status !== "resolved",
      )
    )
      continue;
    cases.push({
      id: crypto.randomUUID(),
      projectId: project.id,
      rule,
      title:
        rule === "reserve"
          ? "Pool reserve value decreased"
          : "Token price moved",
      status: "open",
      owner: "",
      createdAt: after.at,
      updatedAt: after.at,
      before,
      after,
      change: change!,
      notes: [],
    });
  }
  return cases;
}
export function acceptObservation(
  state: State,
  projectId: string,
  observation: Observation,
) {
  const project = state.projects.find((p) => p.id === projectId)!;
  // Compare the same selected pool against the immediately previous observation.
  const previous = state.observations.find((o) => o.projectId === projectId);
  const recent =
    previous &&
    Date.parse(observation.at) - Date.parse(previous.at) <= 60 * 60_000;
  if (previous && recent)
    state.cases.unshift(
      ...detectCases(project, previous, observation, state.cases),
    );
  state.observations.unshift(observation);
  state.observations = state.observations.slice(0, 5000);
  project.checkedAt = observation.at;
  project.error = undefined;
  project.leaseUntil = undefined;
}
