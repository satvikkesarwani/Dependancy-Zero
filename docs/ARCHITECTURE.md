# DependencyZero Architecture

## System flow

```text
GitHub URL or fixture ZIP
        │
        ▼
Bounded manifest / lockfile parser ──► direct + transitive graph
        │                                      │
        ▼                                      ▼
   OSV advisory correlation ─────────► explainable finding record
                                                │
                         ┌──────────────────────┼──────────────────────┐
                         ▼                      ▼                      ▼
                 reachability verdict    runtime evidence       reason trace
                         │                      │                      │
                         └──────────────► guarded remediation ◄─────────┘
                                                │
                                                ▼
            deterministic gates → human approval → simulated verified PR delivery
                                                │
                                                ▼
                              append-only event + hash-chain ledger
```

## Trust boundaries

| Boundary | Design control |
| --- | --- |
| Repository input | Public GitHub URLs and ZIP-derived lockfiles are bounded, validated, and parsed as data. No repository code is executed. |
| Advisory data | OSV responses are normalized into advisory, affected-range, fixed-version, and source fields; lookup failure is surfaced rather than inferred as safe. |
| Reachability | The exact verdict set is `REACHABLE`, `POTENTIALLY_REACHABLE`, `UNREACHABLE`, and `UNKNOWN`. Findings always include confidence, method, and limitations. |
| Runtime evidence | The panel always renders. Missing tracing is an explicit `NOT_AVAILABLE` limitation, not an omission. |
| AI advisor | Structured responses are schema-validated and bounded to allowed fixed versions. AI output is proposal data only. |
| Repository mutation | No direct mutation exists in the demo. Human approval is required before the terminal simulated-delivery state. |
| Audit record | The server exposes no update/delete operation for audit events. New events hold a payload hash, predecessor hash, and chain hash; the UI validates the chain. |

## Main records

`securityProjects`, `scans`, `packages`, and `dependencyEdges` represent inventory provenance. `advisories`, `findings`, and `runtimeEvidence` hold the decision record. `remediationRuns`, `validationGates`, `approvals`, and `pullRequests` represent remediation progression. `auditEvents` is an append-only, hash-linked ledger.

## External-repository safety rule

Only the named deterministic fixture can represent completed validation gates in the demonstration. Any newly ingested repository creates a remediation run in `VALIDATING` with zero completed validation gates. This prevents an AI proposal or advisory match from being presented as tested, policy-compliant, or eligible for delivery.
