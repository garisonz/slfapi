import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { displayDate, onBranch, splitSkills, type Commit, type RepoProps } from "../../api/repository";
import { Editor, Empty, GoalLinks, SkillField, Skills } from "./Controls";

function CommitEditor({ repo, save, busy, item, close }: RepoProps & {
  item?: Commit; close: () => void;
}) {
  return (
    <Editor busy={busy} label={item ? "Save changes" : "Create commit"} cancel={close}
      submit={async form => {
        const fields = {
          title: form.get("title"), duration: Number(form.get("duration")),
          branch: form.get("branch"), notes: form.get("notes"),
          milestone_ids: form.getAll("milestones"), skills: splitSkills(form.get("skills")),
        };
        if (await save(item ? "/commits/" + item.id : "/commits", fields, item ? "PUT" : "POST")) close();
      }}>
      <label>Completed activity
        <input name="title" required maxLength={180} defaultValue={item?.title} placeholder="What did you finish?" />
      </label>
      <div className="repo-columns">
        <label>Duration (minutes)
          <input name="duration" type="number" min={1} max={525600} required defaultValue={item?.duration} />
        </label>
        <label>Branch
          <select name="branch" defaultValue={item?.branch ?? repo.active_branch}>
            <option>main</option>
            {repo.branches.filter(b => b.state === "open" || b.name === item?.branch)
              .map(b => <option key={b.id}>{b.name}</option>)}
          </select>
        </label>
      </div>
      {repo.milestones.length > 0 && <fieldset className="repo-checks">
        <legend>Milestones</legend>
        {repo.milestones.map(m => <label key={m.id}>
          <input type="checkbox" name="milestones" value={m.id} defaultChecked={item?.milestone_ids.includes(m.id)} />
          {m.title}
        </label>)}
      </fieldset>}
      <SkillField skills={item?.skills ?? []} />
      {repo.skills.length > 0 && <small>Pursuit skills · {repo.skills.join(", ")}</small>}
      <label>Notes<textarea name="notes" rows={3} maxLength={10000} defaultValue={item?.notes} /></label>
    </Editor>
  );
}

export default function Commits(props: RepoProps) {
  const { repo, busy, save } = props;
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState("");
  const editor = params.has("new") ? "new" : editing;
  function setEditor(value: string) {
    if (params.has("new")) setParams({}, { replace: true });
    setEditing(value);
  }
  const [removing, setRemoving] = useState("");
  const [query, setQuery] = useState("");
  const [branch, setBranch] = useState("");
  const commits = branch ? onBranch(repo, branch) : repo.commits;
  const fromRoutine = new Set(repo.routine_commit_ids);
  const matches = commits.filter(c => [
    c.title, c.notes, c.hash, c.branch, ...c.skills,
    ...repo.milestones.filter(m => c.milestone_ids.includes(m.id)).map(m => m.title),
  ].join(" ").toLowerCase().includes(query.trim().toLowerCase()));

  return <>
    <div className="repo-line">
      <h2>Commits <span>{repo.commits.length}</span></h2>
      {!editor && <button className="primary" onClick={() => { setRemoving(""); setEditor("new"); }}>New commit</button>}
    </div>
    {editor === "new" && <CommitEditor {...props} close={() => { setEditor(""); setBranch(""); setQuery(""); }} />}
    {repo.commits.length > 0 && <div className="commit-search">
      <input type="search" aria-label="Search commits" placeholder="Search commits" value={query}
        disabled={!!editor} onChange={e => setQuery(e.target.value)} />
      <select aria-label="Filter by branch" value={branch} disabled={!!editor} onChange={e => setBranch(e.target.value)}>
        <option value="">All branches</option><option>main</option>
        {repo.branches.map(b => <option key={b.id}>{b.name}</option>)}
      </select>
    </div>}
    {!matches.length && !editor && <Empty>{repo.commits.length
      ? "No matching commits. Try a different search or branch."
      : "Record your first completed activity with a duration and notes."}</Empty>}
    {matches.map(c => <article className="repo-row" key={c.id}>
      <div className="repo-meta">
        <code>{c.hash}</code><time dateTime={c.created_at}>{displayDate(c.created_at)}</time>
        <span>{c.duration} min</span><span>{c.branch}</span>
        {fromRoutine.has(c.id) && <Link className="repo-link" to={`/pursuits/${repo.id}/routines`}>Routine</Link>}
        <GoalLinks repo={repo} ids={c.milestone_ids} />
      </div>
      {editor === c.id ? <CommitEditor {...props} item={c} close={() => setEditor("")} /> : <>
        <h3>{c.title}</h3>
        {c.notes && <p>{c.notes}</p>}
        <Skills skills={c.skills} />
        {!editor && (removing === c.id ? <div className="repo-group">
          <strong>{fromRoutine.has(c.id) ? "Delete this commit and its routine check-in?" : "Delete this commit permanently?"}</strong>
          <button onClick={() => setRemoving("")}>Cancel</button>
          <button className="primary" disabled={busy} onClick={async () => {
            if (await save("/commits/" + c.id, undefined, "DELETE")) setRemoving("");
          }}>Delete commit</button>
        </div> : <div className="repo-group">
          <button onClick={() => { setRemoving(""); setEditor(c.id); }}>Edit</button>
          <button onClick={() => setRemoving(c.id)}>Delete</button>
        </div>)}
      </>}
    </article>)}
    {repo.branches.length === 0 && <Link className="repo-link" to={`/pursuits/${repo.id}/branches`}>Start an experiment</Link>}
  </>;
}
