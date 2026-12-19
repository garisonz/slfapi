import { useState } from "react";
import { Link } from "react-router";
import { reflectionQuestion } from "../../api/dashboard";
import { count, type Report, type Totals } from "../../api/insights";
import { displayDate, formatDuration } from "../../api/repository";

function BranchStats({ name, totals }: { name: string; totals: Totals }) {
  return <div>
    <strong>{name}</strong>
    <span>{formatDuration(totals.minutes)} · {count(totals.commits, "commit")} · {count(totals.active_days, "active day")}</span>
  </div>;
}

export function Experiments({ rows, names }: { rows: Report["experiments"]; names: Map<string, string> }) {
  return <section className="ins-panel">
    <h2>Experiment analysis</h2>
    {rows.length ? <>
      <p>Open experiments and those started or practiced in this period. Each comparison uses the same dates and counts commits on their original branch.</p>
      <ul className="ins-experiments">
        {rows.map(row => <li key={row.id}>
          <div>
            <Link to={`/pursuits/${row.pursuit_id}/branches`}>{names.get(row.pursuit_id)} / {row.name}</Link>
            <small>{row.state}{row.verdict && " · " + row.verdict}</small>
            {row.hypothesis && <p>{row.hypothesis}</p>}
          </div>
          <BranchStats name="Experiment" totals={row.activity} />
          <BranchStats name="Main" totals={row.main} />
        </li>)}
      </ul>
    </> : <p>Start a branch in a pursuit to compare a new approach with your usual practice.</p>}
  </section>;
}

const kinds = ["daily", "note", "idea", "retrospective", "reply"];

export function History({ rows, names }: { rows: Report["reflections"]; names: Map<string, string> }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [limit, setLimit] = useState(5);
  const matches = rows.filter(r => (!kind || kind === r.kind)
    && [r.body, r.pursuit_id ? names.get(r.pursuit_id) : reflectionQuestion(r.day)]
      .join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="ins-panel">
    <header>
      <h2>Reflection history <small>({matches.length})</small></h2>
      {!!rows.length && <div className="ins-filters">
        <input type="search" placeholder="Search reflections" aria-label="Search reflections" value={query}
          onChange={e => { setQuery(e.target.value); setLimit(5); }} />
        <select value={kind} aria-label="Reflection type" onChange={e => { setKind(e.target.value); setLimit(5); }}>
          <option value="">All types</option>
          {kinds.filter(k => rows.some(r => r.kind === k)).map(k =>
            <option value={k} key={k}>{k[0].toUpperCase() + k.slice(1)}</option>)}
        </select>
      </div>}
    </header>
    {!rows.length ? <p>No reflections in this period. <Link to="/dashboard">Write a daily reflection</Link></p>
      : !matches.length && <p>No reflections match these filters.</p>}
    {matches.slice(0, limit).map(r => <article className="ins-entry" key={r.id}>
      <div>
        <time dateTime={r.day}>{displayDate(r.day)}</time> · <span>{r.kind}</span>
        {r.pursuit_id && <> · <Link to={`/pursuits/${r.pursuit_id}/reflections`}>{names.get(r.pursuit_id)}</Link></>}
      </div>
      {!r.pursuit_id && <h3>{reflectionQuestion(r.day)}</h3>}
      <p>{r.body}</p>
    </article>)}
    {matches.length > limit && <button className="text-link" onClick={() => setLimit(limit + 5)}>Show more reflections</button>}
  </section>;
}
