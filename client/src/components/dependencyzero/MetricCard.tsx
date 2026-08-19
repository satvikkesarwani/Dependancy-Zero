import type { LucideIcon } from "lucide-react";

export function MetricCard({ label, value, detail, icon: Icon, onClick, tone = "ink" }: { label: string; value: string | number; detail: string; icon: LucideIcon; onClick: () => void; tone?: "ink" | "risk" | "review" | "safe" }) {
  return (
    <button className={`dz-metric dz-metric-${tone}`} onClick={onClick} data-testid={`metric-${label.toLowerCase().replaceAll(" ", "-")}`}>
      <span className="dz-metric-top"><span>{label}</span><Icon aria-hidden="true" size={18} /></span>
      <strong>{value}</strong>
      <small>{detail}<span aria-hidden="true"> →</span></small>
    </button>
  );
}
