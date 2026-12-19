import { ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router";
import { statusLabels } from "../api/pursuits";
import { useWorkspace } from "../components/useWorkspace";
import Button from "../components/Button";
import "./PursuitsPage.css";

export default function PursuitsPage() {
  const { pursuits, loadFailed, retry, openDialog } = useWorkspace();

  return (
    <section className="pursuits">
      <header>
        <h1>Pursuits</h1>
        {pursuits && (
          <Button className="pursuit-button" onClick={() => openDialog({ mode: "create" })}>
            <Plus size={16} aria-hidden="true" /> Create pursuit
          </Button>
        )}
      </header>
      {loadFailed ? (
        <p role="alert">
          Couldn’t load your pursuits.{" "}
          <Button className="text-link" onClick={retry}>Try again</Button>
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
                  onClick={() => openDialog({ mode: "edit", pursuit })}>
                  <Pencil size={16} aria-hidden="true" />
                </Button>
                <Button aria-label={`Delete ${pursuit.name}`} title="Delete pursuit"
                  onClick={() => openDialog({ mode: "delete", pursuit })}>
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
    </section>
  );
}
