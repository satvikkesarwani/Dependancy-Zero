import { index, int, json, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const securityProjects = mysqlTable("securityProjects", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id),
  name: varchar("name", { length: 160 }).notNull(),
  repositoryUrl: varchar("repositoryUrl", { length: 500 }).notNull(),
  defaultBranch: varchar("defaultBranch", { length: 160 }).notNull().default("main"),
  ecosystem: varchar("ecosystem", { length: 32 }).notNull().default("npm"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [uniqueIndex("securityProjects_owner_repo_unique").on(table.ownerId, table.repositoryUrl)]);

export const scans = mysqlTable("scans", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull().references(() => securityProjects.id),
  idempotencyKey: varchar("idempotencyKey", { length: 128 }).notNull(),
  sourceType: mysqlEnum("sourceType", ["GITHUB_URL", "FIXTURE_ZIP"]).notNull(),
  sourceUrl: varchar("sourceUrl", { length: 500 }),
  commitSha: varchar("commitSha", { length: 80 }).notNull(),
  status: mysqlEnum("status", ["QUEUED", "RUNNING", "SUCCEEDED", "FAILED"]).notNull().default("QUEUED"),
  summaryJson: json("summaryJson"),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("scans_project_idempotency_unique").on(table.projectId, table.idempotencyKey), index("scans_project_created_idx").on(table.projectId, table.createdAt)]);

export const packages = mysqlTable("packages", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull().references(() => securityProjects.id),
  name: varchar("name", { length: 255 }).notNull(),
  version: varchar("version", { length: 120 }).notNull(),
  source: varchar("source", { length: 64 }).notNull(),
  license: varchar("license", { length: 160 }),
  isDirect: int("isDirect").notNull().default(0),
  quarantineStatus: mysqlEnum("quarantineStatus", ["CLEAR", "QUARANTINED", "REVIEW"]).notNull().default("CLEAR"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("packages_project_name_version_unique").on(table.projectId, table.name, table.version), index("packages_project_name_idx").on(table.projectId, table.name)]);

export const dependencyEdges = mysqlTable("dependencyEdges", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull().references(() => securityProjects.id),
  fromPackageId: int("fromPackageId").references(() => packages.id),
  toPackageId: int("toPackageId").notNull().references(() => packages.id),
  pathToRoot: text("pathToRoot").notNull(),
  depth: int("depth").notNull(),
  isDirect: int("isDirect").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("dependencyEdges_project_to_idx").on(table.projectId, table.toPackageId)]);

