# DependencyZero

DependencyZero is an explainable dependency vulnerability management platform for security and engineering teams. It combines repository dependency inventory, live OSV advisory correlation, precise reachability labels, permanently visible runtime-evidence limitations, guarded AI-assisted remediation, mandatory human approval, and a tamper-evident audit ledger.

## What the demo proves

The application provides an end-to-end evidence flow: a user ingests a public GitHub URL or fixture ZIP, DependencyZero reads bounded `package.json` and `package-lock.json` data without executing repository code, reconciles declared direct dependencies with the resolved lockfile graph, stores direct and transitive dependency paths, correlates available packages against OSV, and labels new findings as `UNKNOWN` until code or runtime evidence exists. The finding screen presents the reason trace, dependency path, reachability verdict, confidence, method, limitations, runtime workload state, and remediation gates together.

The remediation path is intentionally guarded. An AI advisor may propose a package version, but cannot create a repository change. A candidate must progress through the fixed sequence of deterministic gates—candidate proposed, version exists, registry metadata valid, dependency graph resolves, lockfile valid, vulnerability resolved, tests pass, and policy satisfied—before a human approval action can enable verified pull-request delivery. For externally ingested repositories, every validation gate begins unproven; the deterministic fixture is visibly scoped to the demonstrator.

## Technology

| Layer | Implementation |
| --- | --- |
| Client | React 19, TypeScript, Wouter, Tailwind CSS 4, Radix-based UI primitives |
| Server | Express 4, tRPC 11, Zod validation |
| Persistence | MySQL/TiDB through Drizzle ORM |
| Dependency parsing | Bounded npm `package.json` and `package-lock.json` parsing; manifest-to-lockfile reconciliation; ZIP extraction in the browser; no repository code execution |
| Advisory source | OSV batch API, normalized to OSV/CVE/GHSA identifiers |
| AI advisor | Server-side structured output, schema validation, fixed-version bounding, deterministic fallback |
| Verification | Vitest, fast-check property tests, generated pairwise matrix, Playwright browser flows |

## Local setup

The managed project environment injects its database and authentication configuration. For local development, install dependencies and run the development server.

```bash
pnpm install
pnpm dev
```

Run the deterministic test suite and browser workflows with:

```bash
pnpm check
pnpm test
python3 scripts/generate_pairwise_matrix.py
python3 scripts/e2e_dependencyzero.py
python3 scripts/e2e_remediation_review.py
python3 scripts/e2e_keyboard_navigation.py
python3 scripts/e2e_deep_browser_validation.py
python3 scripts/e2e_remediation_decision_matrix.py
```

The browser tests require Chromium and a running local server. The primary flow creates `/tmp/dependencyzero-browser-fixture.zip` from `tests/fixtures/package.json` and `tests/fixtures/package-lock.json` before uploading it through the same visible UI used in the demo.

## Truthful product boundaries

DependencyZero does not execute uploaded or remote repository code. It only reads supported manifests and lockfiles. The current hosted demonstration does not push to GitHub; a delivered pull request is explicitly labelled as simulated. Runtime tracing remains permanently visible even when unavailable, with a limitation label instead of a silent omission. Live OSV correlation establishes advisory exposure, not reachability; newly ingested repository findings are marked `UNKNOWN` until additional evidence exists.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/DEMO_RUNBOOK.md`](docs/DEMO_RUNBOOK.md), and [`docs/TESTING.md`](docs/TESTING.md) for submission-ready detail.

The deep reliability campaign, including 1,700 generated cases and automated browser health checks, is documented in [`docs/DEEP_TEST_REPORT.md`](docs/DEEP_TEST_REPORT.md).
