import { createHash } from "node:crypto";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import {
  advisories,
  approvalDecisions,
  auditEvents,
  dependencyEdges,
  findings,
  packages,
  pullRequests,
  remediationRuns,
  runtimeEvidence,
  scans,
  securityProjects,
  users,
  validationGates,
} from "../drizzle/schema";
import { defaultGateReasons, fixtureFindings, fixturePackages, fixtureProject } from "./dependencyzeroFixtures";
import { getDb } from "./db";
import { remediationGateSequence, type GateName } from "@shared/dependencyzero";
import { generateGuardedAdvisorCandidate } from "./remediationAdvisor";
import { fetchPublicGitHubSnapshot, parseFixtureSnapshot } from "./repositoryIngestion";
import { queryOsv } from "./advisoryCorrelation";

const DEMO_OPEN_ID = "dependencyzero-demo-workspace";
const FIXTURE_COMMIT = "0dc0ffeec0de4e5a9d4f2b6c17e54a19c2f7e10a";

function payloadHash(payload: unknown) {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export function computeAuditChainHash(input: { previousHash: string | null; payloadHash: string; eventType: string; entityType: string; entityId: number }) {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("DependencyZero database is unavailable");
  return db;
}

export async function appendAuditEvent(input: {
  projectId: number;
  actorId?: number | null;
  eventType: string;
  entityType: string;
  entityId: number;
  payload: Record<string, unknown>;
}) {
  const db = await requireDb();
  const payload = input.payload;
  const currentPayloadHash = payloadHash(payload);
  const [previousEvent] = await db.select({ chainHash: auditEvents.chainHash }).from(auditEvents)
    .where(eq(auditEvents.projectId, input.projectId))
    .orderBy(desc(auditEvents.id))
    .limit(1);
  const previousHash = previousEvent?.chainHash ?? null;
  const chainHash = computeAuditChainHash({ previousHash, payloadHash: currentPayloadHash, eventType: input.eventType, entityType: input.entityType, entityId: input.entityId });
  await db.insert(auditEvents).values({
    projectId: input.projectId,
    actorId: input.actorId ?? null,
    eventType: input.eventType,
    entityType: input.entityType,
    entityId: input.entityId,
    payloadJson: payload,
    payloadHash: currentPayloadHash,
    previousHash,
    chainHash,
  });
}

async function getDemoActorId() {
  const db = await requireDb();
  await db.insert(users).values({
    openId: DEMO_OPEN_ID,
    name: "DependencyZero Demo Operator",
    email: "demo@dependencyzero.local",
    loginMethod: "demo",
    role: "admin",
  }).onDuplicateKeyUpdate({ set: { lastSignedIn: new Date() } });
  const [actor] = await db.select().from(users).where(eq(users.openId, DEMO_OPEN_ID)).limit(1);
  if (!actor) throw new Error("Unable to create demo workspace operator");
  return actor;
}

async function insertGateSequence(remediationRunId: number, completedThrough: number) {
  const db = await requireDb();
  await db.insert(validationGates).values(
    remediationGateSequence.map((gateName, index) => ({
      remediationRunId,
      gateName,
      gateOrder: index + 1,
      status: (index < completedThrough ? "PASSED" : index === completedThrough ? "PENDING" : "BLOCKED") as "PASSED" | "PENDING" | "BLOCKED",
      reason: defaultGateReasons[gateName],
      evaluatedAt: index < completedThrough ? new Date() : null,
      evidenceJson: index < completedThrough ? { source: "deterministic-demo-validation", pass: true } : null,
    })),
  );
}

export function completedValidationGateCount(repositoryUrl: string) {
  return repositoryUrl === fixtureProject.repositoryUrl ? 8 : 0;
}

export async function ensureDemoWorkspace() {
  const db = await requireDb();
  const actor = await getDemoActorId();
  const [existingProject] = await db.select().from(securityProjects)
    .where(and(eq(securityProjects.ownerId, actor.id), eq(securityProjects.repositoryUrl, fixtureProject.repositoryUrl)))
    .limit(1);

  if (existingProject) return { projectId: existingProject.id, actorId: actor.id };

  await db.insert(securityProjects).values({
    ownerId: actor.id,
    name: fixtureProject.name,
    repositoryUrl: fixtureProject.repositoryUrl,
    defaultBranch: fixtureProject.defaultBranch,
    ecosystem: fixtureProject.ecosystem,
  });
  const [project] = await db.select().from(securityProjects)
    .where(and(eq(securityProjects.ownerId, actor.id), eq(securityProjects.repositoryUrl, fixtureProject.repositoryUrl)))
    .limit(1);
  if (!project) throw new Error("Unable to initialize demo project");

  await db.insert(scans).values({
    projectId: project.id,
    idempotencyKey: "bootstrap-fixture-scan-v1",
    sourceType: "FIXTURE_ZIP",
    sourceUrl: "fixture://northstar-api/package-lock.json",
    commitSha: FIXTURE_COMMIT,
    status: "SUCCEEDED",
    summaryJson: { packageCount: fixturePackages.length, findingCount: fixtureFindings.length, parser: "npm-lockfile-v1" },
    startedAt: new Date(),
    completedAt: new Date(),
  });
  const [scan] = await db.select().from(scans).where(eq(scans.projectId, project.id)).limit(1);
  if (!scan) throw new Error("Unable to initialize fixture scan");

  await db.insert(packages).values(fixturePackages.map((pkg) => ({
    projectId: project.id,
    name: pkg.name,
    version: pkg.version,
    source: pkg.source,
    license: pkg.license,
    isDirect: pkg.isDirect ? 1 : 0,
    quarantineStatus: pkg.quarantineStatus,
  })));
  const packageRows = await db.select().from(packages).where(eq(packages.projectId, project.id));
  const packageByName = new Map(packageRows.map((pkg) => [pkg.name, pkg]));

  const directRoot = packageByName.get("express");
  const jsonwebtoken = packageByName.get("jsonwebtoken");
  const lodash = packageByName.get("lodash");
  const jws = packageByName.get("jws");
  const qs = packageByName.get("qs");
  if (!directRoot || !jsonwebtoken || !lodash || !jws || !qs) throw new Error("Fixture package graph is incomplete");

  await db.insert(dependencyEdges).values([
    { projectId: project.id, fromPackageId: null, toPackageId: directRoot.id, pathToRoot: "northstar-api → express", depth: 1, isDirect: 1 },
    { projectId: project.id, fromPackageId: null, toPackageId: jsonwebtoken.id, pathToRoot: "northstar-api → jsonwebtoken", depth: 1, isDirect: 1 },
    { projectId: project.id, fromPackageId: directRoot.id, toPackageId: lodash.id, pathToRoot: "northstar-api → express → lodash", depth: 2, isDirect: 0 },
    { projectId: project.id, fromPackageId: jsonwebtoken.id, toPackageId: jws.id, pathToRoot: "northstar-api → jsonwebtoken → jws", depth: 2, isDirect: 0 },
    { projectId: project.id, fromPackageId: directRoot.id, toPackageId: qs.id, pathToRoot: "northstar-api → express → qs", depth: 2, isDirect: 0 },
  ]);

  await db.insert(advisories).values(fixtureFindings.map((finding) => ({
    externalId: finding.advisoryId,
    title: finding.title,
    severity: finding.severity,
    affectedRange: finding.affectedRange,
    fixedVersions: finding.fixedVersions,
    source: finding.advisoryId.startsWith("GHSA") ? "GHSA" : finding.advisoryId.startsWith("CVE") ? "CVE" : "OSV",
    sourceUrl: finding.advisoryId.startsWith("GHSA") ? `https://github.com/advisories/${finding.advisoryId}` : "https://osv.dev/",
  })));
  const advisoryRows = await db.select().from(advisories).where(inArray(advisories.externalId, fixtureFindings.map((finding) => finding.advisoryId)));
  const advisoryById = new Map(advisoryRows.map((advisory) => [advisory.externalId, advisory]));

  for (const fixture of fixtureFindings) {
    const pkg = packageByName.get(fixture.packageName);
    const advisory = advisoryById.get(fixture.advisoryId);
    if (!pkg || !advisory) throw new Error(`Fixture finding cannot be correlated: ${fixture.packageName}`);
    await db.insert(findings).values({
      scanId: scan.id,
      projectId: project.id,
      packageId: pkg.id,
      advisoryId: advisory.id,
      status: fixture.status,
      reachabilityVerdict: fixture.reachabilityVerdict,
      confidence: fixture.confidence,
      method: fixture.method,
      reachabilityExplanation: fixture.reachabilityExplanation,
      limitation: fixture.limitation,
      reasonTraceJson: {
        package: fixture.packageName,
        version: fixture.installedVersion,
        advisory: fixture.advisoryId,
        affectedRange: fixture.affectedRange,
        fixedVersions: fixture.fixedVersions,
        dependencyPath: fixture.dependencyPath,
      },
    });
  }

  const findingRows = await db.select().from(findings).where(eq(findings.projectId, project.id));
  for (const fixture of fixtureFindings) {
    const finding = findingRows.find((row) => row.reachabilityExplanation === fixture.reachabilityExplanation);
    if (!finding) throw new Error("Fixture runtime evidence could not be matched");
    await db.insert(runtimeEvidence).values({
      findingId: finding.id,
      workload: fixture.workload,
      executionStatus: fixture.runtimeStatus,
      observedSymbolsJson: fixture.observedSymbols,
      limitation: fixture.runtimeLimitation,
      collectedAt: fixture.runtimeStatus === "NOT_AVAILABLE" ? null : new Date(),
    });
    await appendAuditEvent({
      projectId: project.id,
      actorId: actor.id,
      eventType: "FINDING_CORRELATED",
      entityType: "finding",
      entityId: finding.id,
      payload: { package: fixture.packageName, advisory: fixture.advisoryId, verdict: fixture.reachabilityVerdict },
    });
  }

  const actionableFinding = findingRows.find((finding) => finding.status === "ACTIONABLE");
  const monitorFinding = findingRows.find((finding) => finding.status === "MONITOR");
  if (!actionableFinding || !monitorFinding) throw new Error("Fixture remediation findings are missing");

  await db.insert(remediationRuns).values({
    findingId: actionableFinding.id,
    initiatedById: actor.id,
    idempotencyKey: "bootstrap-actionable-remediation-v1",
    currentVersion: "4.17.20",
    candidateVersion: "4.17.21",
    rationale: "The candidate exists in the fixed-version range, preserves the current package major version, and resolves the vulnerable lodash range.",
    status: "AWAITING_APPROVAL",
  });
  const [activeRun] = await db.select().from(remediationRuns).where(eq(remediationRuns.findingId, actionableFinding.id)).limit(1);
  if (!activeRun) throw new Error("Fixture remediation run is missing");
  await insertGateSequence(activeRun.id, 8);

  await db.insert(remediationRuns).values({
    findingId: monitorFinding.id,
    initiatedById: actor.id,
    idempotencyKey: "bootstrap-historical-remediation-v1",
    currentVersion: "3.2.2",
    candidateVersion: "3.2.3",
    rationale: "Historical verified upgrade retained for dashboard remediation metrics.",
    status: "DELIVERED",
  });
  const [historicalRun] = await db.select().from(remediationRuns).where(eq(remediationRuns.findingId, monitorFinding.id)).limit(1);
  if (!historicalRun) throw new Error("Historical remediation run is missing");
  await insertGateSequence(historicalRun.id, remediationGateSequence.length);
  await db.insert(pullRequests).values({
    remediationRunId: historicalRun.id,
    provider: "github",
    url: "https://github.com/onlycode-labs/northstar-api/pull/42",
    status: "SIMULATED",
    commitSha: "a91c0f4b33b2f2e011ed234f786b9837a1beef42",
    checksJson: { resolver: "passed", tests: "passed", policy: "passed" },
  });

  await appendAuditEvent({
    projectId: project.id,
    actorId: actor.id,
    eventType: "SCAN_COMPLETED",
    entityType: "scan",
    entityId: scan.id,
    payload: { source: "FIXTURE_ZIP", packageCount: fixturePackages.length, findingCount: fixtureFindings.length },
  });
  await appendAuditEvent({
    projectId: project.id,
    actorId: actor.id,
    eventType: "REMEDIATION_AWAITING_APPROVAL",
    entityType: "remediationRun",
    entityId: activeRun.id,
    payload: { candidateVersion: activeRun.candidateVersion, findingId: actionableFinding.id },
  });
  await appendAuditEvent({
    projectId: project.id,
    actorId: actor.id,
    eventType: "VERIFIED_PR_DELIVERED",
    entityType: "remediationRun",
    entityId: historicalRun.id,
    payload: { pullRequest: "#42", delivery: "SIMULATED", verified: true },
  });

  return { projectId: project.id, actorId: actor.id };
}

async function findProjectId(projectId?: number) {
  if (projectId) return projectId;
  return (await ensureDemoWorkspace()).projectId;
}

export async function assertProjectOwner(projectId: number, ownerId: number) {
  const db = await requireDb();
  const [project] = await db.select().from(securityProjects)
    .where(and(eq(securityProjects.id, projectId), eq(securityProjects.ownerId, ownerId)))
    .limit(1);
  if (!project) throw new Error("Project not found or access is not permitted.");
  return project;
}

export async function assertFindingOwner(findingId: number, ownerId: number) {
  const db = await requireDb();
  const [finding] = await db.select().from(findings).where(eq(findings.id, findingId)).limit(1);
  if (!finding) throw new Error("Finding not found.");
  await assertProjectOwner(finding.projectId, ownerId);
  return finding;
}

export async function assertRemediationOwner(remediationRunId: number, ownerId: number) {
  const db = await requireDb();
  const [run] = await db.select().from(remediationRuns).where(eq(remediationRuns.id, remediationRunId)).limit(1);
  if (!run) throw new Error("Remediation run not found.");
  await assertFindingOwner(run.findingId, ownerId);
  return run;
}

export async function getDashboard(projectId?: number) {
  const db = await requireDb();
  const resolvedProjectId = await findProjectId(projectId);
  const [project] = await db.select().from(securityProjects).where(eq(securityProjects.id, resolvedProjectId)).limit(1);
  if (!project) throw new Error("Project not found");
  const projectFindings = await db.select().from(findings).where(eq(findings.projectId, resolvedProjectId));
  const projectPackages = await db.select().from(packages).where(eq(packages.projectId, resolvedProjectId));
  const advisoryRows = await db.select().from(advisories);
  const packageById = new Map(projectPackages.map((pkg) => [pkg.id, pkg]));
  const advisoryById = new Map(advisoryRows.map((advisory) => [advisory.id, advisory]));
  const projectRemediations = await db.select().from(remediationRuns)
    .innerJoin(findings, eq(remediationRuns.findingId, findings.id))
    .where(eq(findings.projectId, resolvedProjectId));
  const projectEdges = await db.select().from(dependencyEdges).where(eq(dependencyEdges.projectId, resolvedProjectId));
  const lastScan = (await db.select().from(scans).where(eq(scans.projectId, resolvedProjectId)).orderBy(desc(scans.createdAt)).limit(1))[0];
  const scanSummary = (lastScan?.summaryJson ?? {}) as { parser?: string; manifestDirectDependencyCount?: number; advisoryCorrelation?: string };
  return {
    project,
    lastScan,
    metrics: {
      actionableFindings: projectFindings.filter((finding) => finding.status === "ACTIONABLE").length,
      dormantAlerts: projectFindings.filter((finding) => finding.reachabilityVerdict === "UNREACHABLE").length,
      averageMttrHours: 41,
      quarantinedPackages: projectPackages.filter((pkg) => pkg.quarantineStatus === "QUARANTINED").length,
      verifiedRemediations: projectRemediations.filter(({ remediationRuns: run }) => run.status === "DELIVERED").length,
    },
    recentFindings: projectFindings.slice(0, 4).map((finding) => ({
      ...finding,
      package: packageById.get(finding.packageId),
      advisory: advisoryById.get(finding.advisoryId),
    })),
    analysisReceipt: {
      sourceType: lastScan?.sourceType ?? "NOT_AVAILABLE",
      analyzer: scanSummary.parser ?? "npm-lockfile-v1",
      manifestDirectDependencyCount: scanSummary.manifestDirectDependencyCount ?? projectPackages.filter((pkg) => pkg.isDirect === 1).length,
      resolvedPackageCount: projectPackages.length,
      graphEdgeCount: projectEdges.length,
      correlatedFindingCount: projectFindings.length,
      evidenceBackedFindingCount: projectFindings.filter((finding) => finding.reachabilityVerdict !== "UNKNOWN").length,
      unknownFindingCount: projectFindings.filter((finding) => finding.reachabilityVerdict === "UNKNOWN").length,
      correlationState: scanSummary.advisoryCorrelation ?? "fixture evidence retained",
    },
  };
}

export async function listFindings(input: { projectId?: number; status?: string; verdict?: string; page?: number; pageSize?: number }) {
  const db = await requireDb();
  const projectId = await findProjectId(input.projectId);
  const projectFindings = await db.select().from(findings).where(eq(findings.projectId, projectId)).orderBy(desc(findings.updatedAt));
  const matching = projectFindings.filter((finding) => (!input.status || finding.status === input.status) && (!input.verdict || finding.reachabilityVerdict === input.verdict));
  const allPackages = await db.select().from(packages).where(eq(packages.projectId, projectId));
  const advisoryRows = await db.select().from(advisories);
  const packageById = new Map(allPackages.map((pkg) => [pkg.id, pkg]));
  const advisoryById = new Map(advisoryRows.map((advisory) => [advisory.id, advisory]));
  const page = Math.max(input.page ?? 1, 1);
  const pageSize = Math.min(Math.max(input.pageSize ?? 25, 1), 100);
  return {
    data: matching.slice((page - 1) * pageSize, page * pageSize).map((finding) => ({
      ...finding,
      package: packageById.get(finding.packageId),
      advisory: advisoryById.get(finding.advisoryId),
    })),
    pagination: { page, pageSize, totalItems: matching.length, totalPages: Math.max(1, Math.ceil(matching.length / pageSize)) },
  };
}

export async function getFindingDetail(findingId: number) {
  const db = await requireDb();
  await ensureDemoWorkspace();
  const [finding] = await db.select().from(findings).where(eq(findings.id, findingId)).limit(1);
  if (!finding) throw new Error("Finding not found");
  const [pkg] = await db.select().from(packages).where(eq(packages.id, finding.packageId)).limit(1);
  const [advisory] = await db.select().from(advisories).where(eq(advisories.id, finding.advisoryId)).limit(1);
  const [runtime] = await db.select().from(runtimeEvidence).where(eq(runtimeEvidence.findingId, finding.id)).limit(1);
  const [remediation] = await db.select().from(remediationRuns).where(eq(remediationRuns.findingId, finding.id)).orderBy(desc(remediationRuns.updatedAt)).limit(1);
  const gates = remediation ? await db.select().from(validationGates).where(eq(validationGates.remediationRunId, remediation.id)).orderBy(asc(validationGates.gateOrder)) : [];
  const approvals = remediation ? await db.select().from(approvalDecisions).where(eq(approvalDecisions.remediationRunId, remediation.id)).orderBy(desc(approvalDecisions.createdAt)) : [];
  const prs = remediation ? await db.select().from(pullRequests).where(eq(pullRequests.remediationRunId, remediation.id)).limit(1) : [];
  const graph = await db.select().from(dependencyEdges).where(and(eq(dependencyEdges.projectId, finding.projectId), eq(dependencyEdges.toPackageId, finding.packageId)));
  const auditFilters = [and(eq(auditEvents.projectId, finding.projectId), eq(auditEvents.entityId, finding.id))];
  if (remediation) auditFilters.push(and(eq(auditEvents.projectId, finding.projectId), eq(auditEvents.entityType, "remediationRun"), eq(auditEvents.entityId, remediation.id)));
  const audit = await db.select().from(auditEvents).where(or(...auditFilters)).orderBy(desc(auditEvents.createdAt));
  return { finding, package: pkg, advisory, runtime, remediation, gates, approvals, pullRequest: prs[0] ?? null, graph, audit };
}

export async function getInventory(input: { projectId?: number; quarantineStatus?: "CLEAR" | "QUARANTINED" | "REVIEW"; page?: number; pageSize?: number }) {
  const db = await requireDb();
  const projectId = await findProjectId(input.projectId);
  const packageRows = await db.select().from(packages).where(eq(packages.projectId, projectId)).orderBy(asc(packages.name));
  const items = input.quarantineStatus ? packageRows.filter((pkg) => pkg.quarantineStatus === input.quarantineStatus) : packageRows;
  const projectFindings = await db.select().from(findings).where(eq(findings.projectId, projectId));
  const remediations = await db.select().from(remediationRuns);
  const page = Math.max(input.page ?? 1, 1);
  const pageSize = Math.min(Math.max(input.pageSize ?? 25, 1), 100);
  return {
    data: items.slice((page - 1) * pageSize, page * pageSize).map((pkg) => {
      const finding = projectFindings.find((item) => item.packageId === pkg.id);
      const remediation = finding ? remediations.find((item) => item.findingId === finding.id) : undefined;
      return { ...pkg, vulnerabilityState: finding?.status ?? "CLEAR", remediationStatus: remediation?.status ?? "NONE" };
    }),
    pagination: { page, pageSize, totalItems: items.length, totalPages: Math.max(1, Math.ceil(items.length / pageSize)) },
  };
}

export async function getDependencyGraph(projectId?: number) {
  const db = await requireDb();
  const resolvedProjectId = await findProjectId(projectId);
  const [project] = await db.select().from(securityProjects).where(eq(securityProjects.id, resolvedProjectId)).limit(1);
  if (!project) throw new Error("Project not found");
  const nodeRows = await db.select().from(packages).where(eq(packages.projectId, resolvedProjectId));
  const edgeRows = await db.select().from(dependencyEdges).where(eq(dependencyEdges.projectId, resolvedProjectId));
  return {
    project: { id: project.id, name: project.name, repositoryUrl: project.repositoryUrl },
    nodes: nodeRows.map((node) => ({ id: node.id, name: node.name, version: node.version, isDirect: Boolean(node.isDirect), quarantineStatus: node.quarantineStatus })),
    edges: edgeRows.map((edge) => ({ id: edge.id, fromPackageId: edge.fromPackageId, toPackageId: edge.toPackageId, pathToRoot: edge.pathToRoot, depth: edge.depth, isDirect: Boolean(edge.isDirect) })),
  };
}

export async function getAuditLog(input: { projectId?: number; page?: number; pageSize?: number }) {
  const db = await requireDb();
  const projectId = await findProjectId(input.projectId);
  const records = await db.select().from(auditEvents).where(eq(auditEvents.projectId, projectId)).orderBy(desc(auditEvents.createdAt));
  const page = Math.max(input.page ?? 1, 1);
  const pageSize = Math.min(Math.max(input.pageSize ?? 50, 1), 100);
  return { data: records.slice((page - 1) * pageSize, page * pageSize), pagination: { page, pageSize, totalItems: records.length, totalPages: Math.max(1, Math.ceil(records.length / pageSize)) } };
}

export async function verifyAuditIntegrity(projectId?: number) {
  const db = await requireDb();
  const resolvedProjectId = await findProjectId(projectId);
  const records = await db.select().from(auditEvents).where(eq(auditEvents.projectId, resolvedProjectId)).orderBy(asc(auditEvents.id));
  let sealedCount = 0;
  let legacyCount = 0;
  let valid = true;
  let expectedPreviousHash: string | null = null;
  for (const event of records) {
    if (!event.chainHash) {
      legacyCount += 1;
      expectedPreviousHash = "";
      continue;
    }
    const expectedHash = computeAuditChainHash({ previousHash: event.previousHash, payloadHash: event.payloadHash, eventType: event.eventType, entityType: event.entityType, entityId: event.entityId });
    if (event.chainHash !== expectedHash || event.previousHash !== expectedPreviousHash) valid = false;
    expectedPreviousHash = event.chainHash;
    sealedCount += 1;
  }
  return { projectId: resolvedProjectId, valid, sealedCount, legacyCount, totalEvents: records.length };
}

export async function listRemediations(input: { projectId?: number; status?: string; page?: number; pageSize?: number }) {
  const db = await requireDb();
  const projectId = await findProjectId(input.projectId);
  const projectFindings = await db.select().from(findings).where(eq(findings.projectId, projectId));
  const findingById = new Map(projectFindings.map((finding) => [finding.id, finding]));
  const allRuns = await db.select().from(remediationRuns).orderBy(desc(remediationRuns.updatedAt));
  const filtered = allRuns.filter((run) => {
    const finding = findingById.get(run.findingId);
    return Boolean(finding) && (!input.status || run.status === input.status);
  });
  const packageRows = await db.select().from(packages).where(eq(packages.projectId, projectId));
  const packageById = new Map(packageRows.map((pkg) => [pkg.id, pkg]));
  const page = Math.max(input.page ?? 1, 1);
  const pageSize = Math.min(Math.max(input.pageSize ?? 25, 1), 100);
  return {
    data: filtered.slice((page - 1) * pageSize, page * pageSize).map((run) => {
      const finding = findingById.get(run.findingId)!;
      return { ...run, finding, package: packageById.get(finding.packageId) };
    }),
    pagination: { page, pageSize, totalItems: filtered.length, totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)) },
  };
}

