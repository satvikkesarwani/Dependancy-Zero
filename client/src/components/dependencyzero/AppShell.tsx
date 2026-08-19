import { BookOpenCheck, Boxes, ClipboardList, FileSearch, GitPullRequestArrow, LayoutDashboard, Menu, Network, PanelLeftClose, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";

const navItems = [
  { href: "/", label: "Control center", icon: LayoutDashboard },
  { href: "/findings", label: "Findings", icon: FileSearch },
  { href: "/remediations", label: "Remediation queue", icon: GitPullRequestArrow },
  { href: "/inventory", label: "SBOM inventory", icon: Boxes },
  { href: "/graph", label: "Dependency graph", icon: Network },
  { href: "/audit", label: "Audit trail", icon: ClipboardList },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const currentPath = location.split("?")[0];

  return (
    <div className="dz-app">
      <aside className={`dz-sidebar ${isOpen ? "dz-sidebar-open" : ""}`} aria-label="Primary navigation">
        <div className="dz-brand">
          <div className="dz-brand-mark"><ShieldCheck size={20} /></div>
          <div><strong>DependencyZero</strong><span>Evidence control plane</span></div>
          <button className="dz-mobile-close" onClick={() => setIsOpen(false)} aria-label="Close navigation"><PanelLeftClose size={18} /></button>
        </div>
        <nav>
          <p className="dz-nav-label">Workspace</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentPath === item.href;
            return <button key={item.href} onClick={() => { setLocation(item.href); setIsOpen(false); }} className={`dz-nav-item ${active ? "dz-nav-active" : ""}`}><Icon size={17} /><span>{item.label}</span></button>;
          })}
        </nav>
        <div className="dz-sidebar-note"><BookOpenCheck size={16} /><p><strong>Demo workspace</strong><span>Fixture-backed evidence. Every result identifies its scope and limitations.</span></p></div>
      </aside>
      <section className="dz-main-shell">
        <header className="dz-topbar">
          <button className="dz-menu-button" onClick={() => setIsOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="dz-project-switcher"><span className="dz-dot" />northstar-api <span className="dz-branch">main</span></div>
          <div className="dz-top-status"><span className="dz-live-dot" /> Evidence workspace active</div>
        </header>
        <main className="dz-main">{children}</main>
      </section>
    </div>
  );
}
