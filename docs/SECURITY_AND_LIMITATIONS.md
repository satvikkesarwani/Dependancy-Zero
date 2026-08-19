# Security, Threat Model, and Known Limitations

## Threat model

| Threat | Control | Residual boundary |
| --- | --- | --- |
| Malicious repository content | Parses only supported manifest/lockfile data; no cloning, package installation, or code execution. | Parser support is currently npm-focused. |
| Unsafe AI upgrade proposal | Structured server-side output, Zod schema validation, fixed-version constraints, and deterministic gates. | AI text remains advisory and may require human review. |
| Advisory overclaim | Distinguishes advisory exposure from reachability and uses `UNKNOWN` for incomplete evidence. | Live OSV availability affects correlation freshness. |
| Missing runtime data hidden from reviewers | Runtime panel always renders with workload, status, symbols, and limitation. | The demo does not execute containerized workloads for arbitrary repositories. |
| Bypassed repository mutation | No direct GitHub mutation is implemented. The terminal delivery record is visibly simulated and blocked by gates plus human approval. | A production GitHub App integration must add scoped OAuth, branch protections, and a real CI validation runner. |
| Audit alteration | Append-only application interface, payload hash, predecessor hash, chain hash, and visible verifier. | The hash chain detects database-level alteration but does not replace infrastructure access controls. |

## Current demonstration limitations

The demo accepts public GitHub URL metadata and fixture ZIP lockfiles, but it intentionally does not process private repositories, execute tests, install packages, or create a GitHub pull request. The deterministic fixture simulates validated gates for the scripted demonstration; external repository candidates explicitly begin in `VALIDATING`. These limitations are surfaced in the interface and audit record instead of being represented as completed security checks.

## Production hardening path

A full deployment should add organization-scoped GitHub App installation, encrypted per-tenant credentials, asynchronous scan jobs, isolated ephemeral runners, OSV response caching and retry policy, a proper policy engine, role-based authorization, rate limiting, alerts, SIEM export, immutable storage retention, and CI-backed pull-request delivery. These integrations are intentionally not simulated as present capabilities in this repository.
