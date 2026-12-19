import { GitBranch, LogOut, Menu, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import type { Pursuit } from "../api/pursuits";
import type { User } from "../api/auth";
import { useAuth } from "../auth/AuthContext";
import { overview, workspaceLinks } from "../navigation";
import Button from "./Button";
import "./Sidebar.css";

export default function Sidebar({ user, pursuits, create }: { user: User; pursuits: Pursuit[]; create: () => void }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    drawer.current?.close();
  }, [location]);

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await logout();
      void navigate("/login", { replace: true });
    } catch {
      setError("Unable to sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const brand = (
    <Link className="brand" to={overview.to}>
      <GitBranch size={18} aria-hidden="true" /> slfapi
    </Link>
  );

  const panel = (
    <div className="sidebar-panel">
      <div className="sidebar-heading">
        {brand}
        <Button className="close-drawer" aria-label="Close menu" onClick={() => drawer.current?.close()}>
          <X aria-hidden="true" />
        </Button>
      </div>
      <nav aria-label="Main navigation">
        {workspaceLinks.map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to}>
            <Icon size={16} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <nav className="sidebar-repos" aria-label="Repositories">
        <div>
          <Link to="/pursuits">Repositories</Link>
          <Button aria-label="Create pursuit" title="Create pursuit" onClick={() => {
            drawer.current?.close();
            create();
          }}><Plus size={15} aria-hidden="true" /></Button>
        </div>
        {pursuits.map(p => <NavLink key={p.id} to={"/pursuits/" + p.id}>{p.name}</NavLink>)}
      </nav>
      <div className="sidebar-footer">
        <Link to="/account" className="sidebar-user" title={user.email}>
          <span className="avatar" aria-hidden="true">{user.email[0].toUpperCase()}</span>
          <span><strong>{user.email.split("@")[0]}</strong>{user.email}</span>
        </Link>
        <Button onClick={signOut} disabled={busy} aria-busy={busy} aria-label={busy ? "Signing out…" : "Sign out"} title="Sign out">
          <LogOut size={16} aria-hidden="true" />
        </Button>
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );

  return (
    <>
      <aside className="sidebar">{panel}</aside>
      <header className="mobile-header">
        {brand}
        <Button aria-label="Open menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
          <Menu aria-hidden="true" />
        </Button>
      </header>
      <dialog ref={drawer} className="sidebar-drawer" aria-label="Navigation menu"
        onClick={(event) => {
          if (event.target === event.currentTarget) drawer.current?.close();
        }}
      >
        {panel}
      </dialog>
    </>
  );
}
