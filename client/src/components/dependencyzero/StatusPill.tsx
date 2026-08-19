import { titleize, verdictClass, type ReachabilityVerdict } from "@/lib/dependencyzero";

export function VerdictPill({ verdict }: { verdict: ReachabilityVerdict }) {
  return <span className={`dz-pill ${verdictClass(verdict)}`}>{verdict}</span>;
}

export function StatePill({ state }: { state: string }) {
  const tone = state === "ACTIONABLE" || state === "FAILED" || state === "REJECTED" ? "dz-pill-risk" : state === "AWAITING_APPROVAL" || state === "REVIEW" ? "dz-pill-review" : state === "DELIVERED" || state === "RESOLVED" || state === "PASSED" ? "dz-pill-safe" : "dz-pill-unknown";
  return <span className={`dz-pill ${tone}`}>{titleize(state)}</span>;
}
