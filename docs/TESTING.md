# DependencyZero Test Evidence

| Test layer | Artifact | Evidence provided |
| --- | --- | --- |
| Type contracts | `pnpm check` | API, UI, and persistence types compile together. |
| Unit and contract | `server/*.test.ts` | Parser boundaries, advisory normalization, audit immutability, tRPC contracts, and advisor constraints. |
| Property-based | `server/dependencyzero.property.test.ts` | Dependency-path normalization and non-skippable gate invariants over generated inputs. |
| Safety regression | `server/remediationSafety.test.ts` | External repositories begin with zero completed deterministic validation gates. |
| Pairwise | `tests/pairwise/remediation-workflow.pict` and generated cases | Covers feasible interactions among reachability, runtime evidence, six validation conditions, and human decisions. |
| Browser flow | `scripts/e2e_dependencyzero.py` | Two-file manifest/lockfile ZIP upload, parsing, live OSV correlation, `UNKNOWN` limitations, dashboard routing, dependency-graph provenance, approval boundary, delivery state, and audit-chain verification. |
| Browser review action | `scripts/e2e_remediation_review.py` | Request-another-candidate action records an event and leaves approval/delivery blocked. |
| Remediation decision matrix | `scripts/e2e_remediation_decision_matrix.py` | Fresh guarded-candidate approval, rejection with reason, revision request, terminal-state disabling, invalid finding reference, empty filter, and transient query error/retry recovery. |
| Keyboard navigation | `scripts/e2e_keyboard_navigation.py` | Visible focus and Enter-key behavior across ingestion, filters, finding evidence, guarded-remediation controls (proposal, disabled approval, rejection, request-another), graph, audit, and mobile navigation. |
| Responsive visual QA | Captured workspace renders | Home, Findings, Finding Detail, Graph, Inventory, Remediations, and Audit checked at 320px, 768px, 1024px, and 1440px; compact tables retain their horizontal-scroll container on narrow views. |

The release commands are listed in the root README. Browser tests use the live development server and real UI controls rather than direct database mutation.

For the high-volume hardening matrix, reproduced defect history, generated-case counts, and release criteria, see [`DEEP_TEST_REPORT.md`](DEEP_TEST_REPORT.md).
