import { ArrowLeft, GitBranch, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { formatDuration, type Repository, type RepoProps } from "../api/repository";
import { statusLabels } from "../api/pursuits";
import { ApiError } from "../api/request";
import { useAuth } from "../auth/AuthContext";
import { Readme, Releases, Reflections } from "./repository/Journal";
import Commits from "./repository/Commits";
import Branches from "./repository/Branches";
import { Issues, Milestones } from "./repository/Goals";
import { RepositoryRoutines } from "./RoutinesPage";
import "./RepositoryPage.css";

const tabs = [
  { slug: "readme", label: "README", Panel: Readme },
  { slug: "commits", label: "Commits", Panel: Commits },
  { slug: "routines", label: "Routines", Panel: RepositoryRoutines },
  { slug: "issues", label: "Issues", Panel: Issues },
  { slug: "milestones", label: "Milestones", Panel: Milestones },
  { slug: "branches", label: "Branches", Panel: Branches },
  { slug: "releases", label: "Releases", Panel: Releases },
  { slug: "reflections", label: "Reflections", Panel: Reflections },
] as const;

export default function RepositoryPage() {
  const { pursuitId, tab = "readme" } = useParams();
  const selected = tabs.find(item => item.slug === tab);
  if (!selected) return <Navigate replace to={`/pursuits/${pursuitId}`} />;
  return <RepositoryView key={pursuitId} path={`/pursuits/${pursuitId}`} selected={selected} />;
}

function RepositoryView({ path, selected }: { path: string; selected: typeof tabs[number] }) {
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

  const duration = repo.commits.reduce((total, commit) => total + commit.duration, 0);
  const completed = repo.milestones.filter(m => m.completed).length;
  const openIssues = repo.issues.filter(issue => !issue.closed).length;
  const slug = repo.name.toLowerCase().trim().replace(/\s+/g, "-");

  return (
    <section className="repo">
      <Link className="back-link" to="/pursuits"><ArrowLeft size={14} aria-hidden="true" />Back to pursuits</Link>
      <header className="repo-line">
        <div className="repo-group">
          <h1>{repo.name}</h1>
          <span className="repo-slug">/{slug}</span>
        </div>
        <div className="repo-group repo-actions">
          <label className="branch-picker">
            <GitBranch size={14} aria-hidden="true" />
            <select aria-label="Current branch" value={repo.active_branch} disabled={busy}
              onChange={e => void save("/branch", { name: e.target.value }, "PUT")}>
              <option>main</option>
              {repo.branches.filter(b => b.state === "open").map(b => <option key={b.id}>{b.name}</option>)}
            </select>
          </label>
          <select aria-label="Pursuit status" value={repo.status} disabled={busy}
            onChange={e => void save("", {
              name: repo.name, objective: repo.objective, skills: repo.skills, status: e.target.value,
            }, "PUT")}>
            {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          {selected.slug !== "commits" && <Link className="primary" to={path + "/commits?new=1"}>
            <Plus size={14} aria-hidden="true" />Log commit
          </Link>}
        </div>
      </header>
      {repo.objective && <p className="repo-objective">{repo.objective}</p>}
      <div className="repo-stats">
        <span>Time invested <b>{formatDuration(duration)}</b></span>
        <span>Contributions <b>{repo.commits.length}</b></span>
        <span>Milestones <b>{completed}/{repo.milestones.length}</b></span>
        <span>Open issues <b>{openIssues}</b></span>
      </div>
      <nav className="repo-tabs" aria-label="Pursuit sections">
        {tabs.map(item => (
          <Link key={item.slug} to={path + "/" + item.slug} onClick={() => setError("")}
            aria-current={selected === item ? "page" : undefined}>
            {item.label}
            {item.slug !== "readme" && item.slug !== "routines" && <span>{repo[item.slug].length}</span>}
          </Link>
        ))}
      </nav>
      {error && <p role="alert" className="repo-error">{error}</p>}
      <div aria-busy={busy}>
        <Panel repo={repo} save={save} busy={busy} />
      </div>
    </section>
  );
}
