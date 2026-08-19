import { describe, expect, it } from "vitest";
import { completedValidationGateCount } from "./dependencyzeroDb";

describe("external repository remediation safety", () => {
  it("never marks validation gates as passed merely because an AI candidate exists for an external repository", () => {
    expect(completedValidationGateCount("https://github.com/acme/production-api")).toBe(0);
    expect(completedValidationGateCount("fixture://uploaded-package-lock.zip")).toBe(0);
  });

  it("keeps the demonstrator's deterministic fixture gates explicitly scoped to the configured fixture repository", () => {
    expect(completedValidationGateCount("https://github.com/onlycode-labs/northstar-api")).toBe(8);
  });
});
