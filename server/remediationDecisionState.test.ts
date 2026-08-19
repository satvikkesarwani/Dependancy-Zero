import { describe, expect, it } from "vitest";
import { decideRemediation, ensureDemoWorkspace, getFindingDetail } from "./dependencyzeroDb";

describe("remediation decision state boundary", () => {
  it("rejects any additional human decision after a run has already been delivered", async () => {
    const workspace = await ensureDemoWorkspace();
    const detail = await getFindingDetail(3);
    expect(detail.remediation?.status).toBe("DELIVERED");
    await expect(decideRemediation({ remediationRunId: detail.remediation!.id, decision: "REQUEST_ANOTHER_CANDIDATE", idempotencyKey: `delivered-repeat-${Date.now()}`, actorId: workspace.actorId }))
      .rejects.toThrow("A remediation decision is allowed only while the candidate is awaiting human approval.");
  });
});
