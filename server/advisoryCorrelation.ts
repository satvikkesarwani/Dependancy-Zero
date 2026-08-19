type OsvAffected = {
  package?: { name?: string };
  ranges?: Array<{ type?: string; events?: Array<{ introduced?: string; fixed?: string; last_affected?: string }> }>;
};

type OsvVulnerability = {
  id: string;
  summary?: string;
  aliases?: string[];
  database_specific?: { severity?: string };
  severity?: Array<{ type?: string; score?: string }>;
  affected?: OsvAffected[];
};

export type NormalizedAdvisory = {
  externalId: string;
  title: string;
  severity: string;
  affectedRange: string;
  fixedVersions: string;
  source: "OSV";
  sourceUrl: string;
};

export function normalizeOsvVulnerability(vulnerability: OsvVulnerability, packageName: string): NormalizedAdvisory | null {
  if (!vulnerability.id || !Array.isArray(vulnerability.affected)) return null;
  const matched = vulnerability.affected.find((affected) => affected.package?.name === packageName) ?? vulnerability.affected[0];
  if (!matched) return null;
  const events = matched.ranges?.flatMap((range) => range.events ?? []) ?? [];
  const fixedVersions = events.flatMap((event) => event.fixed ? [event.fixed] : []).filter((value, index, values) => values.indexOf(value) === index);
  const affectedRange = events.map((event) => {
    if (event.introduced && event.fixed) return `>= ${event.introduced}, < ${event.fixed}`;
    if (event.introduced && event.last_affected) return `>= ${event.introduced}, <= ${event.last_affected}`;
    if (event.introduced) return `>= ${event.introduced}`;
    return "range supplied by OSV";
  }).join("; ") || "OSV reports an affected version range";
  const aliases = vulnerability.aliases ?? [];
  const externalId = aliases.find((alias) => alias.startsWith("GHSA-")) ?? aliases.find((alias) => alias.startsWith("CVE-")) ?? vulnerability.id;
  return {
    externalId,
    title: vulnerability.summary?.trim() || `OSV advisory ${vulnerability.id}`,
    severity: vulnerability.database_specific?.severity?.toUpperCase() || "UNKNOWN",
    affectedRange,
    fixedVersions: fixedVersions.join(", ") || "No fixed version supplied by the source",
    source: "OSV",
    sourceUrl: `https://osv.dev/vulnerability/${encodeURIComponent(vulnerability.id)}`,
  };
}

export async function queryOsv(packageName: string, version: string): Promise<NormalizedAdvisory[]> {
  const response = await fetch("https://api.osv.dev/v1/query", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ package: { name: packageName, ecosystem: "npm" }, version }),
    signal: AbortSignal.timeout(7_000),
  });
  if (!response.ok) throw new Error(`OSV advisory query failed with ${response.status}.`);
  const body = await response.json() as { vulns?: OsvVulnerability[] };
  return (body.vulns ?? []).map((vulnerability) => normalizeOsvVulnerability(vulnerability, packageName)).filter((value): value is NormalizedAdvisory => Boolean(value));
}
