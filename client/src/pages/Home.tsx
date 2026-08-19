import { AppShell } from "@/components/dependencyzero/AppShell";
import { MetricCard } from "@/components/dependencyzero/MetricCard";
import { StatePill, VerdictPill } from "@/components/dependencyzero/StatusPill";
import { createIdempotencyKey, formatTimestamp } from "@/lib/dependencyzero";
import { trpc } from "@/lib/trpc";
import { Activity, ArchiveX, ArrowUpRight, Clock3, GitPullRequestArrow, Play, ShieldAlert, Upload } from "lucide-react";
import JSZip from "jszip";
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";

export default function Home() {
  const [, setLocation] = useLocation();
  const dashboard = trpc.dependencyZero.dashboard.useQuery(undefined, { refetchOnWindowFocus: false });
  const bootstrap = trpc.dependencyZero.bootstrapDemo.useQuery(undefined, { refetchOnWindowFocus: false });
  const scan = trpc.dependencyZero.startDemoScan.useMutation({
    onSuccess: () => { toast.success("Fixture repository scan completed", { description: "The immutable audit trail now includes this scan." }); dashboard.refetch(); },
    onError: (error) => toast.error("Scan could not be started", { description: error.message }),
  });
  const ingest = trpc.dependencyZero.ingestRepository.useMutation({
    onSuccess: (result) => { toast.success("Repository dependency graph created", { description: `${result.packageCount} packages were parsed without executing repository code.` }); setLocation(`/inventory?projectId=${result.project.id}`); },
    onError: (error) => toast.error("Repository ingestion failed", { description: error.message }),
  });
  const data = dashboard.data as any;
  const isLoading = bootstrap.isLoading || dashboard.isLoading;

  return <AppShell>
    <section className="dz-page-heading">
      <div><p className="dz-eyebrow">Security decision workspace</p><h1>From alert volume to verified action.</h1><p>Each finding carries the path, evidence, limitation, and remediation state required to make a defendable decision.</p></div>
      <div className="dz-header-actions"><button className="dz-primary-button" onClick={() => scan.mutate({ projectId: data?.project?.id ?? 1, sourceType: "FIXTURE_ZIP", idempotencyKey: createIdempotencyKey("scan") })} disabled={scan.isPending || isLoading} data-testid="run-fixture-scan"><Play size={16} />{scan.isPending ? "Running scan" : "Run fixture scan"}</button><RepositoryIngestion onIngest={(payload) => ingest.mutate(payload)} pending={ingest.isPending} /></div>
    </section>
    {isLoading ? <DashboardSkeleton /> : dashboard.isError ? <section className="dz-error-state"><h2>Evidence workspace is unavailable</h2><p>{dashboard.error.message}</p><button onClick={() => dashboard.refetch()}>Retry connection</button></section> : <>
      <section className="dz-metric-grid" aria-label="Interactive risk summary">
        <MetricCard label="Actionable findings" value={data.metrics.actionableFindings} detail="Open findings with supported evidence" icon={ShieldAlert} tone="risk" onClick={() => setLocation("/findings?status=ACTIONABLE")} />
        <MetricCard label="Dormant alerts" value={data.metrics.dormantAlerts} detail="Unreachable in the analyzed graph" icon={ArchiveX} tone="safe" onClick={() => setLocation("/findings?verdict=UNREACHABLE")} />
        <MetricCard label="Average MTTR" value={`${data.metrics.averageMttrHours}h`} detail="Verified delivery sample window" icon={Clock3} tone="review" onClick={() => setLocation("/remediations?status=DELIVERED")} />
        <MetricCard label="Quarantined packages" value={data.metrics.quarantinedPackages} detail="Inventory entries requiring control" icon={Activity} tone="ink" onClick={() => setLocation("/inventory?quarantineStatus=QUARANTINED")} />
        <MetricCard label="Verified remediations" value={data.metrics.verifiedRemediations} detail="All gates and approval recorded" icon={GitPullRequestArrow} tone="safe" onClick={() => setLocation("/remediations?status=DELIVERED")} />
      </section>
      <section className="dz-grid-2">
        <article className="dz-panel dz-why-panel"><div className="dz-panel-header"><div><p className="dz-eyebrow">The decision loop</p><h2>Every status has a reason.</h2></div><span className="dz-mini-label">Audit-first</span></div>
          <ol className="dz-decision-loop"><li><span>01</span><div><strong>Context</strong><p>Map the dependency path and advisory range.</p></div></li><li><span>02</span><div><strong>Evidence</strong><p>Classify code reachability and record runtime scope.</p></div></li><li><span>03</span><div><strong>Guardrails</strong><p>Validate a candidate before a human can approve delivery.</p></div></li></ol>
          <div className="dz-principle"><strong>AI proposes. Evidence verifies. People approve.</strong><span>The product never silently converts incomplete evidence into a safe result.</span></div>
        </article>
        <article className="dz-panel"><div className="dz-panel-header"><div><p className="dz-eyebrow">Latest scan</p><h2>{data.lastScan?.status === "SUCCEEDED" ? "Analysis complete" : "Analysis state"}</h2></div><StatePill state={data.lastScan?.status ?? "QUEUED"} /></div>
          <dl className="dz-scan-facts"><div><dt>Repository</dt><dd>{data.project.repositoryUrl.replace("https://github.com/", "")}</dd></div><div><dt>Commit</dt><dd className="dz-mono">{data.lastScan?.commitSha?.slice(0, 12)}</dd></div><div><dt>Completed</dt><dd>{formatTimestamp(data.lastScan?.completedAt)}</dd></div><div><dt>Analyzer</dt><dd>{data.analysisReceipt?.analyzer ?? "Not available"}</dd></div></dl>
          <button className="dz-text-button" onClick={() => setLocation("/audit")}>Open scan record <ArrowUpRight size={15} /></button>
        </article>
      </section>
      <section className="dz-panel dz-analysis-receipt" aria-label="Backend analysis receipt"><div className="dz-panel-header"><div><p className="dz-eyebrow">Backend analysis receipt</p><h2>Show the intermediate evidence.</h2><p>These are persisted analysis outputs. They describe what the scan established—not a claim that every advisory is exploitable.</p></div><span className="dz-mini-label">TRACEABLE</span></div><dl className="dz-receipt-grid"><div><dt>Input source</dt><dd>{data.analysisReceipt?.sourceType ?? "Not available"}</dd></div><div><dt>Declared direct dependencies</dt><dd>{data.analysisReceipt?.manifestDirectDependencyCount ?? 0}</dd></div><div><dt>Resolved packages</dt><dd>{data.analysisReceipt?.resolvedPackageCount ?? 0}</dd></div><div><dt>Persisted graph edges</dt><dd>{data.analysisReceipt?.graphEdgeCount ?? 0}</dd></div><div><dt>Correlated findings</dt><dd>{data.analysisReceipt?.correlatedFindingCount ?? 0}</dd></div><div><dt>Reachability evidence</dt><dd>{data.analysisReceipt?.evidenceBackedFindingCount ?? 0} classified · {data.analysisReceipt?.unknownFindingCount ?? 0} unknown</dd></div></dl><div className="dz-receipt-note"><strong>Correlation state</strong><span>{data.analysisReceipt?.correlationState ?? "Not available"}</span><button className="dz-text-button" onClick={() => setLocation("/graph")}>Inspect graph provenance <ArrowUpRight size={15} /></button></div></section>
      <section className="dz-panel dz-findings-panel"><div className="dz-panel-header"><div><p className="dz-eyebrow">Prioritized evidence</p><h2>Recent findings</h2><p>Priorities are decision states, not severity-only labels.</p></div><button className="dz-outline-button" onClick={() => setLocation("/findings")}>View all findings</button></div>
        <div className="dz-table-wrap"><table><thead><tr><th>Package & advisory</th><th>Evidence verdict</th><th>Why it matters</th><th>Action</th></tr></thead><tbody>{data.recentFindings.map((finding: any) => <tr key={finding.id}><td><strong>{finding.package?.name ?? "Correlated package"}</strong><span className="dz-table-muted">{finding.advisory?.externalId} · {finding.reachabilityExplanation}</span></td><td><VerdictPill verdict={finding.reachabilityVerdict} /><span className="dz-table-muted">{finding.confidence} confidence</span></td><td><StatePill state={finding.status} /></td><td><button className="dz-row-action" onClick={() => setLocation(`/findings/${finding.id}`)}>Explain <ArrowUpRight size={14} /></button></td></tr>)}</tbody></table></div>
      </section>
    </>}
  </AppShell>;
}

