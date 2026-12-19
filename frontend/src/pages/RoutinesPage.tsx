import { Check, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { displayDate, type RepoProps } from "../api/repository";
import { dayAt, progress, useRoutines, weekdays, type Board, type Routine } from "../api/routines";
import { useWorkspace } from "../components/useWorkspace";
import RoutineEditor from "./routines/RoutineEditor";
import { CheckIn } from "./routines/Today";

function Week({ routine, board, offset = 0 }: { routine: Routine; board: Board; offset?: number }) {
  return <ol className="routine-week">
    {weekdays.map((name, i) => {
      const day = dayAt(board.week_start, i + offset);
      const checked = routine.checks.some(c => c.day === day);
      const rest = !offset && routine.rest_days.includes(i);
      const status = checked ? "Done" : rest ? "Rest" : day > board.today ? "Upcoming" : "No check-in";
      const label = displayDate(day) + " · " + status;
      return <li key={day} aria-current={day === board.today ? "date" : undefined}
        aria-label={label} title={label} data-status={status}>
        <span>{name}</span>
        <b>{checked ? <Check size={15} /> : rest ? <Minus size={14} /> : new Date(day + "T12:00:00").getDate()}</b>
      </li>;
    })}
  </ol>;
}

function RoutineCard({ routine: r, board, busy, edit, save, toggle, embedded }: {
  routine: Routine; board: Board; busy: boolean; edit: () => void; embedded: boolean;
} & Pick<ReturnType<typeof useRoutines>, "save" | "toggle">) {
  const { total, target, today, met } = progress(r, board);
  const path = "/" + r.id;
  const cadence = r.weekly_target ? target + "× weekly" : r.rest_days.length ? "Every non-rest day" : "Daily";
  const rest = weekdays.filter((_, i) => r.rest_days.includes(i)).join(", ");
  return <article className="routine-card repo-card">
    <div className="routine-main">
      <div>
        {!embedded && <Link to={`/pursuits/${r.pursuit_id}/routines`} className="routine-parent">{r.pursuit_name}</Link>}
        <h3>{r.title}</h3>
        <p>{cadence}{rest && " · Rest on " + rest}</p>
        {r.duration && <small>{r.duration} min per commit · {r.active_branch}{r.skills.length ? " · " + r.skills.join(", ") : ""}</small>}
      </div>
      <div>
        <div className="routine-progress">
          <strong>{total} of {target} {target === 1 ? "day" : "days"} this week</strong>
          {met && <span>Target met</span>}
        </div>
        <Week routine={r} board={board} />
      </div>
      <div className="routine-action">
        <CheckIn routine={r} board={board} busy={busy} toggle={toggle} />
        {today && <small>Done today{today.commit_hash && <> · <Link to={`/pursuits/${r.pursuit_id}/commits`}>{today.commit_hash}</Link></>}</small>}
      </div>
    </div>
    <div className="routine-footer">
      <details>
        <summary>Previous 4 weeks</summary>
        {[-7, -14, -21, -28].map(offset => {
          const start = dayAt(board.week_start, offset);
          const end = dayAt(start, 6);
          const count = r.checks.filter(c => c.day >= start && c.day <= end).length;
          return <div key={start}>
            <small>Week of {displayDate(start)} · {count} {count === 1 ? "check-in" : "check-ins"}</small>
            <Week routine={r} board={board} offset={offset} />
          </div>;
        })}
      </details>
      <div className="repo-group">
        <button className="plain" disabled={busy} onClick={edit}>Edit</button>
        <button className="plain" disabled={busy} onClick={() => void save(r.pursuit_id, path + "/status",
          { paused: !r.paused }, "PUT")}>{r.paused ? "Resume" : "Pause"}</button>
        <button className="plain" disabled={busy} onClick={() => {
          if (window.confirm("Delete “" + r.title + "” and its check-in history? Existing commits will be kept.")) {
            void save(r.pursuit_id, path, undefined, "DELETE");
          }
        }}>Delete</button>
      </div>
    </div>
  </article>;
}

function Routines({ repository }: { repository?: RepoProps }) {
  const workspace = useWorkspace();
  const { data, failed, reload, busy, save, toggle, error } = useRoutines(repository);
  const [editor, setEditor] = useState<Routine | "new">();
  const [filter, setFilter] = useState("All");
  const [pursuit, setPursuit] = useState("");
  const pursuits = repository ? [repository.repo] : workspace.pursuits;
  const Heading = repository ? "h2" : "h1";
  const rows = data?.routines.filter(r => !pursuit || r.pursuit_id === pursuit) ?? [];
  const visible = data ? rows.filter(r => {
    const state = progress(r, data);
    return filter === "All" || (filter === "Paused" ? state.paused : state.due);
  }) : [];
  const states = data ? rows.map(r => progress(r, data)) : [];
  const done = states.filter(s => s.today).length;
  const due = states.filter(s => s.due).length;
  const met = states.filter(s => s.met).length;
  const checkIns = states.reduce((n, s) => n + s.total, 0);
  const initial = pursuit || (pursuits?.length === 1 ? pursuits[0].id : "");
  return <section className="repo routine-board">
    <header className="repo-line">
      <Heading>Habits &amp; routines</Heading>
      {!editor && !!pursuits?.length && <button className="primary" onClick={() => setEditor("new")}>
        <Plus size={15} />New routine
      </button>}
    </header>
    <p>Check in once a day. Weeks run Monday to Sunday. A missed day leaves your progress intact.</p>
    {failed && <p role="alert">Couldn’t load routines. <button className="plain" onClick={reload}>Try again</button></p>}
    {!repository && workspace.loadFailed && <p role="alert">Couldn’t load pursuits. <button className="plain" onClick={workspace.retry}>Retry</button></p>}
    {error && <p role="alert">{error}</p>}
    {editor && pursuits && <RoutineEditor pursuits={pursuits} routine={editor === "new" ? undefined : editor}
      initialPursuit={initial} busy={busy} save={async (...args) => {
        const ok = await save(...args);
        if (ok) { setFilter("All"); if (pursuit) setPursuit(args[0]); }
        return ok;
      }} close={() => setEditor(undefined)} />}
    {!data && !failed && <p role="status">Loading routines…</p>}
    {data && !data.routines.length && !editor && pursuits && <div className="repo-card routine-empty">
      <h3>What would you like to repeat?</h3>
      <p>Try stretching daily, running twice a week, or planning meals on Sundays.</p>
      {!pursuits.length && <button className="primary" onClick={() => workspace.openDialog({ mode: "create" })}>
        Create your first pursuit
      </button>}
    </div>}
    {data && data.routines.length > 0 && <>
      <div className="routine-overview repo-card">
        <div><small>Today · {displayDate(data.today)}</small><strong>{done} done · {due} available</strong></div>
        <div><small>Week of {displayDate(data.week_start)}</small>
          <strong>{checkIns} {checkIns === 1 ? "check-in" : "check-ins"} · {met} {met === 1 ? "target" : "targets"} met</strong></div>
      </div>
      <div className="repo-line routine-filters">
        <div className="repo-group" role="group" aria-label="Routine status">
          {["All", "Due today", "Paused"].map(label => <button key={label} aria-pressed={filter === label}
            onClick={() => setFilter(label)}>{label}</button>)}
        </div>
        {!repository && <select aria-label="Filter by pursuit" value={pursuit} onChange={e => setPursuit(e.target.value)}>
          <option value="">All pursuits</option>
          {pursuits?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>}
      </div>
      {!visible.length && <p>{filter === "Due today" ? "Nothing else due today." : "No routines match this filter."}</p>}
      {visible.map(r => <RoutineCard key={r.id} routine={r} board={data} embedded={!!repository} busy={busy || !!editor}
        save={save} toggle={toggle} edit={() => { setEditor(r); window.scrollTo({ top: 0 }); }} />)}
    </>}
  </section>;
}

export function RepositoryRoutines(props: RepoProps) {
  return <Routines key={props.repo.status + props.repo.active_branch} repository={props} />;
}

export default function RoutinesPage() {
  return <Routines />;
}
