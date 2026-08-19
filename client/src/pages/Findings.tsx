import { AppShell } from "@/components/dependencyzero/AppShell";
import { StatePill, VerdictPill } from "@/components/dependencyzero/StatusPill";
import { trpc } from "@/lib/trpc";
import { Filter, Search, ShieldAlert } from "lucide-react";
import { useLocation } from "wouter";

export default function Findings() {
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const status = params.get("status") ?? undefined;
  const verdict = params.get("verdict") ?? undefined;
  const parsedProjectId = Number(params.get("projectId"));
  const projectId = Number.isInteger(parsedProjectId) && parsedProjectId > 0 ? parsedProjectId : undefined;
  const findings = trpc.dependencyZero.findings.useQuery({ projectId, status, verdict, page: 1, pageSize: 50 }, { refetchOnWindowFocus: false });
  const data = findings.data as any;
  const filterUrl = (key: string, value: string) => `/findings?${projectId ? `projectId=${projectId}&` : ""}${key}=${value}`;
  return <AppShell><section className="dz-page-heading dz-heading-compact"><div><p className="dz-eyebrow">Finding queue</p><h1>Prioritize evidence, not noise.</h1><p>{status ? `Filtered to ${status.toLowerCase()} records.` : verdict ? `Filtered to ${verdict.toLowerCase().replaceAll("_", " ")} evidence.` : "Every row links to the complete evidence and remediation record."}</p></div><button className="dz-outline-button" onClick={() => setLocation(projectId ? `/findings?projectId=${projectId}` : "/findings")}><Filter size={15} />Clear filters</button></section>{projectId ? <section className="dz-ingestion-note"><strong>Ingested repository</strong><span>Live advisory correlation is complete. Each <b>UNKNOWN</b> verdict intentionally keeps the runtime-evidence panel visible with its stated limitation.</span></section> : null}
  <section className="dz-filter-strip" aria-label="Finding filters"><span><Search size={16} />Filter state</span>{["ACTIONABLE", "REVIEW", "MONITOR"].map((state) => <button key={state} className={status === state ? "active" : ""} onClick={() => setLocation(filterUrl("status", state))}>{state}</button>)}{["REACHABLE", "POTENTIALLY_REACHABLE", "UNREACHABLE", "UNKNOWN"].map((state) => <button key={state} className={verdict === state ? "active" : ""} onClick={() => setLocation(filterUrl("verdict", state))}>{state.replaceAll("_", " ")}</button>)}</section>
  <section className="dz-panel dz-findings-panel">{findings.isLoading ? <div className="dz-empty">Loading correlated findings…</div> : findings.isError ? <div className="dz-error-state"><h2>Findings could not be loaded</h2><p>{findings.error.message}</p></div> : data.data.length === 0 ? <div className="dz-empty"><ShieldAlert size={22} /><h2>No findings match this evidence filter</h2><p>Choose another state to inspect a different decision record.</p></div> : <div className="dz-table-wrap"><table><thead><tr><th>Package</th><th>Advisory</th><th>Evidence</th><th>Decision</th><th /></tr></thead><tbody>{data.data.map((finding: any) => <tr key={finding.id}><td><strong>{finding.package.name}</strong><span className="dz-table-muted">{finding.package.version} · {finding.package.isDirect ? "direct" : "transitive"}</span></td><td><strong>{finding.advisory.externalId}</strong><span className="dz-table-muted">{finding.advisory.title}</span></td><td><VerdictPill verdict={finding.reachabilityVerdict} /><span className="dz-table-muted">{finding.confidence} confidence</span></td><td><StatePill state={finding.status} /></td><td><button className="dz-row-action" onClick={() => setLocation(`/findings/${finding.id}`)}>Open evidence →</button></td></tr>)}</tbody></table></div>}</section></AppShell>;
}
