import { PencilLine } from "lucide-react";
import { useState } from "react";
import Markdown from "react-markdown";
import { Link } from "react-router";
import { displayDate, splitSkills, type RepoProps, type Reflection } from "../../api/repository";
import { useWorkspace } from "../../components/useWorkspace";
import Contributions from "./Contributions";
import { Editor, Empty, SkillField, Skills } from "./Controls";

const template = "## Purpose\n\n\n## Philosophy\n\n\n## Principles\n\n- ";

export function Readme({ repo, save, busy }: RepoProps) {
  const [editing, setEditing] = useState(false);
  const { openDialog } = useWorkspace();
  const path = "/pursuits/" + repo.id;
  const release = repo.releases[0];
  return <>
    <div className="readme-layout">
      <article className="repo-card readme">
        <header className="repo-line">
          <h2>README.md</h2>
          {!editing && <button className="plain" aria-label="Edit README" onClick={() => setEditing(true)}>
            <PencilLine size={14} aria-hidden="true" /> Edit
          </button>}
        </header>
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
        </Editor> : <div className="repo-markdown">
          {repo.readme ? <Markdown skipHtml disallowedElements={["img"]} components={{ h1: "h2" }}>
            {repo.readme}
          </Markdown> : <>
            <h2>Purpose</h2>
            <p>{repo.objective || "What do you want to achieve?"}</p>
            <h2>Principles</h2>
            <p>Edit your README to describe the principles you’ll follow.</p>
          </>}
        </div>}
      </article>
      <aside className="readme-summary">
        <section>
          <div className="repo-line">
            <h3>Skills</h3>
            {!editing && <button className="plain" onClick={() => setEditing(true)}>Edit</button>}
          </div>
          {repo.skills.length ? <Skills skills={repo.skills} /> : <p>No skills listed yet.</p>}
        </section>
        <section>
          <div className="repo-line">
            <h3>Recent activity</h3><Link to={path + "/commits"}>All commits</Link>
          </div>
          {repo.commits.length ? repo.commits.slice(0, 3).map(commit =>
            <p key={commit.id}>{commit.title} · {displayDate(commit.created_at)}</p>) : <p>No commits yet.</p>}
        </section>
        <section>
          <h3>Latest release</h3>
          {release ? <p><Link to={path + "/releases"}>{release.tag} · {release.title}</Link></p> : <p>No releases yet.</p>}
        </section>
        <button className="plain danger" disabled={busy} onClick={() => openDialog({ mode: "delete", pursuit: repo })}>
          Delete pursuit repository
        </button>
      </aside>
    </div>
    <Contributions commits={repo.commits} />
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
