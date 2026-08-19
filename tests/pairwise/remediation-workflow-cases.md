# DependencyZero Pairwise Remediation Coverage

The model in `remediation-workflow.pict` is executed here with a deterministic greedy pairwise generator because the local `pypict` package could not be built in this environment. Constraints match the product guard: an approval is invalid whenever any deterministic validation prerequisite fails.

| # | Reachability | RuntimeEvidence | CandidateVersion | GraphResolution | Lockfile | VulnerabilityState | Tests | Policy | HumanDecision | Expected result |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | REACHABLE | OBSERVED | EXISTS | RESOLVES | VALID | RESOLVED | PASS | PASS | APPROVE | Record approval and allow verified delivery only after every deterministic gate passes. |
| 2 | REACHABLE | NOT_OBSERVED | MISSING | CONFLICTS | INVALID | AFFECTED | FAIL | FAIL | REJECT | Record rejection with reason; keep delivery blocked. |
| 3 | POTENTIALLY_REACHABLE | NOT_AVAILABLE | EXISTS | RESOLVES | VALID | AFFECTED | FAIL | FAIL | REQUEST_ANOTHER_CANDIDATE | Record review request; keep delivery blocked. |
| 4 | UNREACHABLE | FAILED | MISSING | CONFLICTS | INVALID | RESOLVED | PASS | PASS | REQUEST_ANOTHER_CANDIDATE | Record review request; keep delivery blocked. |
| 5 | UNKNOWN | NOT_OBSERVED | EXISTS | RESOLVES | VALID | RESOLVED | PASS | PASS | REJECT | Record rejection with reason; keep delivery blocked. |
| 6 | UNKNOWN | OBSERVED | EXISTS | CONFLICTS | INVALID | RESOLVED | FAIL | FAIL | REQUEST_ANOTHER_CANDIDATE | Record review request; keep delivery blocked. |
| 7 | POTENTIALLY_REACHABLE | NOT_AVAILABLE | MISSING | RESOLVES | INVALID | RESOLVED | PASS | PASS | REJECT | Record rejection with reason; keep delivery blocked. |
| 8 | UNREACHABLE | FAILED | EXISTS | RESOLVES | VALID | AFFECTED | PASS | FAIL | REJECT | Record rejection with reason; keep delivery blocked. |
| 9 | POTENTIALLY_REACHABLE | OBSERVED | MISSING | CONFLICTS | VALID | AFFECTED | FAIL | PASS | REJECT | Record rejection with reason; keep delivery blocked. |
| 10 | UNKNOWN | NOT_AVAILABLE | MISSING | CONFLICTS | VALID | AFFECTED | PASS | PASS | REJECT | Record rejection with reason; keep delivery blocked. |
| 11 | REACHABLE | FAILED | EXISTS | RESOLVES | VALID | RESOLVED | FAIL | PASS | REQUEST_ANOTHER_CANDIDATE | Record review request; keep delivery blocked. |
| 12 | POTENTIALLY_REACHABLE | NOT_OBSERVED | EXISTS | RESOLVES | VALID | RESOLVED | PASS | PASS | APPROVE | Record approval and allow verified delivery only after every deterministic gate passes. |
| 13 | UNREACHABLE | NOT_OBSERVED | EXISTS | RESOLVES | VALID | RESOLVED | FAIL | PASS | REQUEST_ANOTHER_CANDIDATE | Record review request; keep delivery blocked. |
| 14 | UNREACHABLE | NOT_AVAILABLE | EXISTS | RESOLVES | VALID | RESOLVED | PASS | PASS | APPROVE | Record approval and allow verified delivery only after every deterministic gate passes. |
| 15 | UNKNOWN | FAILED | EXISTS | RESOLVES | VALID | RESOLVED | PASS | PASS | APPROVE | Record approval and allow verified delivery only after every deterministic gate passes. |
| 16 | REACHABLE | NOT_AVAILABLE | EXISTS | RESOLVES | VALID | RESOLVED | PASS | PASS | APPROVE | Record approval and allow verified delivery only after every deterministic gate passes. |
| 17 | POTENTIALLY_REACHABLE | FAILED | EXISTS | RESOLVES | VALID | RESOLVED | PASS | PASS | APPROVE | Record approval and allow verified delivery only after every deterministic gate passes. |
| 18 | UNREACHABLE | OBSERVED | EXISTS | RESOLVES | VALID | RESOLVED | PASS | PASS | APPROVE | Record approval and allow verified delivery only after every deterministic gate passes. |

**Coverage:** 18 valid pairwise cases; all feasible value pairs are represented.