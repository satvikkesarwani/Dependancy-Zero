import { describe, expect, it } from "vitest";
import { normalizeOsvVulnerability } from "./advisoryCorrelation";

describe("OSV advisory normalization", () => {
  it("prefers a GHSA alias while preserving affected and fixed version evidence", () => {
    const advisory = normalizeOsvVulnerability({
      id: "OSV-2026-DEMO",
      summary: "A precise fixture vulnerability",
      aliases: ["CVE-2026-12345", "GHSA-abcd-efgh-ijkl"],
      database_specific: { severity: "high" },
      affected: [{ package: { name: "lodash" }, ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "4.17.21" }] }] }],
    }, "lodash");
    expect(advisory).toEqual(expect.objectContaining({ externalId: "GHSA-abcd-efgh-ijkl", severity: "HIGH", fixedVersions: "4.17.21", affectedRange: ">= 0; range supplied by OSV" }));
  });

  it("returns null when no affected component is supplied", () => {
    expect(normalizeOsvVulnerability({ id: "OSV-empty", affected: [] }, "lodash")).toBeNull();
  });
});
