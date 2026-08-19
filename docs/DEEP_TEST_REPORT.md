# DependencyZero Deep Test Report

## Objective

This hardening pass verifies that DependencyZero works through its full evidence workflow rather than only through a handful of demonstration clicks. The campaign combines deterministic server contracts, high-volume property testing, and automated Playwright browser workflows. Every browser test interacts with the same public interface used in the demo; it does not mutate the database directly to simulate a result.

## Executed Test Matrix

| Layer | Coverage | Executed cases | Acceptance rule |
| --- | --- | ---: | --- |
| Generated remediation invariants | All four gate states across the fixed ten-gate sequence | 300 | Delivery is possible only when every ordered gate is `PASSED`. |
| Generated npm path normalization | Scoped and unscoped package paths | 300 | Valid node-module paths canonicalize to one package identity. |
| Generated direct dependency graphs | 1–25 unique direct package entries | 300 | Every resolved package has one direct, ordered root path. |
| Generated transitive graphs | Two-level direct/transitive paths | 300 | Depth, directness, and path-to-root remain internally consistent. |
| Generated manifest/lockfile reconciliation | 1–25 declared dependencies | 250 | Manifest declarations match the resolved fixture graph. |
| Generated GitHub URL and traversal rejection | Valid owner/repository values with traversal-like path variants | 250 | Valid URLs canonicalize; traversal-like package paths are rejected. |
| Server contracts and regressions | Parsing, audit chain, protected API, remediation, OSV, receipt | 28 named checks | Contracts, audit integrity, and owner boundaries hold. |
| Playwright deep browser campaign | 12 routes × 4 viewports; metrics; nav; filters; guardrails; invalid ZIP; console/network monitoring | 88 browser assertions | No error state, console error, or HTTP 5xx response occurs. |
| Playwright decision and recovery matrix | Fresh approval, reject-with-reason, request-another, terminal state, persisted audit events, invalid reference, empty filter, injected transient query failure and explicit retry | 9 workflow assertions | Each guarded decision records or blocks correctly, adds a visible audit event, and the user-visible retry path recovers after a temporary failure. |

The generative portion alone executes **1,700 cases**, which exceeds the requested 150-case threshold by more than an order of magnitude. It is complemented by 97 browser assertions and 28 named server checks.

## Fault Found and Fixed

The deep Playwright campaign found a React controlled-input warning when the ingestion panel changed from the GitHub URL field to the fixture ZIP field. The two input variants occupied the same render position, allowing React to reuse an input whose control mode had changed. The correction gives each variant a stable distinct key, preventing that transition. The repeat browser campaign completed with no console errors and no server failures.

| Defect | Detection | Correction | Regression evidence |
| --- | --- | --- | --- |
| Controlled input became uncontrolled when switching ingestion modes | Playwright captured a React browser-console error | Distinct keys for GitHub URL and fixture ZIP input variants | The invalid fixture ZIP browser path now passes without console errors. |
| Database-backed test timing varied under parallel file execution | Combined deep suite exceeded a 5-second per-test limit while the isolated test passed | Serialized Vitest files so database operations do not contend | Full 12-file suite passed after the change. |

## Explainability Improvement

The control center now includes a **Backend analysis receipt**. It renders persisted server results for input source, declared direct dependencies, resolved packages, graph edges, correlated findings, reachability classifications, and correlation state. The text explicitly states that these results establish scan evidence rather than prove exploitability. A server contract test validates the receipt’s internal consistency, and the Playwright campaign asserts that it renders in the UI.

## Release Acceptance Criteria

The release candidate is acceptable for demo review when all conditions below are true.

| Criterion | Verification command or workflow |
| --- | --- |
| Type safety | `pnpm check` returns successfully. |
| Deep server reliability | `pnpm test` passes all 12 server test files, including 1,700 generated cases. |
| Primary end-to-end evidence flow | `python3 scripts/e2e_dependencyzero.py` passes. |
| Review workflow | `python3 scripts/e2e_remediation_review.py` passes. |
| Keyboard accessibility | `python3 scripts/e2e_keyboard_navigation.py` passes. |
| Deep browser health | `python3 scripts/e2e_deep_browser_validation.py` passes with no console errors or HTTP 5xx responses. |
| Guarded decisions and recovery | `python3 scripts/e2e_remediation_decision_matrix.py` passes; its 503 diagnostics are intentionally injected and filtered only within that fault-injection test. |
| Visual review | Review the control center, findings, detail, graph, inventory, remediations, and audit views at 320px, 768px, 1024px, and 1440px. |
