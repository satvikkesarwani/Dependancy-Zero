import { describe, expect, it } from "vitest";
import { normalizeNpmPackagePath, parsePackageLock, validatePublicGitHubUrl } from "./dependencyParser";

describe("npm lockfile parser", () => {
  it("builds direct and transitive path-to-root evidence", () => {
    const packages = parsePackageLock({
      lockfileVersion: 3,
      packages: {
        "": { name: "northstar-api", version: "1.0.0" },
        "node_modules/express": { version: "4.18.2", license: "MIT" },
        "node_modules/express/node_modules/lodash": { version: "4.17.20" },
        "node_modules/@scope/secure-lib": { version: "2.1.0" },
      },
    }, "northstar-api");
    expect(packages).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "express", isDirect: true, pathToRoot: "northstar-api → express" }),
      expect.objectContaining({ name: "lodash", isDirect: false, depth: 2, pathToRoot: "northstar-api → express → lodash" }),
      expect.objectContaining({ name: "@scope/secure-lib", isDirect: true }),
    ]));
  });

  it("rejects malformed GitHub URLs at the ingestion boundary", () => {
    expect(() => validatePublicGitHubUrl("http://github.com/onlycode-labs/northstar-api")).toThrow();
    expect(() => validatePublicGitHubUrl("https://github.com/onlycode-labs/northstar-api/tree/main")).toThrow();
    expect(validatePublicGitHubUrl("https://github.com/onlycode-labs/northstar-api")).toEqual({
      owner: "onlycode-labs",
      repository: "northstar-api",
      canonicalUrl: "https://github.com/onlycode-labs/northstar-api",
    });
  });

  it("normalizes scoped package paths without accepting traversal segments", () => {
    expect(normalizeNpmPackagePath("node_modules/@scope/package")).toBe("@scope/package");
    expect(normalizeNpmPackagePath("node_modules/package/../../secret")).toBeNull();
  });
});
