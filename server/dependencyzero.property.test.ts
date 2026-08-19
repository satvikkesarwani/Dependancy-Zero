import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { canDeliverVerifiedPullRequest, remediationGateSequence } from "@shared/dependencyzero";
import { normalizeNpmPackagePath } from "./dependencyParser";

describe("DependencyZero invariants", () => {
  it("never allows verified PR delivery when any required remediation gate is non-passing", () => {
    fc.assert(fc.property(
      fc.array(fc.constantFrom("PASSED", "PENDING", "FAILED", "BLOCKED"), { minLength: remediationGateSequence.length, maxLength: remediationGateSequence.length }),
      (statuses) => {
        const gates = remediationGateSequence.map((gateName, index) => ({ gateName, status: statuses[index] as "PASSED" | "PENDING" | "FAILED" | "BLOCKED" }));
        expect(canDeliverVerifiedPullRequest(gates)).toBe(statuses.every((status) => status === "PASSED"));
      },
    ), { numRuns: 300 });
  });

  it("returns a canonical name only for valid npm node_modules paths", () => {
    const safeSegment = fc.stringMatching(/^[a-z0-9-]{1,18}$/);
    fc.assert(fc.property(safeSegment, safeSegment, (scope, name) => {
      expect(normalizeNpmPackagePath(`node_modules/@${scope}/${name}`)).toBe(`@${scope}/${name}`);
      expect(normalizeNpmPackagePath(`node_modules/${name}`)).toBe(name);
    }), { numRuns: 300 });
  });
});
