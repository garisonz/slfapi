import { GitBranch } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import type { Repository, RepoProps } from "../api/repository";
import { statusLabels } from "../api/pursuits";
import { ApiError } from "../api/request";
import { useAuth } from "../auth/AuthContext";
import Breadcrumbs from "../components/Breadcrumbs";
import { Readme, Releases, Reflections } from "./repository/Journal";
import Commits from "./repository/Commits";
import Branches from "./repository/Branches";
import { Issues, Milestones } from "./repository/Goals";
import "./RepositoryPage.css";

const tabs = [
  { slug: "readme", label: "README", Panel: Readme },
  { slug: "commits", label: "Commits", Panel: Commits },
  { slug: "issues", label: "Issues", Panel: Issues },
  { slug: "milestones", label: "Milestones", Panel: Milestones },
  { slug: "branches", label: "Branches", Panel: Branches },
  { slug: "releases", label: "Releases", Panel: Releases },
  { slug: "reflections", label: "Reflections", Panel: Reflections },
];

export default function RepositoryPage() {
  const { pursuitId, tab = "readme" } = useParams();
  const selected = tabs.find(item => item.slug === tab);
  if (!selected) return <Navigate replace to={`/pursuits/${pursuitId}`} />;
  return <Workspace key={pursuitId} path={`/pursuits/${pursuitId}`} selected={selected} />;
}

function Workspace({ path, selected }: { path: string; selected: typeof tabs[number] }) {
  const { api } = useAuth();
  const [repo, setRepo] = useState<Repository>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { Panel } = selected;

  useEffect(() => {
    const controller = new AbortController();
    api<Repository>(path + "/repository", { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setRepo(data); })
      .catch(cause => {
        if (!controller.signal.aborted) setError(cause instanceof ApiError && [404, 422].includes(cause.status)
          ? "Pursuit not found." : "Unable to load this pursuit.");
      });
    return () => controller.abort();
  }, [api, path, attempt]);

  const save: RepoProps["save"] = async (suffix, body, method = "POST") => {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      await api(path + suffix, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      try {
        setRepo(await api<Repository>(path + "/repository"));
      } catch {
        setRepo(undefined);
        setError("Saved. Reload the pursuit to see your changes.");
      }
      return true;
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Couldn’t save changes. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!repo) return error ? (
    <section className="repo">
      <p role="alert">{error}</p>
      <button onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</button>{" "}
      <Link to="/pursuits">Back to pursuits</Link>
    </section>
  ) : <p role="status">Loading pursuit…</p>;

  return (
    <section className="repo">
      <Breadcrumbs pursuitName={repo.name} />
      <header className="repo-line">
        <div className="repo-group">
          <h1>{repo.name}</h1>
          <span className="repo-badge">{statusLabels[repo.status]}</span>
        </div>
        <label className="branch-picker">
          <GitBranch size={16} aria-hidden="true" />
          <select aria-label="Current branch" value={repo.active_branch} disabled={busy}
            onChange={e => void save("/branch", { name: e.target.value }, "PUT")}>
            <option>main</option>
            {repo.branches.filter(b => b.state === "open").map(b => <option key={b.id}>{b.name}</option>)}
          </select>
        </label>
      </header>
      {repo.objective && <p className="repo-objective">{repo.objective}</p>}
      <nav className="repo-tabs" aria-label="Pursuit sections">
        {tabs.map(item => (
          <Link key={item.slug} to={path + "/" + item.slug} onClick={() => setError("")}
            aria-current={selected === item ? "page" : undefined}>{item.label}</Link>
        ))}
      </nav>
      {error && <p role="alert" className="repo-error">{error}</p>}
      <div aria-busy={busy}>
        <Panel repo={repo} save={save} busy={busy} />
      </div>
    </section>
  );
}
