import { parsePackageLock, validatePublicGitHubUrl } from "./dependencyParser";

const MAX_LOCKFILE_BYTES = 1_500_000;
const MAX_MANIFEST_BYTES = 300_000;

export type RepositorySnapshot = {
  repositoryUrl: string;
  defaultBranch: string;
  commitSha: string;
  sourceType: "GITHUB_URL" | "FIXTURE_ZIP";
  parsedDependencies: ReturnType<typeof parsePackageLock>;
  manifestDirectDependencies: string[];
};

function parseLockfileText(text: string, repositoryName: string) {
  if (Buffer.byteLength(text, "utf8") > MAX_LOCKFILE_BYTES) {
    throw new Error("package-lock.json exceeds the 1.5 MB analysis limit.");
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error("package-lock.json is not valid JSON.");
  }
  return parsePackageLock(decoded, repositoryName);
}

function parseManifestText(text: string) {
  if (Buffer.byteLength(text, "utf8") > MAX_MANIFEST_BYTES) throw new Error("package.json exceeds the 300 KB analysis limit.");
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error("package.json is not valid JSON.");
  }
  if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) throw new Error("package.json must contain an object.");
  const dependencies = (decoded as { dependencies?: unknown }).dependencies;
  if (dependencies === undefined) return [];
  if (!dependencies || typeof dependencies !== "object" || Array.isArray(dependencies)) throw new Error("package.json dependencies must be an object when present.");
  return Object.keys(dependencies as Record<string, unknown>).sort();
}

export async function fetchPublicGitHubSnapshot(repositoryUrl: string): Promise<RepositorySnapshot> {
  const { owner, repository, canonicalUrl } = validatePublicGitHubUrl(repositoryUrl);
  const request = (url: string) => fetch(url, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "DependencyZero-Demo-Scanner" },
    signal: AbortSignal.timeout(8_000),
  });
  const metadataResponse = await request(`https://api.github.com/repos/${owner}/${repository}`);
  if (!metadataResponse.ok) throw new Error(`GitHub repository lookup failed with ${metadataResponse.status}. Only publicly accessible repositories are supported.`);
  const metadata = await metadataResponse.json() as { default_branch?: string; pushed_at?: string };
  const branch = metadata.default_branch;
  if (!branch || !/^[A-Za-z0-9_.\/-]+$/.test(branch)) throw new Error("GitHub did not return a usable default branch.");
  const lockResponse = await request(`https://raw.githubusercontent.com/${owner}/${repository}/${encodeURIComponent(branch)}/package-lock.json`);
  if (!lockResponse.ok) throw new Error(`package-lock.json could not be retrieved from the default branch (${lockResponse.status}).`);
  const manifestResponse = await request(`https://raw.githubusercontent.com/${owner}/${repository}/${encodeURIComponent(branch)}/package.json`);
  if (!manifestResponse.ok) throw new Error(`package.json could not be retrieved from the default branch (${manifestResponse.status}).`);
  const [lockfileText, manifestText] = await Promise.all([lockResponse.text(), manifestResponse.text()]);
  return {
    repositoryUrl: canonicalUrl,
    defaultBranch: branch,
    commitSha: metadata.pushed_at ? `${branch}@${metadata.pushed_at}`.slice(0, 80) : `${branch}@unresolved`,
    sourceType: "GITHUB_URL",
    parsedDependencies: parseLockfileText(lockfileText, repository),
    manifestDirectDependencies: parseManifestText(manifestText),
  };
}

export function parseFixtureSnapshot(input: { sourceUrl: string; packageJson: string; lockfileJson: string }): RepositorySnapshot {
  const fixtureName = input.sourceUrl.replace(/^fixture:\/\//, "").replace(/[^A-Za-z0-9_.-]/g, "-") || "fixture";
  return {
    repositoryUrl: `fixture://${fixtureName}`,
    defaultBranch: "fixture",
    commitSha: `fixture-${Date.now()}`,
    sourceType: "FIXTURE_ZIP",
    parsedDependencies: parseLockfileText(input.lockfileJson, fixtureName),
    manifestDirectDependencies: parseManifestText(input.packageJson),
  };
}
