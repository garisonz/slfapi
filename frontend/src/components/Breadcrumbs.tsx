import { Plus, Search, Timer, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useMatch } from "react-router";
import type { Pursuit } from "../api/pursuits";
import { useAuth } from "../auth/AuthContext";
import { overview, workspaceLinks } from "../navigation";

function SessionTimer({ expiresAt }: { expiresAt: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  return (
    <span className="session-timer" role="timer" aria-label="Time until sign-out" title="Time until sign-out">
      <Timer size={14} aria-hidden="true" />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

function WorkspaceSearch({ pursuits }: { pursuits: Pursuit[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const links = [
    ...workspaceLinks,
    ...pursuits.map(p => ({ label: p.name, to: "/pursuits/" + p.id })),
  ].filter(item => item.label.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!document.querySelector("dialog[open]")) dialog.current?.showModal();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return <>
    <button className="open-search" aria-label="Search workspace" onClick={() => dialog.current?.showModal()}>
      <Search size={14} aria-hidden="true" /> <span>Search…</span><kbd>{navigator.platform.startsWith("Mac") ? "⌘K" : "Ctrl K"}</kbd>
    </button>
    <dialog className="workspace-search" ref={dialog} aria-label="Search workspace" onClose={() => setQuery("")}>
      <div>
        <Search size={16} aria-hidden="true" />
        <input type="search" aria-label="Search pages and repositories" placeholder="Search pages and repositories"
          value={query} onChange={event => setQuery(event.target.value)} />
        <button aria-label="Close search" onClick={() => dialog.current?.close()}><X size={16} /></button>
      </div>
      {links.map(item => <Link key={item.to} to={item.to} onClick={() => dialog.current?.close()}>{item.label}</Link>)}
      {!links.length && <p>No matches found.</p>}
    </dialog>
  </>;
}

export default function Breadcrumbs({ pursuits, create }: { pursuits: Pursuit[]; create: () => void }) {
  const { expiresAt } = useAuth();
  const { pathname } = useLocation();
  const match = useMatch("/pursuits/:pursuitId/:tab?");
  const pursuit = pursuits.find(p => p.id === match?.params.pursuitId);
  const current = workspaceLinks.find(item => item.to === pathname);
  const tab = match?.params.tab ?? "readme";

  return (
    <header className="workspace-bar">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <ol>
          {match ? <>
            <li><Link to="/pursuits">Pursuits</Link></li>
            {pursuit && <li><Link to={"/pursuits/" + pursuit.id}>{pursuit.name}</Link></li>}
            <li aria-current="page">{tab === "readme" ? "README" : tab[0].toUpperCase() + tab.slice(1)}</li>
          </> : <>
            {current !== overview && <li><Link to={overview.to}>Overview</Link></li>}
            <li aria-current="page">{current?.label}</li>
          </>}
        </ol>
      </nav>
      <div className="bar-actions">
        <WorkspaceSearch pursuits={pursuits} />
        {expiresAt && <SessionTimer expiresAt={expiresAt} />}
        {match ? <Link className="primary" to={`/pursuits/${match.params.pursuitId}/commits?new=1`}>
          <Plus size={14} aria-hidden="true" /> Log activity
        </Link> : current?.to !== "/pursuits" && <button className="primary" onClick={create}><Plus size={14} aria-hidden="true" /> Create pursuit</button>}
      </div>
    </header>
  );
}
