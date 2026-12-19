import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Repository } from "../../api/repository";

export function Editor({ children, label, cancel, submit, busy }: {
  children: ReactNode; label: string; cancel: () => void;
  submit: (data: FormData) => Promise<void>; busy: boolean;
}) {
  return (
    <form className="repo-form" onSubmit={event => {
      event.preventDefault();
      if (!busy) void submit(new FormData(event.currentTarget));
    }}>
      <fieldset disabled={busy}>
        {children}
        <div className="repo-group form-actions">
          <button type="button" onClick={cancel}>Cancel</button>
          <button className="primary">{busy ? "Saving…" : label}</button>
        </div>
      </fieldset>
    </form>
  );
}

export function SkillField({ skills }: { skills: string[] }) {
  return <label>Skills (comma-separated)
    <input name="skills" defaultValue={skills.join(", ")} placeholder="Rhythm, sight reading" />
  </label>;
}

export function Skills({ skills }: { skills: string[] }) {
  return skills.length ? <ul aria-label="Skills" className="repo-group">
    {skills.map(s => <li key={s} className="repo-tag">{s}</li>)}
  </ul> : null;
}

export function GoalLinks({ repo, ids }: { repo: Repository; ids: string[] }) {
  return repo.milestones.filter(m => ids.includes(m.id)).map(m =>
    <Link className="repo-link" key={m.id} to={`/pursuits/${repo.id}/milestones#${m.id}`}>{m.title}</Link>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="repo-empty">{children}</p>;
}