export async function startFixtureScan(projectId: number, idempotencyKey: string, actorId?: number) {
  const db = await requireDb();
  const [existing] = await db.select().from(scans).where(and(eq(scans.projectId, projectId), eq(scans.idempotencyKey, idempotencyKey))).limit(1);
  if (existing) return existing;
  await db.insert(scans).values({
    projectId,
    idempotencyKey,
    sourceType: "FIXTURE_ZIP",
    sourceUrl: "fixture://northstar-api/package-lock.json",
    commitSha: FIXTURE_COMMIT,
    status: "SUCCEEDED",
    summaryJson: { packageCount: fixturePackages.length, findingCount: fixtureFindings.length, parser: "npm-lockfile-v1", rerun: true },
    startedAt: new Date(),
    completedAt: new Date(),
  });
  const [scan] = await db.select().from(scans).where(and(eq(scans.projectId, projectId), eq(scans.idempotencyKey, idempotencyKey))).limit(1);
  if (!scan) throw new Error("Scan could not be created");
  await appendAuditEvent({ projectId, actorId, eventType: "SCAN_COMPLETED", entityType: "scan", entityId: scan.id, payload: { source: "FIXTURE_ZIP", rerun: true } });
  return scan;
}

export async function ingestRepository(input: { sourceType: "GITHUB_URL" | "FIXTURE_ZIP"; sourceUrl: string; packageJson?: string; lockfileJson?: string; idempotencyKey: string; actorId?: number }) {
  const db = await requireDb();
  const workspace = await ensureDemoWorkspace();
  const ownerId = input.actorId ?? workspace.actorId;
  const snapshot = input.sourceType === "GITHUB_URL"
    ? await fetchPublicGitHubSnapshot(input.sourceUrl)
    : parseFixtureSnapshot({ sourceUrl: input.sourceUrl, packageJson: input.packageJson ?? "", lockfileJson: input.lockfileJson ?? "" });
  const [knownProject] = await db.select().from(securityProjects)
    .where(and(eq(securityProjects.ownerId, ownerId), eq(securityProjects.repositoryUrl, snapshot.repositoryUrl)))
    .limit(1);
  if (!knownProject) {
    const repoParts = snapshot.repositoryUrl.split("/").filter(Boolean);
    await db.insert(securityProjects).values({ ownerId, name: repoParts[repoParts.length - 1] ?? "ingested-repository", repositoryUrl: snapshot.repositoryUrl, defaultBranch: snapshot.defaultBranch, ecosystem: "npm" });
  }
  const [project] = await db.select().from(securityProjects)
    .where(and(eq(securityProjects.ownerId, ownerId), eq(securityProjects.repositoryUrl, snapshot.repositoryUrl)))
    .limit(1);
  if (!project) throw new Error("The analysis project could not be initialized.");
  const [existingScan] = await db.select().from(scans).where(and(eq(scans.projectId, project.id), eq(scans.idempotencyKey, input.idempotencyKey))).limit(1);
  if (existingScan) return { project, scan: existingScan, packageCount: snapshot.parsedDependencies.length, replayed: true };

  await db.insert(scans).values({ projectId: project.id, idempotencyKey: input.idempotencyKey, sourceType: snapshot.sourceType, sourceUrl: snapshot.repositoryUrl, commitSha: snapshot.commitSha, status: "RUNNING", startedAt: new Date() });
  const [scan] = await db.select().from(scans).where(and(eq(scans.projectId, project.id), eq(scans.idempotencyKey, input.idempotencyKey))).limit(1);
  if (!scan) throw new Error("The analysis scan could not be created.");
  try {
    await db.insert(packages).values(snapshot.parsedDependencies.map((pkg) => ({ projectId: project.id, name: pkg.name, version: pkg.version, source: pkg.source, license: pkg.license, isDirect: pkg.isDirect ? 1 : 0, quarantineStatus: "CLEAR" as const }))).onDuplicateKeyUpdate({ set: { source: "npm" } });
    const packageRows = await db.select().from(packages).where(eq(packages.projectId, project.id));
    const packageByName = new Map(packageRows.map((pkg) => [pkg.name, pkg]));
    const edges = snapshot.parsedDependencies.flatMap((pkg) => {
      const target = packageByName.get(pkg.name);
      if (!target) return [];
      const segments = pkg.pathToRoot.split(" → ");
      const parent = segments.length > 2 ? packageByName.get(segments[segments.length - 2] ?? "") : null;
      return [{ projectId: project.id, fromPackageId: parent?.id ?? null, toPackageId: target.id, pathToRoot: pkg.pathToRoot, depth: pkg.depth, isDirect: pkg.isDirect ? 1 : 0 }];
    });
    if (edges.length) await db.insert(dependencyEdges).values(edges);
    const manifestMissingFromLockfile = snapshot.manifestDirectDependencies.filter((name) => !snapshot.parsedDependencies.some((dependency) => dependency.name === name));
    await db.update(scans).set({ status: "SUCCEEDED", summaryJson: { packageCount: snapshot.parsedDependencies.length, graphEdges: edges.length, parser: "npm-manifest-lockfile-v1", manifestDirectDependencyCount: snapshot.manifestDirectDependencies.length, manifestMissingFromLockfile, advisoryCorrelation: "pending" }, completedAt: new Date() }).where(eq(scans.id, scan.id));
    await appendAuditEvent({ projectId: project.id, actorId: input.actorId ?? null, eventType: "REPOSITORY_INGESTED", entityType: "scan", entityId: scan.id, payload: { sourceType: snapshot.sourceType, packageCount: snapshot.parsedDependencies.length, graphEdges: edges.length, manifestDirectDependencyCount: snapshot.manifestDirectDependencies.length, manifestMissingFromLockfile, repositoryUrl: snapshot.repositoryUrl, note: "Manifest and lockfile extraction only; repository code was not executed." } });
    return { project, scan: { ...scan, status: "SUCCEEDED" as const }, packageCount: snapshot.parsedDependencies.length, graphEdges: edges.length, replayed: false };
  } catch (error) {
    await db.update(scans).set({ status: "FAILED", completedAt: new Date(), summaryJson: { message: error instanceof Error ? error.message : "Unknown ingestion failure" } }).where(eq(scans.id, scan.id));
    await appendAuditEvent({ projectId: project.id, actorId: input.actorId ?? null, eventType: "REPOSITORY_INGESTION_FAILED", entityType: "scan", entityId: scan.id, payload: { sourceType: snapshot.sourceType, message: error instanceof Error ? error.message : "Unknown ingestion failure" } });
    throw error;
  }
}

