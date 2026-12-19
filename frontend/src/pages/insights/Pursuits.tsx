import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { count, type Progress, type Report } from "../../api/insights";
import { displayDate, formatDuration } from "../../api/repository";
import { Change } from "./Activity";

function Ranking({ rows, max }: {
  rows: { key: string; label: ReactNode; minutes: number; detail: string }[];
  max: number;
}) {
  const [all, setAll] = useState(false);
  return <>
    <ol className="ins-ranks">
      {(all ? rows : rows.slice(0, 5)).map(row => <li key={row.key}>
        <div><strong>{row.label}</strong><span>{formatDuration(row.minutes)} · {row.detail}</span></div>
        <div className="ins-track"><span style={{ width: (row.minutes / max * 100) + "%" }} /></div>
      </li>)}
    </ol>
    {rows.length > 5 && <button className="text-link" aria-expanded={all} onClick={() => setAll(!all)}>
      {all ? "Show less" : "Show all " + rows.length}
    </button>}
  </>;
}

export function Rankings({ report }: { report: Report }) {
  const total = report.period.current.minutes;
  return <div className="ins-grid">
    <section className="ins-panel">
      <h2>Time allocation</h2>
      {total ? <Ranking max={total} rows={report.pursuits.filter(p => p.current.minutes).map(p => ({
        key: p.id, label: <Link to={`/pursuits/${p.id}/commits`}>{p.name}</Link>, minutes: p.current.minutes,
        detail: (100 * p.current.minutes / total).toLocaleString(undefined, { maximumFractionDigits: 1 }) + "%",
      }))} /> : <p>Log a commit to see where your time goes.</p>}
    </section>
    <section className="ins-panel">
      <h2>Skills practiced</h2>
      {report.skills.length ? <>
        <Ranking max={report.skills[0].minutes} rows={report.skills.map(s => ({
          key: s.name, label: s.name, minutes: s.minutes, detail: count(s.commits, "commit"),
        }))} />
        <p>Each skill gets the full time of every commit tagged with it.</p>
      </> : <p>Tag a commit with a skill to track practice time.</p>}
    </section>
  </div>;
}

export function Momentum({ pursuits }: { pursuits: Progress[] }) {
  const [activeOnly, setActiveOnly] = useState(false);
  const rows = activeOnly ? pursuits.filter(p => p.status === "active") : pursuits;
  return <section className="ins-panel">
    <header>
      <h2>Pursuit momentum</h2>
      {pursuits.some(p => p.status !== "active") && <label className="ins-check">
        <input type="checkbox" checked={activeOnly} onChange={e => setActiveOnly(e.target.checked)} />Active only
      </label>}
    </header>
    {rows.length ? <div className="ins-scroll">
      <table className="ins-table">
        <thead><tr><th>Pursuit</th><th>Last commit</th><th>Days active</th><th>Time</th><th>Prior period</th><th>Change</th></tr></thead>
        <tbody>{rows.map(p => <tr key={p.id}>
          <th scope="row"><Link to={"/pursuits/" + p.id}>{p.name}</Link>
            {p.status !== "active" && <small> · {p.status}</small>}</th>
          <td data-label="Last commit">{p.last_active ? displayDate(p.last_active) : "Never"}</td>
          <td data-label="Days active">{p.current.active_days}</td>
          <td data-label="Time">{formatDuration(p.current.minutes)}</td>
          <td data-label="Prior period">{formatDuration(p.previous.minutes)}</td>
          <td data-label="Change"><Change metric="minutes" current={p.current.minutes} previous={p.previous.minutes} /></td>
        </tr>)}</tbody>
      </table>
    </div> : <p>No matching pursuits. <Link to="/pursuits">View pursuits</Link></p>}
  </section>;
}

export function Milestones({ stats, names, days }: { stats: Report["milestones"]; names: Map<string, string>; days: number }) {
  const { finished, previous_count, open_count, undated_count } = stats;
  const [all, setAll] = useState(false);
  return <section className="ins-panel">
    <h2>Milestone velocity</h2>
    <p>{count(finished.length, "completion")} in {days} days · {previous_count} in the prior period · {open_count} open now</p>
    {finished.length ? <ul className="ins-goals">
      {(all ? finished : finished.slice(0, 3)).map(m => <li key={m.id}>
        <Link to={`/pursuits/${m.pursuit_id}/milestones#${m.id}`}>{m.title}</Link>
        <small>{names.get(m.pursuit_id)} · {displayDate(m.day)} · {m.elapsed_days
          ? count(m.elapsed_days, "day") + " to finish" : "Finished the same day"}</small>
      </li>)}
    </ul> : <p>Completed milestones with a recorded finish date will appear here.</p>}
    {finished.length > 3 && <button className="text-link" aria-expanded={all} onClick={() => setAll(!all)}>
      {all ? "Show less" : "Show all " + finished.length}
    </button>}
    {undated_count > 0 && <p>Excluded from comparisons · {count(undated_count, "older completion")} without a recorded date.</p>}
  </section>;
}
