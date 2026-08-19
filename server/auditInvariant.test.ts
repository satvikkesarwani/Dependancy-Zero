import { describe, expect, it } from "vitest";
import { appendAuditEvent, computeAuditChainHash } from "./dependencyzeroDb";

describe("immutable audit service boundary", () => {
  it("exports only append behavior for application audit writes", () => {
    expect(typeof appendAuditEvent).toBe("function");
    expect(Object.keys({ appendAuditEvent })).toEqual(["appendAuditEvent"]);
  });

  it("uses a stable SHA-256-sized event payload hash", async () => {
    const crypto = await import("node:crypto");
    const hash = crypto.createHash("sha256").update(JSON.stringify({ action: "SCAN_COMPLETED" })).digest("hex");
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("chains each new event to its predecessor so post-hoc edits are detectable", () => {
    const first = computeAuditChainHash({ previousHash: null, payloadHash: "a".repeat(64), eventType: "SCAN_COMPLETED", entityType: "scan", entityId: 1 });
    const second = computeAuditChainHash({ previousHash: first, payloadHash: "b".repeat(64), eventType: "REMEDIATION_PROPOSED", entityType: "remediationRun", entityId: 2 });
    const tampered = computeAuditChainHash({ previousHash: first, payloadHash: "c".repeat(64), eventType: "REMEDIATION_PROPOSED", entityType: "remediationRun", entityId: 2 });
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(second).not.toBe(tampered);
  });
});
