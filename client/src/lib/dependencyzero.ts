export type ReachabilityVerdict = "REACHABLE" | "POTENTIALLY_REACHABLE" | "UNREACHABLE" | "UNKNOWN";

export function titleize(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function verdictClass(verdict: ReachabilityVerdict) {
  return {
    REACHABLE: "dz-pill-risk",
    POTENTIALLY_REACHABLE: "dz-pill-review",
    UNREACHABLE: "dz-pill-safe",
    UNKNOWN: "dz-pill-unknown",
  }[verdict];
}

export function formatTimestamp(value?: string | Date | null) {
  if (!value) return "Not recorded";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function createIdempotencyKey(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}
