import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { displayDate, type Issue, type Milestone, type RepoProps } from "../../api/repository";
import { Editor, Empty, GoalLinks } from "./Controls";

function issueFields(issue: Issue) {
  const { title, severity, notes, closed, milestone_id } = issue;
  return { title, severity, notes, closed, milestone_id };
}

function useScrollToItem() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "center" });
  }, [hash]);
  return hash.slice(1);
}

export function Issues({ repo, save, busy }: RepoProps) {
  const target = useScrollToItem();
  const [editor, setEditor] = useState("");
  const [filter, setFilter] = useState("all");
  const selected = repo.issues.find(i => i.id === editor);
  const visible = repo.issues.filter(i => filter === "all" || i.closed === (filter === "closed"));
  return <>
    <div className="repo-line">
      <h2>Issues <span>{repo.issues.filter(i => !i.closed).length} open</span></h2>
      {!editor && <button className="primary" onClick={() => setEditor("new")}>New issue</button>}
    </div>
    {editor && <Editor cancel={() => setEditor("")} busy={busy} label={selected ? "Save changes" : "Create issue"}
      submit={async form => {
        const fields = {
          title: form.get("title"), severity: form.get("severity"), notes: form.get("notes"),
          milestone_id: form.get("milestone") || null, closed: selected?.closed ?? false,
        };
        if (await save(selected ? "/issues/" + selected.id : "/issues", fields, selected ? "PUT" : "POST")) {
          setEditor(""); setFilter("all");
        }
      }}>
      <label>Problem or weakness<input name="title" maxLength={180} required defaultValue={selected?.title} /></label>
      <div className="repo-columns">
        <label>Severity<select name="severity" defaultValue={selected?.severity ?? "medium"}>
          {["low", "medium", "high", "critical"].map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
        </select></label>
        <label>Milestone<select name="milestone" defaultValue={selected?.milestone_id ?? ""}>
          <option value="">None</option>
          {repo.milestones.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
        </select></label>
      </div>
      <label>Notes<textarea name="notes" maxLength={10000} defaultValue={selected?.notes} /></label>
    </Editor>}
    {repo.issues.length > 0 && <div className="repo-group">
      {["all", "open", "closed"].map(s => <button key={s} aria-pressed={s === filter}
        onClick={() => setFilter(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}
    </div>}
    {!visible.length && !editor && <Empty>{repo.issues.length ? "No issues match this filter." : "Track a problem you want to solve and link it to a milestone."}</Empty>}
    {visible.map(i => <article key={i.id} id={i.id} aria-current={target === i.id ? "location" : undefined} className="repo-row">
      <div className="repo-meta">
        <span className="repo-badge">{i.closed ? "Closed" : "Open"}</span>
        <span>{i.severity} severity</span>
        {i.milestone_id && <GoalLinks repo={repo} ids={[i.milestone_id]} />}
      </div>
      <h3>{i.title}</h3>
      {i.notes && <p>{i.notes}</p>}
      {!editor && <div className="repo-group">
        <button onClick={() => setEditor(i.id)}>Edit</button>
        <button disabled={busy} onClick={() => void save("/issues/" + i.id,
          { ...issueFields(i), closed: !i.closed }, "PUT")}>{i.closed ? "Reopen" : "Close issue"}</button>
      </div>}
    </article>)}
  </>;
}

function goalFields(goal: Milestone) {
  const { title, target_date, checklist, completed } = goal;
  return { title, target_date, checklist, completed };
}

export function Milestones({ repo, save, busy }: RepoProps) {
  const [editor, setEditor] = useState("");
  const selected = repo.milestones.find(m => m.id === editor);
  const target = useScrollToItem();
  return <>
    <div className="repo-line">
      <h2>Milestones <span>{repo.milestones.length}</span></h2>
      {!editor && <button className="primary" onClick={() => setEditor("new")}>New milestone</button>}
    </div>
    {editor && <Editor cancel={() => setEditor("")} busy={busy} label={selected ? "Save changes" : "Create milestone"}
      submit={async form => {
        const previous = [...(selected?.checklist ?? [])];
        const checklist = String(form.get("tasks")).split("\n").map(t => t.trim()).filter(Boolean).map(text => {
          const index = previous.findIndex(t => t.text === text);
          return { text, done: index >= 0 && previous.splice(index, 1)[0].done };
        });
        const fields = { title: form.get("title"), target_date: form.get("target_date") || null, checklist,
          completed: selected?.completed ?? false };
        if (await save(selected ? "/milestones/" + selected.id : "/milestones", fields, selected ? "PUT" : "POST")) setEditor("");
      }}>
      <label>Goal<input name="title" maxLength={180} required defaultValue={selected?.title} /></label>
      <label>Target date<input name="target_date" type="date" defaultValue={selected?.target_date ?? ""} /></label>
      <label>Checklist (one task per line)
        <textarea rows={4} name="tasks" defaultValue={selected?.checklist.map(t => t.text).join("\n")} />
      </label>
    </Editor>}
    {!repo.milestones.length && !editor && <Empty>Set a goal, break it into tasks, and turn it into a release when complete.</Empty>}
    {repo.milestones.map(m => {
      const release = repo.releases.find(r => r.milestone_id === m.id);
      const count = repo.commits.filter(c => c.milestone_ids.includes(m.id)).length;
      const open = repo.issues.filter(i => i.milestone_id === m.id && !i.closed).length;
      const update = (fields: Partial<Milestone>) => save("/milestones/" + m.id, { ...goalFields(m), ...fields }, "PUT");
      return <article key={m.id} id={m.id} aria-current={target === m.id ? "location" : undefined} className="repo-row">
        <div className="repo-meta">
          <span className="repo-badge">{m.completed ? "Completed" : "In progress"}</span>
          {m.target_date && <span>Target · {displayDate(m.target_date)}</span>}
          {m.checklist.length > 0 && <span>{m.checklist.filter(t => t.done).length}/{m.checklist.length} done</span>}
          <span>{count} {count === 1 ? "commit" : "commits"} · {open} open {open === 1 ? "issue" : "issues"}</span>
        </div>
        <h3>{m.title}</h3>
        {m.checklist.length > 0 && <div className="repo-checks">
          {m.checklist.map((task, index) => <label key={index}>
            <input type="checkbox" checked={task.done} disabled={busy || !!release || !!editor}
              onChange={() => void update({ checklist: m.checklist.map((t, i) => i === index ? { ...t, done: !t.done } : t) })} />
            {task.text}
          </label>)}
        </div>}
        {release ? <Link className="repo-link" to={`/pursuits/${repo.id}/releases`}>Released as {release.tag}</Link>
          : !editor && <div className="repo-group">
            <button onClick={() => setEditor(m.id)}>Edit</button>
            {!m.checklist.length && <button disabled={busy} onClick={() => void update({ completed: !m.completed })}>
              {m.completed ? "Reopen" : "Mark complete"}
            </button>}
            {m.completed && <button className="primary" disabled={busy}
              onClick={() => void save("/milestones/" + m.id + "/release")}>Promote to release</button>}
          </div>}
      </article>;
    })}
  </>;
}