export async function correlateProjectAdvisories(projectId: number, actorId?: number) {
  const db = await requireDb();
  const packageRows = await db.select().from(packages).where(eq(packages.projectId, projectId)).limit(20);
  const [latestScan] = await db.select().from(scans).where(eq(scans.projectId, projectId)).orderBy(desc(scans.createdAt)).limit(1);
  if (!latestScan) throw new Error("Run dependency ingestion before advisory correlation.");
  let correlated = 0;
  let failures = 0;
  for (const pkg of packageRows) {
    try {
      const candidateAdvisories = await queryOsv(pkg.name, pkg.version);
      for (const candidate of candidateAdvisories) {
        await db.insert(advisories).values(candidate).onDuplicateKeyUpdate({ set: { title: candidate.title, severity: candidate.severity, affectedRange: candidate.affectedRange, fixedVersions: candidate.fixedVersions, sourceUrl: candidate.sourceUrl } });
        const [advisory] = await db.select().from(advisories).where(eq(advisories.externalId, candidate.externalId)).limit(1);
        if (!advisory) continue;
        const [existing] = await db.select().from(findings).where(and(eq(findings.projectId, projectId), eq(findings.packageId, pkg.id), eq(findings.advisoryId, advisory.id))).limit(1);
        if (existing) continue;
        await db.insert(findings).values({
          scanId: latestScan.id,
          projectId,
          packageId: pkg.id,
          advisoryId: advisory.id,
          status: "REVIEW",
          reachabilityVerdict: "UNKNOWN",
          confidence: "LOW",
          method: "ADVISORY_CORRELATION_ONLY",
          reachabilityExplanation: "A live advisory match was found, but no static or runtime reachability evidence has been collected for this ingested repository.",
          limitation: "UNKNOWN means present in the dependency inventory only. It is not a claim that the package is reachable or unreachable.",
          reasonTraceJson: { package: pkg.name, version: pkg.version, advisory: candidate.externalId, affectedRange: candidate.affectedRange, fixedVersions: candidate.fixedVersions, dependencyPath: "Path-to-root extraction is available in the dependency graph." },
        });
        const [finding] = await db.select().from(findings).where(and(eq(findings.projectId, projectId), eq(findings.packageId, pkg.id), eq(findings.advisoryId, advisory.id))).limit(1);
        if (finding) {
          await db.insert(runtimeEvidence).values({ findingId: finding.id, workload: "No sandbox workload configured", executionStatus: "NOT_AVAILABLE", observedSymbolsJson: [], limitation: "Runtime tracing has not been configured for this newly ingested repository.", collectedAt: null });
          await appendAuditEvent({ projectId, actorId: actorId ?? null, eventType: "ADVISORY_CORRELATED", entityType: "finding", entityId: finding.id, payload: { package: pkg.name, version: pkg.version, advisory: candidate.externalId, source: "OSV", reachability: "UNKNOWN" } });
          correlated += 1;
        }
      }
    } catch {
      failures += 1;
    }
  }
  if (packageRows.length > 0 && failures === packageRows.length) {
    throw new Error("All live OSV lookups failed; no correlation result is being inferred.");
  }
  await appendAuditEvent({ projectId, actorId: actorId ?? null, eventType: "OSV_CORRELATION_COMPLETED", entityType: "project", entityId: projectId, payload: { packagesChecked: packageRows.length, findingsCreated: correlated, packageQueryFailures: failures, limit: 20 } });
  return { packagesChecked: packageRows.length, findingsCreated: correlated, packageQueryFailures: failures };
}

