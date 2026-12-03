export type Role = "owner" | "operator";
export type Member = {
  id: string;
  name: string;
  role: Role;
  passwordHash: string;
};
export type Project = {
  id: string;
  name: string;
  mint: string;
  symbol: string;
  pool: string;
  poolName: string;
  reserveThreshold: number;
  priceThreshold: number;
  createdAt: string;
  checkedAt?: string;
  error?: string;
  leaseUntil?: number;
};
export type Observation = {
  id: string;
  projectId: string;
  at: string;
  price: number | null;
  reserve: number | null;
  volume24h: number | null;
  buys24h: number | null;
  sells24h: number | null;
  sources: { endpoint: string; at: string; status: number }[];
};
export type Investigation = {
  id: string;
  author: string;
  agent: boolean;
  body: string;
  at: string;
};
export type Case = {
  id: string;
  projectId: string;
  rule: "reserve" | "price";
  title: string;
  status: "open" | "investigating" | "resolved";
  owner: string;
  createdAt: string;
  updatedAt: string;
  before: Observation;
  after: Observation;
  change: number;
  notes: Investigation[];
};
export type Report = {
  id: string;
  projectId: string;
  title: string;
  body: string;
  createdAt: string;
  createdBy: string;
  agent: boolean;
  revision: number;
  publishedAt?: string;
  approvedBy?: string;
  caseIds: string[];
  observationIds: string[];
  evidence: Observation[];
};
export type AgentKey = {
  id: string;
  name: string;
  hash: string;
  projectIds: string[];
  createdAt: string;
};
export type State = {
  monitoring?: Monitoring;
  members: Member[];
  sessions: { hash: string; memberId: string; expires: number }[];
  agents: AgentKey[];
  projects: Project[];
  observations: Observation[];
  cases: Case[];
  reports: Report[];
  audit: { id: string; at: string; actor: string; action: string }[];
  attempts: Record<string, { count: number; until: number }>;
};
export type Actor = {
  id: string;
  name: string;
  role: Role | "agent";
  projectIds?: string[];
};
export type Workspace = {
  monitoring?: Monitoring;
  member: Actor;
  members: Pick<Member, "id" | "name" | "role">[];
  agents: Omit<AgentKey, "hash">[];
  projects: Project[];
  observations: Observation[];
  cases: Case[];
  reports: Report[];
  audit: State["audit"];
  storage: string;
};

export type Monitoring = {
  runner?: {
    id: string;
    state: "running" | "stopped";
    heartbeatAt: string;
    nextRunAt: string;
    intervalMs: number;
    error?: string;
  };
  lease?: { id: string; until: number };
  lastCycle?: {
    id: string;
    startedAt: string;
    finishedAt: string;
    collected: number;
    skipped: number;
    failed: number;
    busy: number;
  };
};
