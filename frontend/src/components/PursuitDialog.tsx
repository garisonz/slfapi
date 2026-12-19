import { useEffect, useRef, useState, type FormEvent } from "react";
import { statusLabels, type Pursuit } from "../api/pursuits";
import { ApiError } from "../api/request";
import { useAuth } from "../auth/AuthContext";
import Button from "./Button";

export type PursuitAction =
  | { mode: "create" }
  | { mode: "edit" | "delete"; pursuit: Pursuit };

type Props = {
  action: PursuitAction;
  onCancel: () => void;
  onSuccess: (saved?: Pursuit) => void;
};

export default function PursuitDialog({ action, onCancel, onSuccess }: Props) {
  const { api } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pursuit = action.mode === "create" ? undefined : action.pursuit;
  const deleting = action.mode === "delete";
  const title = deleting ? "Delete pursuit?" : pursuit ? "Edit pursuit" : "Create pursuit repository";
  const submitLabel = deleting ? "Delete pursuit" : pursuit ? "Save changes" : "Create pursuit";

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const skills = String(form.get("skills") ?? "").split(",").map(s => s.trim()).filter(Boolean);
    if (!deleting && !name) return setError("Enter a pursuit name.");
    if (skills.length > 30 || skills.some(skill => skill.length > 60)) {
      return setError("Use up to 30 skills with at most 60 characters each.");
    }

    setBusy(true);
    setError("");
    try {
      if (action.mode === "delete") {
        await api<void>(`/pursuits/${action.pursuit.id}`, { method: "DELETE" });
        onSuccess();
      } else {
        const saved = await api<Pursuit>(pursuit ? `/pursuits/${pursuit.id}` : "/pursuits", {
          method: pursuit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, objective: form.get("objective"), status: form.get("status"), skills }),
        });
        onSuccess(saved);
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Couldn’t connect. Please try again.");
      setBusy(false);
    }
  }

  return (
    <dialog className="pursuit-dialog" ref={dialog} aria-labelledby="pursuit-title"
      onCancel={event => {
        event.preventDefault();
        if (!busy) onCancel();
      }}>
      <h2 id="pursuit-title">{title}</h2>
      {action.mode === "create" && <p>Start version-controlling a new area of your personal development.</p>}
      {deleting && <p>“{pursuit?.name}” and all its commits, issues, milestones, branches, releases and reflections will be permanently deleted. This can’t be undone.</p>}
      <form onSubmit={submit} aria-busy={busy}>
        {!deleting && (
          <fieldset disabled={busy}>
            <label>
              Pursuit name
              <input name="name" required maxLength={120} defaultValue={pursuit?.name}
                placeholder="e.g. Learn piano" />
            </label>
            <label>
              Objective
              <textarea name="objective" rows={3} maxLength={2000} defaultValue={pursuit?.objective}
                placeholder="What do you want to achieve?" />
            </label>
            <label>
              Status
              <select name="status" defaultValue={pursuit?.status ?? "active"}>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              Skills (comma-separated)
              <input name="skills" defaultValue={pursuit?.skills.join(", ")}
                placeholder="e.g. Rhythm, sight reading, chords" />
            </label>
          </fieldset>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <Button disabled={busy} onClick={onCancel}>Cancel</Button>
          <Button className="pursuit-button" type="submit" disabled={busy}>
            {busy ? "Please wait…" : submitLabel}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