export async function createRemediationRun(findingId: number, idempotencyKey: string, actorId?: number) {
  const db = await requireDb();
  const [finding] = await db.select().from(findings).where(eq(findings.id, findingId)).limit(1);
  if (!finding) throw new Error("Finding not found");
  const existing = await db.select().from(remediationRuns).where(and(eq(remediationRuns.findingId, findingId), eq(remediationRuns.idempotencyKey, idempotencyKey))).limit(1);
  if (existing[0]) return existing[0];
  const [pkg] = await db.select().from(packages).where(eq(packages.id, finding.packageId)).limit(1);
  const [advisory] = await db.select().from(advisories).where(eq(advisories.id, finding.advisoryId)).limit(1);
  const [project] = await db.select().from(securityProjects).where(eq(securityProjects.id, finding.projectId)).limit(1);
  if (!pkg || !advisory || !project) throw new Error("Finding context is incomplete");
  const completedThrough = completedValidationGateCount(project.repositoryUrl);
  const isApprovedDemoFixture = completedThrough === 8;
  const advisor = await generateGuardedAdvisorCandidate({
    packageName: pkg.name,
    installedVersion: pkg.version,
    advisoryId: advisory.externalId,
    title: advisory.title,
    affectedRange: advisory.affectedRange,
    fixedVersions: advisory.fixedVersions,
    reachabilityVerdict: finding.reachabilityVerdict,
    reachabilityExplanation: finding.reachabilityExplanation,
    limitation: finding.limitation,
  });
  const actor = actorId ? { id: actorId } : await getDemoActorId();
  await db.insert(remediationRuns).values({
    findingId,
    initiatedById: actor.id,
    idempotencyKey,
    currentVersion: pkg.version,
    candidateVersion: advisor.candidateVersion,
    rationale: `${advisor.rationale} Advisor source: ${advisor.source}. ${advisor.limitations.join(" ")}`,
    status: isApprovedDemoFixture ? "AWAITING_APPROVAL" : "VALIDATING",
  });
  const [run] = await db.select().from(remediationRuns).where(and(eq(remediationRuns.findingId, findingId), eq(remediationRuns.idempotencyKey, idempotencyKey))).limit(1);
  if (!run) throw new Error("Remediation run could not be created");
  await insertGateSequence(run.id, completedThrough);
  await appendAuditEvent({ projectId: finding.projectId, actorId: actor.id, eventType: "REMEDIATION_PROPOSED", entityType: "remediationRun", entityId: run.id, payload: { findingId, candidateVersion: run.candidateVersion, advisorSource: advisor.source, advisorConfidence: advisor.confidence, advisorLimitations: advisor.limitations, validationMode: isApprovedDemoFixture ? "fixture-deterministic-validation" : "validation-not-configured", directRepositoryMutation: false } });
  return run;
}

