# DependencyZero Demo Video Runbook

## Recording objective

> Show why DependencyZero makes dependency decisions explainable: it separates advisory exposure from reachability, never hides missing runtime evidence, and refuses to mutate a repository without gates and human approval.

## Five-minute recording sequence

| Time | Screen and action | Judge takeaway |
| --- | --- | --- |
| 0:00–0:30 | Control center: introduce the five clickable metrics and decision loop. | The dashboard is operational, not a static summary. |
| 0:30–1:15 | Click **Actionable findings**, then open the lodash finding. | A finding has a package/advisory trace, path-to-root, verdict, confidence, method, and limitation. |
| 1:15–1:45 | Point out the runtime evidence panel. | Evidence is always shown; its scope and non-exploitability limitation are explicit. |
| 1:45–2:30 | Show a `POTENTIALLY_REACHABLE` finding and its unavailable runtime panel. | The product says `UNKNOWN`/limited evidence instead of inventing certainty. |
| 2:30–3:20 | Open remediation gates. Explain the fixed order and show that approval is disabled until gates pass. | AI is constrained; deterministic validation—not model confidence—controls progression. |
| 3:20–3:50 | Use **Request another candidate** or **Reject with reason**. | Human review is a real state transition, not a cosmetic button. |
| 3:50–4:20 | Upload `tests/fixtures/package-lock.json` as a ZIP through **Ingest repository** and run **Correlate live OSV**. | The platform builds direct/transitive inventory from a real lockfile without running untrusted code. |
| 4:20–4:45 | Open the new finding and point to `UNKNOWN` plus the no-runtime-workload limitation. | Advisory correlation does not overclaim reachability. |
| 4:45–5:00 | Open Audit trail and show **Hash chain verified**. | Every scan, proposal, decision, and delivery event is traceable and tamper-evident. |

## Pre-recording checklist

Run `pnpm test`, `python3 scripts/e2e_dependencyzero.py`, and `python3 scripts/e2e_remediation_review.py`. Confirm the Audit page reports **Hash chain verified**. Use the fixture ZIP flow if a repeatable ingestion demonstration is required. Avoid claiming GitHub delivery: the current demo labels delivery as simulated.
