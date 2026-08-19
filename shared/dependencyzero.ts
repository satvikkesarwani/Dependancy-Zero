import { z } from "zod";

export const reachabilityVerdictSchema = z.enum([
  "REACHABLE",
  "POTENTIALLY_REACHABLE",
  "UNREACHABLE",
  "UNKNOWN",
]);

export const confidenceSchema = z.enum(["HIGH", "MEDIUM", "LOW"]);
export const scanStatusSchema = z.enum(["QUEUED", "RUNNING", "SUCCEEDED", "FAILED"]);
export const findingStatusSchema = z.enum(["ACTIONABLE", "REVIEW", "MONITOR", "RESOLVED"]);
export const remediationStatusSchema = z.enum([
  "PROPOSED",
  "VALIDATING",
  "AWAITING_APPROVAL",
  "REJECTED",
  "APPROVED",
  "DELIVERED",
]);
export const gateNameSchema = z.enum([
  "CANDIDATE_PROPOSED",
  "VERSION_EXISTS",
  "REGISTRY_METADATA_VALID",
  "DEPENDENCY_GRAPH_RESOLVES",
  "LOCKFILE_VALID",
  "VULNERABILITY_RESOLVED",
  "TESTS_PASS",
  "POLICY_SATISFIED",
  "HUMAN_APPROVAL",
  "VERIFIED_PR_DELIVERY",
]);
export const gateStatusSchema = z.enum(["PENDING", "PASSED", "FAILED", "BLOCKED"]);

export const remediationGateSequence = [
  "CANDIDATE_PROPOSED",
  "VERSION_EXISTS",
  "REGISTRY_METADATA_VALID",
  "DEPENDENCY_GRAPH_RESOLVES",
  "LOCKFILE_VALID",
  "VULNERABILITY_RESOLVED",
  "TESTS_PASS",
  "POLICY_SATISFIED",
  "HUMAN_APPROVAL",
  "VERIFIED_PR_DELIVERY",
] as const;

export type ReachabilityVerdict = z.infer<typeof reachabilityVerdictSchema>;
export type GateName = z.infer<typeof gateNameSchema>;
export type GateStatus = z.infer<typeof gateStatusSchema>;

export const startScanInputSchema = z.object({
  projectId: z.number().int().positive(),
  sourceType: z.enum(["GITHUB_URL", "FIXTURE_ZIP"]),
  sourceUrl: z.string().url().optional(),
  idempotencyKey: z.string().min(12).max(128),
});

export const ingestRepositoryInputSchema = z.object({
  sourceType: z.enum(["GITHUB_URL", "FIXTURE_ZIP"]),
  sourceUrl: z.string().trim().min(8).max(500),
  packageJson: z.string().max(300_000).optional(),
  lockfileJson: z.string().max(1_500_000).optional(),
  idempotencyKey: z.string().min(12).max(128),
}).superRefine((value, ctx) => {
  if (value.sourceType === "GITHUB_URL" && !value.sourceUrl.startsWith("https://github.com/")) {
    ctx.addIssue({ code: "custom", message: "A public https://github.com/owner/repository URL is required", path: ["sourceUrl"] });
  }
  if (value.sourceType === "FIXTURE_ZIP" && (!value.lockfileJson || !value.packageJson)) {
    ctx.addIssue({ code: "custom", message: "Fixture ZIP ingestion requires extracted package.json and package-lock.json files", path: ["lockfileJson"] });
  }
});

export const createRemediationInputSchema = z.object({
  findingId: z.number().int().positive(),
  idempotencyKey: z.string().min(12).max(128),
});

export const approveRemediationInputSchema = z.object({
  remediationRunId: z.number().int().positive(),
  decision: z.enum(["APPROVE", "REJECT", "REQUEST_ANOTHER_CANDIDATE"]),
  reason: z.string().trim().min(3).max(500).optional(),
  idempotencyKey: z.string().min(12).max(128),
}).superRefine((value, ctx) => {
  if (value.decision === "REJECT" && !value.reason) {
    ctx.addIssue({ code: "custom", message: "A rejection reason is required", path: ["reason"] });
  }
});

export function isGateSequenceIntact(gates: Array<{ gateName: GateName }>) {
  return gates.every((gate, index) => remediationGateSequence[index] === gate.gateName);
}

export function canDeliverVerifiedPullRequest(gates: Array<{ gateName: GateName; status: GateStatus }>) {
  return (
    gates.length === remediationGateSequence.length &&
    isGateSequenceIntact(gates) &&
    gates.every((gate) => gate.status === "PASSED")
  );
}
