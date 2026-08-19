import { AppShell } from "@/components/dependencyzero/AppShell";
import { StatePill } from "@/components/dependencyzero/StatusPill";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { toast } from "sonner";

export default function Inventory() {
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const quarantineStatus = params.get("quarantineStatus") as "CLEAR" | "QUARANTINED" | "REVIEW" | null;
  const parsedProjectId = Number(params.get("projectId"));
  const projectId = Number.isInteger(parsedProjectId) && parsedProjectId > 0 ? parsedProjectId : undefined;
  const inventory = trpc.dependencyZero.inventory.useQuery({ projectId, quarantineStatus: quarantineStatus ?? undefined, page: 1, pageSize: 50 }, { refetchOnWindowFocus: false });
  const correlate = trpc.dependencyZero.correlateAdvisories.useMutation({
    onSuccess: (result) => { toast.success("Live OSV correlation completed", { description: `${result.findingsCreated} findings were created. New repository findings remain UNKNOWN until reachability evidence exists.` }); inventory.refetch(); },
    onError: (error) => toast.error("OSV correlation could not complete", { description: error.message }),
  });
  const data = inventory.data as any;
  return <AppShell><section className="dz-page-heading dz-heading-compact"><div><p className="dz-eyebrow">Continuous inventory</p><h1>SBOM with decision context.</h1><p>Package inventory stays connected to vulnerability and remediation state. A live advisory match is not treated as reachability proof.</p></div><div className="dz-header-actions">{projectId ? <><button className="dz-primary-button" onClick={() => correlate.mutate({ projectId })} disabled={correlate.isPending}>{correlate.isPending ? "Checking OSV" : "Correlate live OSV"}</button><button className="dz-outline-button" onClick={() => setLocation(`/findings?projectId=${projectId}`)}>View project findings</button></> : null}<button className="dz-outline-button" onClick={() => setLocation("/inventory")}>Show demo workspace</button></div></section>{projectId ? <section className="dz-ingestion-note"><strong>New repository scope</strong><span>Live OSV results will render as <b>UNKNOWN</b> until static or runtime reachability evidence is collected.</span></section> : null}<section className="dz-filter-strip"><span>Quarantine state</span>{["CLEAR", "REVIEW", "QUARANTINED"].map((state) => <button key={state} className={quarantineStatus === state ? "active" : ""} onClick={() => setLocation(`/inventory?${projectId ? `projectId=${projectId}&` : ""}quarantineStatus=${state}`)}>{state}</button>)}</section><section className="dz-panel dz-findings-panel">{inventory.isLoading ? <div className="dz-empty">Loading inventory…</div> : <div className="dz-table-wrap"><table><thead><tr><th>Package</th><th>Source & license</th><th>Dependency</th><th>Vulnerability state</th><th>Remediation</th><th>Quarantine</th></tr></thead><tbody>{data?.data.map((pkg: any) => <tr key={pkg.id}><td><strong>{pkg.name}</strong><span className="dz-table-muted">{pkg.version}</span></td><td>{pkg.source}<span className="dz-table-muted">{pkg.license ?? "License pending"}</span></td><td>{pkg.isDirect ? "Direct" : "Transitive"}</td><td><StatePill state={pkg.vulnerabilityState} /></td><td><StatePill state={pkg.remediationStatus} /></td><td><StatePill state={pkg.quarantineStatus} /></td></tr>)}</tbody></table></div>}</section></AppShell>;
}
