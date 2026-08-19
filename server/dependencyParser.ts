import { z } from "zod";

const lockEntrySchema = z.object({
  version: z.string().min(1).optional(),
  resolved: z.string().url().optional(),
  license: z.string().optional(),
  dev: z.boolean().optional(),
}).passthrough();

const lockfileSchema = z.object({
  name: z.string().optional(),
  lockfileVersion: z.number().finite(),
  packages: z.record(z.string(), lockEntrySchema).optional(),
}).passthrough();

export type ParsedDependency = {
  name: string;
  version: string;
  isDirect: boolean;
  depth: number;
  pathToRoot: string;
  source: "npm";
  license: string | null;
};

export function normalizeNpmPackagePath(packagePath: string) {
  const marker = "node_modules/";
  const lastMarker = packagePath.lastIndexOf(marker);
  if (lastMarker < 0) return null;
  const suffix = packagePath.slice(lastMarker + marker.length).replace(/^\/+|\/+$/g, "");
  if (!suffix || suffix.includes("..")) return null;
  const parts = suffix.split("/");
  if (parts[0]?.startsWith("@")) return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null;
  return parts[0] ?? null;
}

function depthFromPath(packagePath: string) {
  return packagePath.split("node_modules/").length - 1;
}

function parentPath(packagePath: string) {
  const markerIndex = packagePath.lastIndexOf("/node_modules/");
  if (markerIndex < 0) return "";
  return packagePath.slice(0, markerIndex);
}

function buildPathToRoot(packagePath: string, rootName: string) {
  const chain: string[] = [];
  let cursor = packagePath;
  while (cursor) {
    const packageName = normalizeNpmPackagePath(cursor);
    if (packageName) chain.unshift(packageName);
    cursor = parentPath(cursor);
  }
  return [rootName, ...chain].join(" → ");
}

export function parsePackageLock(raw: unknown, repositoryName = "repository"): ParsedDependency[] {
  const lockfile = lockfileSchema.parse(raw);
  if (!lockfile.packages) {
    throw new Error("The lockfile does not contain a packages map. Lockfile v2 or newer is required for graph extraction.");
  }

  const parsed = new Map<string, ParsedDependency>();
  for (const [packagePath, entry] of Object.entries(lockfile.packages)) {
    const name = normalizeNpmPackagePath(packagePath);
    if (!name || !entry.version) continue;
    const depth = depthFromPath(packagePath);
    const isDirect = depth === 1;
    const identity = `${name}@${entry.version}`;
    const candidate: ParsedDependency = {
      name,
      version: entry.version,
      isDirect,
      depth,
      pathToRoot: buildPathToRoot(packagePath, repositoryName),
      source: "npm",
      license: entry.license ?? null,
    };
    const existing = parsed.get(identity);
    if (!existing || candidate.depth < existing.depth) parsed.set(identity, candidate);
  }
  return Array.from(parsed.values()).sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name));
}

export function validatePublicGitHubUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.hostname !== "github.com") {
    throw new Error("Only canonical public https://github.com/owner/repository URLs are accepted.");
  }
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length !== 2 || !segments.every((segment) => /^[A-Za-z0-9_.-]+$/.test(segment))) {
    throw new Error("The GitHub URL must identify exactly one public owner/repository pair.");
  }
  return { owner: segments[0], repository: segments[1], canonicalUrl: `https://github.com/${segments[0]}/${segments[1]}` };
}