export const advisories = mysqlTable("advisories", {
  id: int("id").autoincrement().primaryKey(),
  externalId: varchar("externalId", { length: 160 }).notNull().unique(),
  title: varchar("title", { length: 500 }).notNull(),
  severity: varchar("severity", { length: 32 }).notNull(),
  affectedRange: text("affectedRange").notNull(),
  fixedVersions: text("fixedVersions").notNull(),
  source: varchar("source", { length: 32 }).notNull(),
  sourceUrl: varchar("sourceUrl", { length: 500 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const findings = mysqlTable("findings", {
  id: int("id").autoincrement().primaryKey(),
  scanId: int("scanId").notNull().references(() => scans.id),
  projectId: int("projectId").notNull().references(() => securityProjects.id),
  packageId: int("packageId").notNull().references(() => packages.id),
  advisoryId: int("advisoryId").notNull().references(() => advisories.id),
  status: mysqlEnum("status", ["ACTIONABLE", "REVIEW", "MONITOR", "RESOLVED"]).notNull(),
  reachabilityVerdict: mysqlEnum("reachabilityVerdict", ["REACHABLE", "POTENTIALLY_REACHABLE", "UNREACHABLE", "UNKNOWN"]).notNull(),
  confidence: mysqlEnum("confidence", ["HIGH", "MEDIUM", "LOW"]).notNull(),
  method: varchar("method", { length: 255 }).notNull(),
  reachabilityExplanation: text("reachabilityExplanation").notNull(),
  limitation: text("limitation").notNull(),
  reasonTraceJson: json("reasonTraceJson").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [index("findings_project_status_idx").on(table.projectId, table.status), index("findings_project_verdict_idx").on(table.projectId, table.reachabilityVerdict)]);

export const runtimeEvidence = mysqlTable("runtimeEvidence", {
  id: int("id").autoincrement().primaryKey(),
  findingId: int("findingId").notNull().references(() => findings.id),
  workload: varchar("workload", { length: 255 }).notNull(),
  executionStatus: mysqlEnum("executionStatus", ["OBSERVED", "NOT_OBSERVED", "NOT_AVAILABLE", "FAILED"]).notNull(),
  observedSymbolsJson: json("observedSymbolsJson").notNull(),
  limitation: text("limitation").notNull(),
  traceUri: varchar("traceUri", { length: 500 }),
  collectedAt: timestamp("collectedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("runtimeEvidence_finding_unique").on(table.findingId)]);

export const remediationRuns = mysqlTable("remediationRuns", {
  id: int("id").autoincrement().primaryKey(),
  findingId: int("findingId").notNull().references(() => findings.id),
  initiatedById: int("initiatedById").notNull().references(() => users.id),
  idempotencyKey: varchar("idempotencyKey", { length: 128 }).notNull(),
  currentVersion: varchar("currentVersion", { length: 120 }).notNull(),
  candidateVersion: varchar("candidateVersion", { length: 120 }).notNull(),
  rationale: text("rationale").notNull(),
  status: mysqlEnum("status", ["PROPOSED", "VALIDATING", "AWAITING_APPROVAL", "REJECTED", "APPROVED", "DELIVERED"]).notNull().default("PROPOSED"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [uniqueIndex("remediationRuns_finding_idempotency_unique").on(table.findingId, table.idempotencyKey), index("remediationRuns_finding_status_idx").on(table.findingId, table.status)]);

export const validationGates = mysqlTable("validationGates", {
  id: int("id").autoincrement().primaryKey(),
  remediationRunId: int("remediationRunId").notNull().references(() => remediationRuns.id),
  gateName: mysqlEnum("gateName", ["CANDIDATE_PROPOSED", "VERSION_EXISTS", "REGISTRY_METADATA_VALID", "DEPENDENCY_GRAPH_RESOLVES", "LOCKFILE_VALID", "VULNERABILITY_RESOLVED", "TESTS_PASS", "POLICY_SATISFIED", "HUMAN_APPROVAL", "VERIFIED_PR_DELIVERY"]).notNull(),
  gateOrder: int("gateOrder").notNull(),
  status: mysqlEnum("status", ["PENDING", "PASSED", "FAILED", "BLOCKED"]).notNull().default("PENDING"),
  reason: text("reason").notNull(),
  evidenceJson: json("evidenceJson"),
  evaluatedAt: timestamp("evaluatedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("validationGates_run_order_unique").on(table.remediationRunId, table.gateOrder)]);

export const approvalDecisions = mysqlTable("approvalDecisions", {
  id: int("id").autoincrement().primaryKey(),
  remediationRunId: int("remediationRunId").notNull().references(() => remediationRuns.id),
  approverId: int("approverId").notNull().references(() => users.id),
  decision: mysqlEnum("decision", ["APPROVE", "REJECT", "REQUEST_ANOTHER_CANDIDATE"]).notNull(),
  reason: text("reason"),
  idempotencyKey: varchar("idempotencyKey", { length: 128 }).notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const pullRequests = mysqlTable("pullRequests", {
  id: int("id").autoincrement().primaryKey(),
  remediationRunId: int("remediationRunId").notNull().references(() => remediationRuns.id).unique(),
  provider: varchar("provider", { length: 64 }).notNull(),
  url: varchar("url", { length: 500 }).notNull(),
  status: mysqlEnum("status", ["SIMULATED", "OPEN", "MERGED", "FAILED"]).notNull(),
  commitSha: varchar("commitSha", { length: 80 }),
  checksJson: json("checksJson"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const auditEvents = mysqlTable("auditEvents", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull().references(() => securityProjects.id),
  actorId: int("actorId").references(() => users.id),
  eventType: varchar("eventType", { length: 128 }).notNull(),
  entityType: varchar("entityType", { length: 64 }).notNull(),
  entityId: int("entityId").notNull(),
  payloadJson: json("payloadJson").notNull(),
  payloadHash: varchar("payloadHash", { length: 128 }).notNull(),
  previousHash: varchar("previousHash", { length: 128 }),
  chainHash: varchar("chainHash", { length: 128 }).notNull().default(""),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("auditEvents_project_created_idx").on(table.projectId, table.createdAt), index("auditEvents_entity_idx").on(table.entityType, table.entityId)]);
