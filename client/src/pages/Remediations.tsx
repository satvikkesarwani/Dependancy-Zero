import { AppShell } from "@/components/dependencyzero/AppShell";
import { StatePill } from "@/components/dependencyzero/StatusPill";
import { formatTimestamp } from "@/lib/dependencyzero";
import { trpc } from "@/lib/trpc";
import { GitPullRequestArrow, ShieldCheck } from "lucide-react";
import { useLocation } from "wouter";

export default function Remediations() {
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const status = params.get("status") as any;
  const remediations = trpc.dependencyZero.remediations.useQuery({ status: status ?? undefined, page: 1, pageSize: 50 }, { refetchOnWindowFocus: false });
  const data = remediations.data as any;
  return <AppShell><section className="dz-page-heading dz-heading-compact"><div><p className="dz-eyebrow">Human-controlled delivery</p><h1>Remediation queue.</h1><p>Every candidate is traced through deterministic gates before it can request human approval.</p></div><div className="dz-lock-note"><ShieldCheck size={17} />No direct repository mutation</div></section><section className="dz-filter-strip"><span>Delivery state</span>{["AWAITING_APPROVAL", "DELIVERED", "REJECTED", "PROPOSED"].map((state) => <button key={state} className={status === state ? "active" : ""} onClick={() => setLocation(`/remediations?status=${state}`)}>{state.replaceAll("_", " ")}</button>)}<button onClick={() => setLocation("/remediations")}>All</button></section><section className="dz-panel dz-findings-panel">{remediations.isLoading ? <div className="dz-empty">Loading remediation queue…</div> : data?.data.length ? <div className="dz-table-wrap"><table><thead><tr><th>Package</th><th>Candidate</th><th>Workflow state</th><th>Last event</th><th /></tr></thead><tbody>{data.data.map((run: any) => <tr key={run.id}><td><strong>{run.package.name}</strong><span className="dz-table-muted">Finding #{run.finding.id}</span></td><td><strong>{run.currentVersion} → {run.candidateVersion}</strong><span className="dz-candidate-source">{run.rationale.includes("Advisor source: LLM_VALIDATED") ? "AI candidate · schema-bounded" : "Deterministic fallback"}</span><span className="dz-table-muted dz-rationale-clamp">{run.rationale}</span></td><td><StatePill state={run.status} /></td><td>{formatTimestamp(run.updatedAt)}</td><td><button className="dz-row-action" onClick={() => setLocation(`/findings/${run.finding.id}`)}><GitPullRequestArrow size={15} />Review gates</button></td></tr>)}</tbody></table></div> : <div className="dz-empty"><h2>No remediation records match this filter</h2><p>Choose another delivery state to inspect proposals, approvals, or verified pull requests.</p></div>}</section></AppShell>;
}