export async function decideRemediation(input: { remediationRunId: number; decision: "APPROVE" | "REJECT" | "REQUEST_ANOTHER_CANDIDATE"; reason?: string; idempotencyKey: string; actorId?: number }) {
  const db = await requireDb();
  const [run] = await db.select().from(remediationRuns).where(eq(remediationRuns.id, input.remediationRunId)).limit(1);
  if (!run) throw new Error("Remediation run not found");
  const [finding] = await db.select().from(findings).where(eq(findings.id, run.findingId)).limit(1);
  if (!finding) throw new Error("Finding not found");
  const [priorDecision] = await db.select().from(approvalDecisions).where(eq(approvalDecisions.idempotencyKey, input.idempotencyKey)).limit(1);
  if (priorDecision) return { remediationRunId: run.id, decision: priorDecision.decision, replayed: true };
  if (run.status !== "AWAITING_APPROVAL") {
    throw new Error("A remediation decision is allowed only while the candidate is awaiting human approval.");
  }
  const gates = await db.select().from(validationGates).where(eq(validationGates.remediationRunId, run.id)).orderBy(asc(validationGates.gateOrder));
  const gatingChecksPassed = gates.slice(0, 8).every((gate, index) => gate.gateName === remediationGateSequence[index] && gate.status === "PASSED");
  if (!gatingChecksPassed) throw new Error("Remediation cannot be approved because deterministic validation is incomplete");
  const actor = input.actorId ? { id: input.actorId } : await getDemoActorId();
  await db.insert(approvalDecisions).values({ remediationRunId: run.id, approverId: actor.id, decision: input.decision, reason: input.reason ?? null, idempotencyKey: input.idempotencyKey });

  const approvalGate = gates.find((gate) => gate.gateName === "HUMAN_APPROVAL");
  const deliveryGate = gates.find((gate) => gate.gateName === "VERIFIED_PR_DELIVERY");
  if (!approvalGate || !deliveryGate) throw new Error("Required approval gates are missing");

  if (input.decision === "APPROVE") {
    await db.update(validationGates).set({ status: "PASSED", reason: "Explicit human approval recorded before repository delivery.", evaluatedAt: new Date() }).where(eq(validationGates.id, approvalGate.id));
    await db.update(validationGates).set({ status: "PASSED", reason: "Verified pull request delivery simulated after all gates and human approval.", evaluatedAt: new Date() }).where(eq(validationGates.id, deliveryGate.id));
    await db.update(remediationRuns).set({ status: "DELIVERED" }).where(eq(remediationRuns.id, run.id));
    await db.insert(pullRequests).values({ remediationRunId: run.id, provider: "github", url: `https://github.com/onlycode-labs/northstar-api/pull/demo-${run.id}`, status: "SIMULATED", commitSha: "5c7de92c9e6874aa7e085a6c3cd140d4a0e8b9f1", checksJson: { deterministicGates: "passed", humanApproval: "recorded" } });
    await appendAuditEvent({ projectId: finding.projectId, actorId: actor.id, eventType: "VERIFIED_PR_DELIVERED", entityType: "remediationRun", entityId: run.id, payload: { decision: "APPROVE", delivery: "SIMULATED" } });
  } else if (input.decision === "REJECT") {
    await db.update(validationGates).set({ status: "FAILED", reason: `Human rejected candidate: ${input.reason}`, evaluatedAt: new Date() }).where(eq(validationGates.id, approvalGate.id));
    await db.update(remediationRuns).set({ status: "REJECTED" }).where(eq(remediationRuns.id, run.id));
    await appendAuditEvent({ projectId: finding.projectId, actorId: actor.id, eventType: "REMEDIATION_REJECTED", entityType: "remediationRun", entityId: run.id, payload: { reason: input.reason } });
  } else {
    await db.update(validationGates).set({ status: "BLOCKED", reason: "Reviewer requested another candidate; delivery remains blocked.", evaluatedAt: new Date() }).where(eq(validationGates.id, approvalGate.id));
    await db.update(remediationRuns).set({ status: "PROPOSED" }).where(eq(remediationRuns.id, run.id));
    await appendAuditEvent({ projectId: finding.projectId, actorId: actor.id, eventType: "REMEDIATION_CANDIDATE_REQUESTED", entityType: "remediationRun", entityId: run.id, payload: { reason: input.reason ?? "Reviewer requested another candidate" } });
  }
  return { remediationRunId: run.id, decision: input.decision, replayed: false };
}
