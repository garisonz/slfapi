import { CalendarCheck, Check } from "lucide-react";
import { Link } from "react-router";
import { progress, useRoutines, type Board, type Routine } from "../../api/routines";
import "./Routines.css";

type ActionProps = {
  routine: Routine;
  board: Board;
  busy: boolean;
  toggle: (routine: Routine) => Promise<void>;
};

export function CheckIn({ routine, board, busy, toggle }: ActionProps) {
  const { today, rest, paused, met } = progress(routine, board);
  if (!today && (paused || rest)) {
    return <span className="routine-status">{paused
      ? routine.paused ? "Paused" : "Pursuit " + routine.pursuit_status
      : "Rest day"}</span>;
  }
  const action = today ? "Undo" : met ? "Log extra" : "Check in";
  const detail = routine.duration ? ` · ${routine.duration} min` : "";
  return <button disabled={busy} onClick={() => void toggle(routine)}
    aria-label={action + " " + routine.title + (today ? "" : detail)}
    className={today ? "routine-done plain" : "primary"}>
    {today && <Check size={15} />}{action}{!today && detail}
  </button>;
}

export function TodaysRoutines({ onChange }: { onChange: () => void }) {
  const { data, busy, error, toggle, failed, reload } = useRoutines(undefined, onChange);
  if (failed) return <p role="alert">Couldn’t load routines. <button className="text-link" onClick={reload}>Try again</button></p>;
  if (!data) return null;
  const active = data.routines.filter(r => !progress(r, data).paused);
  if (!active.length) return null;
  const visible = active.filter(r => {
    const { due, today } = progress(r, data);
    return due || today;
  });
  return <section className="dash-panel routine-today">
    <header className="repo-line">
      <h2><CalendarCheck size={17} />Today’s routines</h2>
      <Link to="/routines" className="text-link">Manage routines</Link>
    </header>
    {!visible.length && <p>Nothing scheduled today. Your routines are resting or have reached their weekly targets.</p>}
    <ul>
      {visible.map(r => {
        const { total, target, today } = progress(r, data);
        return <li className="repo-line" key={r.id}>
          <div>
            <Link to={`/pursuits/${r.pursuit_id}/routines`}>{r.title}</Link>
            <small>{r.pursuit_name} · {total} of {target} this week{today && " · Done today"}
              {today?.commit_hash ? " · " + today.commit_hash : !today && r.duration ? " · Logs to " + r.active_branch : ""}</small>
          </div>
          <CheckIn routine={r} board={data} toggle={toggle} busy={busy} />
        </li>;
      })}
    </ul>
    {error && <p role="alert">{error}</p>}
  </section>;
}
