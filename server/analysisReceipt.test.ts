import { describe, expect, it } from "vitest";
import { ensureDemoWorkspace, getDashboard } from "./dependencyzeroDb";

describe("backend analysis receipt", () => {
  it("returns bounded persisted intermediate outputs with internally consistent finding evidence counts", async () => {
    const workspace = await ensureDemoWorkspace();
    const dashboard = await getDashboard(workspace.projectId);
    const receipt = dashboard.analysisReceipt;
    expect(receipt.sourceType).toBeTruthy();
    expect(receipt.analyzer).toBeTruthy();
    expect(receipt.resolvedPackageCount).toBeGreaterThan(0);
    expect(receipt.graphEdgeCount).toBeGreaterThan(0);
    expect(receipt.correlatedFindingCount).toBe(receipt.evidenceBackedFindingCount + receipt.unknownFindingCount);
    expect(receipt.manifestDirectDependencyCount).toBeGreaterThanOrEqual(0);
  });
});
