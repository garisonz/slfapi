import { useState } from "react";
import { Link } from "react-router";
import { onBranch, type RepoProps, type Repository } from "../../api/repository";
import { Editor, Empty } from "./Controls";

function History({ repo, branch }: { repo: Repository; branch: string }) {
  const commits = onBranch(repo, branch);
  return <section>
    <h3>{branch}</h3>
    <p>{commits.length} {commits.length === 1 ? "commit" : "commits"} · {commits.reduce((sum, c) => sum + c.duration, 0)} min</p>
    {commits.map(c => <div key={c.id}><code>{c.hash}</code> {c.title} · {c.duration} min</div>)}
  </section>;
}

export default function Branches({ repo, save, busy }: RepoProps) {
  const [creating, setCreating] = useState(false);
  const [compare, setCompare] = useState("");
  const [finish, setFinish] = useState("");
  const [verdict, setVerdict] = useState("adopted");
  return <>
    <div className="repo-line">
      <h2>Branches</h2>
      {!creating && <button className="primary" onClick={() => setCreating(true)}>New branch</button>}
    </div>
    {creating && <Editor cancel={() => setCreating(false)} busy={busy} label="Create and switch"
      submit={async form => {
        const name = String(form.get("name")).trim().replace(/^exp\//, "");
        if (await save("/branches", { name: "exp/" + name, hypothesis: form.get("hypothesis") })) setCreating(false);
      }}>
      <label>Experiment name
        <input name="name" required maxLength={60} placeholder="exp/morning-practice" />
      </label>
      <small>Use letters, numbers, periods, dashes or underscores. We’ll add exp/ for you.</small>
      <label>What are you testing?<textarea name="hypothesis" maxLength={10000} /></label>
    </Editor>}
    <div className="repo-row">
      <div className="repo-line">
        <h3>main</h3>
        {repo.active_branch === "main" ? <span className="repo-badge">Current</span>
          : <button disabled={busy} onClick={() => void save("/branch", { name: "main" }, "PUT")}>Switch to main</button>}
      </div>
      <p>Main includes your regular activity and commits from merged experiments.</p>
    </div>
    {!repo.branches.length && !creating && <Empty>Start an experiment to try a different approach and compare it with main.</Empty>}
    {repo.branches.map(b => <article key={b.id} className="repo-row">
      <div className="repo-group">
        <h3>{b.name}</h3>
        <span className="repo-badge">{repo.active_branch === b.name ? "Current" : b.state}</span>
        {b.verdict && <span>Verdict · {b.verdict}</span>}
      </div>
      {b.hypothesis && <p>{b.hypothesis}</p>}
      <div className="repo-group">
        {b.state === "open" && (repo.active_branch === b.name
          ? <Link className="repo-link" to={`/pursuits/${repo.id}/commits`}>Go to commits</Link>
          : <button disabled={busy} onClick={() => void save("/branch", { name: b.name }, "PUT")}>Switch</button>)}
        <button aria-expanded={compare === b.id} onClick={() => setCompare(compare === b.id ? "" : b.id)}>
          {compare === b.id ? "Hide comparison" : "Compare with main"}
        </button>
        {b.state === "open" && <button onClick={() => { setFinish(b.id); setVerdict("adopted"); }}>Finish experiment</button>}
      </div>
      {compare === b.id && <div className="branch-compare">
        <History repo={repo} branch="main" /><History repo={repo} branch={b.name} />
      </div>}
      {finish === b.id && b.state === "open" && <div className="repo-form">
        <label>Verdict<select value={verdict} onChange={e => setVerdict(e.target.value)}>
          <option value="adopted">Adopted</option><option value="partial">Partial</option>
          <option value="abandoned">Abandoned</option>
        </select></label>
        <p>Both actions close this branch. Merging includes its commits in main. Archiving keeps them separate.</p>
        <div className="repo-group">
          <button onClick={() => setFinish("")}>Cancel</button>
          <button disabled={busy} onClick={() => void save("/branches/" + b.id + "/finish",
            { state: "archived", verdict })}>Archive</button>
          {verdict !== "abandoned" && <button className="primary" disabled={busy}
            onClick={() => void save("/branches/" + b.id + "/finish", { state: "merged", verdict })}>Merge into main</button>}
        </div>
      </div>}
    </article>)}
  </>;
}
