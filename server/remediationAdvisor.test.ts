import { describe, expect, it } from "vitest";
import { allowedFixedVersions, constrainAdvisorResponse } from "./remediationAdvisor";

const context = {
  packageName: "lodash",
  installedVersion: "4.17.20",
  advisoryId: "GHSA-demo",
  title: "Demo advisory",
  affectedRange: "< 4.17.21",
  fixedVersions: "4.17.21, 4.17.22",
  reachabilityVerdict: "REACHABLE",
  reachabilityExplanation: "The code path is supported.",
  limitation: "Runtime traces cover one workload.",
};

describe("guarded remediation advisor", () => {
  it("accepts only an AI candidate contained in the known fixed-version set", () => {
    const result = constrainAdvisorResponse({ candidateVersion: "4.17.22", rationale: "This candidate stays within the affected advisory's declared fixed versions while downstream checks remain mandatory.", limitations: ["Tests have not run."], confidence: "MEDIUM" }, context);
    expect(result.source).toBe("LLM_VALIDATED");
    expect(result.candidateVersion).toBe("4.17.22");
  });

  it("falls back when AI proposes an untrusted version or malformed response", () => {
    expect(constrainAdvisorResponse({ candidateVersion: "99.0.0", rationale: "A sufficiently long but untrusted recommendation that cannot be accepted by the candidate guard.", limitations: ["Unknown"], confidence: "HIGH" }, context).source).toBe("DETERMINISTIC_FALLBACK");
    expect(constrainAdvisorResponse(null, context).candidateVersion).toBe("4.17.21");
    expect(allowedFixedVersions("4.17.21, 4.17.22")).toEqual(["4.17.21", "4.17.22"]);
  });
});
