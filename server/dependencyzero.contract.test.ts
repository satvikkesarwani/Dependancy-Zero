import { describe, expect, it } from "vitest";
import {
  canDeliverVerifiedPullRequest,
  remediationGateSequence,
  reachabilityVerdictSchema,
} from "@shared/dependencyzero";

describe("DependencyZero product contracts", () => {
  it("accepts only the four required reachability verdicts", () => {
    expect(reachabilityVerdictSchema.options).toEqual([
      "REACHABLE",
      "POTENTIALLY_REACHABLE",
      "UNREACHABLE",
      "UNKNOWN",
    ]);
  });

  it("requires every ordered gate before verified PR delivery", () => {
    const complete = remediationGateSequence.map((gateName) => ({ gateName, status: "PASSED" as const }));
    expect(canDeliverVerifiedPullRequest(complete)).toBe(true);
    expect(canDeliverVerifiedPullRequest(complete.slice(0, -1))).toBe(false);
    expect(canDeliverVerifiedPullRequest([...complete].reverse())).toBe(false);
  });
});
