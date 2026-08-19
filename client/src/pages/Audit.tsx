import { AppShell } from "@/components/dependencyzero/AppShell";
import { formatTimestamp, titleize } from "@/lib/dependencyzero";
import { trpc } from "@/lib/trpc";
import { LockKeyhole } from "lucide-react";

export default function Audit() {
  const audit = trpc.dependencyZero.audit.useQuery({ page: 1, pageSize: 100 }, { refetchOnWindowFocus: false });
  const integrity = trpc.dependencyZero.auditIntegrity.useQuery(undefined, { refetchOnWindowFocus: false });
  const data = audit.data as any;
  return <AppShell><section className="dz-page-heading dz-heading-compact"><div><p className="dz-eyebrow">Append-only record</p><h1>Immutable audit trail.</h1><p>Events cannot be edited or deleted through DependencyZero. New events are cryptographically linked to their predecessor so tampering is detectable.</p></div><div className="dz-lock-note"><LockKeyhole size={17} />{integrity.data?.valid ? `${integrity.data.sealedCount} sealed events verified` : "Ledger verification pending"}</div></section>{integrity.data ? <section className={integrity.data.valid ? "dz-integrity dz-integrity-valid" : "dz-integrity dz-integrity-invalid"}><strong>{integrity.data.valid ? "Hash chain verified" : "Hash chain requires review"}</strong><span>{integrity.data.sealedCount} sealed event(s) were checked. {integrity.data.legacyCount} pre-seal record(s) retain payload hashes but no chain baseline.</span></section> : null}<section className="dz-panel dz-audit-list">{audit.isLoading ? <div className="dz-empty">Loading signed event records…</div> : data?.data.map((event: any) => <article className="dz-audit-row" key={event.id}><div className="dz-audit-dot" /><div><strong>{titleize(event.eventType)}</strong><p>{event.entityType} #{event.entityId} · {formatTimestamp(event.createdAt)}</p><code>{event.chainHash ? `chain ${event.chainHash.slice(0, 24)}…` : `legacy payload ${event.payloadHash.slice(0, 24)}…`}</code></div><pre>{JSON.stringify(event.payloadJson, null, 2)}</pre></article>)}</section></AppShell>;
}
