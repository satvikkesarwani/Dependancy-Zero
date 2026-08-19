# Pairwise Test Design — Guarded Remediation Workflow

The model in `remediation-workflow.pict` defines the cross-product of reachability, runtime evidence, candidate validity, deterministic validation gates, and human decision. It is used to ensure that a successful human approval is only tested in a fully validated state and that every negative gate condition is paired with representative evidence states.

| Expected outcome | Required condition |
|---|---|
| Verified PR delivery can be recorded | Candidate exists, graph resolves, lockfile is valid, vulnerability is resolved, tests pass, policy passes, and a human selects **APPROVE**. |
| Delivery remains blocked | Any deterministic gate fails or remains incomplete. |
| Request another candidate remains non-mutating | A human selects **REQUEST_ANOTHER_CANDIDATE** after a candidate is proposed. |
| Rejection produces an audit record | A human selects **REJECT** with a reason. |

The browser flow validates the user-facing approval boundary. The property-based suite validates that no reordered, shortened, or partially passing gate list can unlock verified PR delivery.
