import { GitBranch, GitCommitHorizontal } from "lucide-react";
import { useState } from "react";
import type { ActivePursuit } from "../../api/dashboard";
import { ApiError } from "../../api/request";
import { useAuth } from "../../auth/AuthContext";

type Props = {
  pursuits: ActivePursuit[];
  cancel: () => void;
  saved: (pursuit: ActivePursuit) => void;
};

export default function QuickCommit({ pursuits, cancel, saved }: Props) {
  const { api } = useAuth();
  const [selected, setSelected] = useState(pursuits[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pursuit = pursuits.find(p => p.id === selected) ?? pursuits[0];

  async function submit(form: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("/pursuits/" + pursuit.id + "/commits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.get("title"), duration: Number(form.get("duration")), branch: pursuit.active_branch,
        }),
      });
      saved(pursuit);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Couldn’t log your activity. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="dash-panel quick-commit" id="quick-commit"
    onSubmit={e => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }}>
    <h2><GitCommitHorizontal size={18} />Quick commit</h2>
    <fieldset disabled={busy}>
      <label>Pursuit
        <select value={pursuit.id} onChange={e => setSelected(e.target.value)}>
          {pursuits.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label>Completed activity
        <input autoFocus required name="title" pattern=".*\S.*" maxLength={180} placeholder="What did you finish?" />
      </label>
      <label>Minutes<input type="number" required name="duration" min={1} max={525600} /></label>
      <div className="repo-group">
        <button type="button" className="text-link" onClick={cancel}>Cancel</button>
        <button className="primary">{busy ? "Saving…" : "Log commit"}</button>
      </div>
    </fieldset>
    <div className="commit-branch"><GitBranch size={14} />{pursuit.active_branch}</div>
    {error && <p role="alert">{error}</p>}
  </form>;
}
