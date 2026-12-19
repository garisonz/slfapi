import { useState } from "react";
import Markdown from "react-markdown";
import { Link } from "react-router";
import { displayDate, splitSkills, type RepoProps, type Reflection } from "../../api/repository";
import { Editor, Empty, SkillField, Skills } from "./Controls";

const template = "## Purpose\n\n\n## Philosophy\n\n\n## Principles\n\n- ";

export function Readme({ repo, save, busy }: RepoProps) {
  const [editing, setEditing] = useState(false);
  return <>
    <div className="repo-line">
      <h2>README.md</h2>
      {!editing && <button className="primary" onClick={() => setEditing(true)}>Edit README</button>}
    </div>
    {editing ? <Editor busy={busy} label="Save README" cancel={() => setEditing(false)}
      submit={async form => {
        if (await save("/readme", { readme: form.get("readme"), skills: splitSkills(form.get("skills")) }, "PUT")) setEditing(false);
      }}>
      <label>README (Markdown)
        <textarea className="md-input" name="readme" rows={12} maxLength={50000}
          defaultValue={repo.readme || template} />
      </label>
      <small>Use ## for headings, **bold** for emphasis and - for lists.</small>
      <SkillField skills={repo.skills} />
    </Editor> : <>
      {repo.readme ? <div className="repo-markdown">
        <Markdown skipHtml disallowedElements={["img"]} components={{ h1: "h2" }}>{repo.readme}</Markdown>
      </div> : <Empty>Use your README to describe why this pursuit matters, your philosophy, and the principles you’ll follow.</Empty>}
      <div className="repo-row">
        <h3>Skills</h3>
        {repo.skills.length ? <Skills skills={repo.skills} /> : <p>Edit the README to add your skills.</p>}
      </div>
    </>}
  </>;
}

export function Releases({ repo, busy, save }: RepoProps) {
  const [creating, setCreating] = useState(false);
  return <>
    <div className="repo-line">
      <h2>Releases <span>{repo.releases.length}</span></h2>
      {!creating && <button className="primary" onClick={() => setCreating(true)}>New release</button>}
    </div>
    {creating && <Editor busy={busy} label="Publish release" cancel={() => setCreating(false)}
      submit={async form => {
        if (await save("/releases", Object.fromEntries(form))) setCreating(false);
      }}>
      <label>Tag<input required name="tag" placeholder="v1.0" maxLength={40} /></label>
      <label>Achievement<input required name="title" maxLength={180} /></label>
      <label>Release notes<textarea name="notes" rows={3} maxLength={10000} /></label>
      <small>This release will also appear on your private Profile timeline.</small>
    </Editor>}
    {!creating && !repo.releases.length && <Empty>Tag an achievement here or promote a completed milestone.</Empty>}
    {repo.releases.map(r => <article key={r.id} className="repo-row">
      <div className="repo-meta">
        <code>{r.tag}</code><time dateTime={r.created_at}>{displayDate(r.created_at)}</time>
        {r.milestone_id && <Link className="repo-link" to={`/pursuits/${repo.id}/milestones#${r.milestone_id}`}>View milestone</Link>}
      </div>
      <h3>{r.title}</h3>
      {r.notes && <p>{r.notes}</p>}
    </article>)}
    <Link className="repo-link" to="/account">View Profile timeline</Link>
  </>;
}

export function Reflections({ repo, save, busy }: RepoProps) {
  const [editor, setEditor] = useState("");
  const replies = new Map<string, Reflection[]>();
  for (const note of repo.reflections) {
    const key = note.parent_id ?? "";
    if (!replies.has(key)) replies.set(key, []);
    replies.get(key)!.push(note);
  }

  function composer(parent?: string) {
    return <Editor busy={busy} label={parent ? "Post reply" : "Save reflection"} cancel={() => setEditor("")}
      submit={async form => {
        if (await save("/reflections", { ...Object.fromEntries(form), parent_id: parent ?? null })) setEditor("");
      }}>
      {!parent && <label>Type<select name="kind">
        <option value="note">Note</option><option value="idea">Idea</option>
        <option value="retrospective">Retrospective</option>
      </select></label>}
      <label>{parent ? "Your reply" : "Reflection"}<textarea name="body" required rows={3} maxLength={10000} /></label>
    </Editor>;
  }

  function thread(note: Reflection, depth = 0): React.ReactNode {
    const children = replies.get(note.id) ?? [];
    return <article key={note.id} className={depth === 0 ? "repo-row" : "repo-reply"}>
      <div className="repo-meta">
        <span className="repo-badge">{note.parent_id ? "Reply" : note.kind}</span>
        <time dateTime={note.created_at}>{displayDate(note.created_at)}</time>
      </div>
      <p>{note.body}</p>
      {editor === note.id ? composer(note.id) : !editor && <button onClick={() => setEditor(note.id)}>Reply</button>}
      {children.length > 0 && <div className={depth < 3 ? "repo-thread" : ""}>
        {children.slice().reverse().map(child => thread(child, depth + 1))}
      </div>}
    </article>;
  }

  return <>
    <div className="repo-line">
      <h2>Reflections</h2>
      {!editor && <button className="primary" onClick={() => setEditor("new")}>New reflection</button>}
    </div>
    {editor === "new" && composer()}
    {!editor && !repo.reflections.length && <Empty>Write a note, capture an idea, or reflect on a recent activity.</Empty>}
    {replies.get("")?.map(note => thread(note))}
  </>;
}
