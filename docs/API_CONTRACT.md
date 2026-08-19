# DependencyZero API Contract

The application uses tRPC procedures defined in `server/routers.ts`. Inputs are Zod-validated and response types flow directly to the React client.

## Access boundary

The anonymous `dependencyZero.*` procedures support the explicitly labelled public demonstration workspace. Production consumers should use `dependencyZero.workspace.*`, a protected, typed surface that requires an authenticated session and verifies the caller owns the requested project before returning or changing data. This authenticated surface includes dashboard, findings, finding detail, SBOM inventory, graph, remediations, audit, integrity verification, ingestion, advisory correlation, proposal, and decision procedures.

| Procedure | Purpose | Key contract rule |
| --- | --- | --- |
| `dependencyZero.dashboard` | Returns interactive risk metrics, recent findings, and scan summary. | Metric counts link to filtered records in the client. |
| `dependencyZero.ingestRepository` | Creates an idempotent graph scan from a validated GitHub URL or ZIP-derived `package.json` and `package-lock.json` text. | Treats inputs as data; no repository code execution. |
| `dependencyZero.correlateAdvisories` | Batches supported dependency versions through OSV. | A failed lookup is not converted to a safe result. |
| `dependencyZero.findings` / `finding` | Lists or opens the full evidence record. | Every finding carries a reason trace and one exact reachability label. |
| `dependencyZero.inventory` | Returns paginated package inventory. | Preserves direct/transitive and quarantine state. |
| `dependencyZero.proposeRemediation` | Produces a bounded AI/deterministic candidate. | New external repositories remain `VALIDATING` with zero completed gates. |
| `dependencyZero.decideRemediation` | Approves, rejects, or requests another candidate. | Delivery cannot occur before every gate passes and approval is explicit. |
| `dependencyZero.audit` / `auditIntegrity` | Reads the ledger and verifies its hash chain. | No procedure edits or deletes an event. |

Mutation procedures accept idempotency keys wherever repeated browser or network requests might otherwise create duplicate scan or remediation records.

The authenticated workspace mutation procedures preserve the same idempotency and gate constraints as the public demo procedures; access control is additive, not a different workflow contract.
