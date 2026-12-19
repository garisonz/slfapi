import { ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { statusLabels, type Pursuit } from "../api/pursuits";
import { useAuth } from "../auth/AuthContext";
import Button from "../components/Button";
import PursuitDialog, { type PursuitAction } from "../components/PursuitDialog";
import "./PursuitsPage.css";

export default function PursuitsPage() {
  const { api } = useAuth();
  const [pursuits, setPursuits] = useState<Pursuit[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [action, setAction] = useState<PursuitAction | null>(null);

  useEffect(() => {
    if (loadFailed) return;
    const controller = new AbortController();
    api<Pursuit[]>("/pursuits", { signal: controller.signal })
      .then(rows => { if (!controller.signal.aborted) setPursuits(rows); })
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [api, loadFailed]);

  function finish(saved?: Pursuit) {
    if (!pursuits || !action) return;
    if (action.mode === "delete") {
      setPursuits(pursuits.filter(p => p.id !== action.pursuit.id));
    } else if (saved) {
      setPursuits(action.mode === "create"
        ? [saved, ...pursuits]
        : pursuits.map(p => p.id === saved.id ? saved : p));
    }
    setAction(null);
  }

  return (
    <section className="pursuits">
      <header>
        <h1>Pursuits</h1>
        {pursuits && (
          <Button className="pursuit-button" onClick={() => setAction({ mode: "create" })}>
            <Plus size={16} aria-hidden="true" /> Create pursuit
          </Button>
        )}
      </header>
      {loadFailed ? (
        <p role="alert">
          Couldn’t load your pursuits.{" "}
          <Button className="text-link" onClick={() => setLoadFailed(false)}>Try again</Button>
        </p>
      ) : !pursuits ? (
        <p role="status">Loading pursuits…</p>
      ) : pursuits.length === 0 ? (
        <div className="pursuit-empty">
          <h2>What would you like to work on?</h2>
          <p>Create your first pursuit to keep a goal and the skills you’re practicing together.</p>
          <Link className="text-link" to="/concept-guide">
            See an example in the Concept Guide <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <ul className="pursuit-list">
          {pursuits.map(pursuit => (
            <li key={pursuit.id}>
              <div className="pursuit-summary">
                <h2><Link to={`/pursuits/${pursuit.id}`}>{pursuit.name}</Link></h2>
                <span className="pursuit-status">{statusLabels[pursuit.status]}</span>
              </div>
              <div className="pursuit-actions">
                <Button aria-label={`Edit ${pursuit.name}`} title="Edit pursuit"
                  onClick={() => setAction({ mode: "edit", pursuit })}>
                  <Pencil size={16} aria-hidden="true" />
                </Button>
                <Button aria-label={`Delete ${pursuit.name}`} title="Delete pursuit"
                  onClick={() => setAction({ mode: "delete", pursuit })}>
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </div>
              {pursuit.objective && <p>{pursuit.objective}</p>}
              {pursuit.skills.length > 0 && (
                <ul className="pursuit-skills" aria-label="Skills">
                  {pursuit.skills.map(skill => <li key={skill}>{skill}</li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {action && <PursuitDialog action={action} onCancel={() => setAction(null)} onSuccess={finish} />}
    </section>
  );
}
