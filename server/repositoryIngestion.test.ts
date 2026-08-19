import { describe, expect, it } from "vitest";
import { ingestRepository } from "./dependencyzeroDb";
import { parseFixtureSnapshot } from "./repositoryIngestion";

const lockfile = JSON.stringify({
  name: "ingestion-fixture",
  lockfileVersion: 3,
  packages: {
    "": { name: "ingestion-fixture", version: "1.0.0" },
    "node_modules/express": { version: "4.18.2", license: "MIT" },
    "node_modules/express/node_modules/lodash": { version: "4.17.20", license: "MIT" },
  },
});

const manifest = JSON.stringify({
  name: "ingestion-fixture",
  dependencies: { express: "^4.18.2" },
});

describe("repository ingestion", () => {
  it("extracts a fixture manifest and lockfile into direct and transitive dependency evidence", () => {
    const snapshot = parseFixtureSnapshot({ sourceUrl: "fixture://ingestion-fixture.zip", packageJson: manifest, lockfileJson: lockfile });
    expect(snapshot.sourceType).toBe("FIXTURE_ZIP");
    expect(snapshot.manifestDirectDependencies).toEqual(["express"]);
    expect(snapshot.parsedDependencies).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "express", isDirect: true }),
      expect.objectContaining({ name: "lodash", isDirect: false, pathToRoot: expect.stringContaining("express → lodash") }),
    ]));
  });

  it("persists a safe fixture dependency graph and emits an ingestion record", async () => {
    const result = await ingestRepository({
      sourceType: "FIXTURE_ZIP",
      sourceUrl: `fixture://vitest-ingestion-${Date.now()}.zip`,
      packageJson: manifest,
      lockfileJson: lockfile,
      idempotencyKey: `vitest-ingestion-${Date.now()}-graph`,
    });
    expect(result.replayed).toBe(false);
    expect(result.packageCount).toBe(2);
    expect(result.graphEdges).toBe(2);
    expect(result.scan.status).toBe("SUCCEEDED");
  });

  it("rejects an invalid package manifest without attempting dependency analysis", () => {
    expect(() => parseFixtureSnapshot({ sourceUrl: "fixture://invalid-manifest.zip", packageJson: "{not-json", lockfileJson: lockfile })).toThrow("package.json is not valid JSON.");
  });
});
