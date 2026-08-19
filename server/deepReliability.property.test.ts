import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { normalizeNpmPackagePath, parsePackageLock, validatePublicGitHubUrl } from "./dependencyParser";
import { parseFixtureSnapshot } from "./repositoryIngestion";

const packageName = fc.stringMatching(/^[a-z][a-z0-9-]{0,12}$/);
const packageNames = fc.uniqueArray(packageName, { minLength: 1, maxLength: 25 });

function lockfileFor(names: string[]) {
  return {
    name: "generated-fixture",
    lockfileVersion: 3,
    packages: {
      "": { name: "generated-fixture", version: "1.0.0" },
      ...Object.fromEntries(names.map((name, index) => [`node_modules/${name}`, { version: `${index + 1}.0.0`, license: "MIT" }])),
    },
  };
}

describe("deep dependency reliability properties", () => {
  it("preserves one direct provenance record for every generated direct package", () => {
    fc.assert(fc.property(packageNames, (names) => {
      const parsed = parsePackageLock(lockfileFor(names), "generated-fixture");
      expect(parsed).toHaveLength(names.length);
      expect(parsed.map((item) => item.name)).toEqual([...names].sort());
      expect(parsed.every((item) => item.isDirect && item.depth === 1 && item.pathToRoot === `generated-fixture → ${item.name}`)).toBe(true);
      expect(new Set(parsed.map((item) => `${item.name}@${item.version}`)).size).toBe(parsed.length);
    }), { numRuns: 300 });
  });

  it("retains a bounded, correctly ordered path-to-root for generated transitive edges", () => {
    fc.assert(fc.property(fc.uniqueArray(packageName, { minLength: 2, maxLength: 2 }), (names) => {
      const [parent, child] = names;
      const parsed = parsePackageLock({
        name: "generated-fixture",
        lockfileVersion: 3,
        packages: {
          "": { name: "generated-fixture", version: "1.0.0" },
          [`node_modules/${parent}`]: { version: "1.0.0" },
          [`node_modules/${parent}/node_modules/${child}`]: { version: "2.0.0" },
        },
      }, "generated-fixture");
      const transitive = parsed.find((item) => item.name === child);
      expect(transitive).toMatchObject({ name: child, version: "2.0.0", isDirect: false, depth: 2, pathToRoot: `generated-fixture → ${parent} → ${child}` });
      expect(parsed[0]?.depth).toBe(1);
      expect(parsed[1]?.depth).toBe(2);
    }), { numRuns: 300 });
  });

  it("keeps package manifests and lockfile graphs consistent for every generated fixture", () => {
    fc.assert(fc.property(packageNames, (names) => {
      const snapshot = parseFixtureSnapshot({
        sourceUrl: "fixture://generated-fixture.zip",
        packageJson: JSON.stringify({ name: "generated-fixture", dependencies: Object.fromEntries(names.map((name) => [name, "^1.0.0"])) }),
        lockfileJson: JSON.stringify(lockfileFor(names)),
      });
      expect(snapshot.manifestDirectDependencies).toEqual([...names].sort());
      expect(snapshot.parsedDependencies.map((item) => item.name).sort()).toEqual([...names].sort());
    }), { numRuns: 250 });
  });

  it("rejects traversal-like package paths and canonicalizes every generated valid public GitHub URL", () => {
    fc.assert(fc.property(packageName, packageName, (owner, repository) => {
      const parsed = validatePublicGitHubUrl(`https://github.com/${owner}/${repository}`);
      expect(parsed).toEqual({ owner, repository, canonicalUrl: `https://github.com/${owner}/${repository}` });
      expect(normalizeNpmPackagePath(`node_modules/${owner}/../${repository}`)).toBeNull();
      expect(normalizeNpmPackagePath(`packages/${owner}`)).toBeNull();
    }), { numRuns: 250 });
  });
});