function DashboardSkeleton() { return <div className="dz-skeleton-stack" aria-label="Loading evidence workspace" aria-busy="true"><div className="dz-skeleton dz-skeleton-heading" /><div className="dz-skeleton-grid">{Array.from({ length: 5 }).map((_, index) => <div className="dz-skeleton dz-skeleton-card" key={index} />)}</div><div className="dz-skeleton dz-skeleton-panel" /></div>; }

function RepositoryIngestion({ onIngest, pending }: { onIngest: (input: { sourceType: "GITHUB_URL" | "FIXTURE_ZIP"; sourceUrl: string; packageJson?: string; lockfileJson?: string; idempotencyKey: string }) => void; pending: boolean }) {
  const [sourceType, setSourceType] = useState<"GITHUB_URL" | "FIXTURE_ZIP">("GITHUB_URL");
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      if (sourceType === "GITHUB_URL") {
        onIngest({ sourceType, sourceUrl: repositoryUrl, idempotencyKey: createIdempotencyKey("github-ingest") });
        return;
      }
      if (!zipFile) throw new Error("Choose a fixture ZIP containing package-lock.json.");
      const archive = await JSZip.loadAsync(zipFile);
      const entryName = Object.keys(archive.files).find((name) => name.endsWith("package-lock.json"));
      const manifestEntryName = Object.keys(archive.files).find((name) => name.endsWith("package.json") && !name.endsWith("package-lock.json"));
      if (!entryName || !manifestEntryName) throw new Error("The ZIP must contain package.json and package-lock.json.");
      const lockfileJson = await archive.files[entryName]?.async("text");
      const packageJson = await archive.files[manifestEntryName]?.async("text");
      if (!lockfileJson || !packageJson) throw new Error("The package manifest files could not be read from the ZIP.");
      onIngest({ sourceType, sourceUrl: `fixture://${zipFile.name}`, packageJson, lockfileJson, idempotencyKey: createIdempotencyKey("zip-ingest") });
    } catch (error) {
      toast.error("Fixture could not be prepared", { description: error instanceof Error ? error.message : "Unknown ZIP processing error" });
    }
  };
  return <details className="dz-ingest"><summary><Upload size={15} />Ingest repository</summary><form onSubmit={submit}><div className="dz-ingest-toggle"><button type="button" className={sourceType === "GITHUB_URL" ? "active" : ""} onClick={() => setSourceType("GITHUB_URL")}>Public GitHub URL</button><button type="button" className={sourceType === "FIXTURE_ZIP" ? "active" : ""} onClick={() => setSourceType("FIXTURE_ZIP")}>Fixture ZIP</button></div>{sourceType === "GITHUB_URL" ? <label>Repository URL<input key="github-url" value={repositoryUrl} onChange={(event) => setRepositoryUrl(event.target.value)} placeholder="https://github.com/owner/repository" required /></label> : <label>Fixture ZIP<input key="fixture-zip" type="file" accept=".zip,application/zip" onChange={(event) => setZipFile(event.target.files?.[0] ?? null)} required /></label>}<p>DependencyZero reads package.json and package-lock.json as data only. It never executes repository code.</p><button className="dz-outline-button" type="submit" disabled={pending}>{pending ? "Building graph" : "Build dependency graph"}</button></form></details>;
}
