import { useState } from "react";
import { Link } from "react-router";
import { useDashboardData } from "../api/dashboard";
import { type Report } from "../api/insights";
import { displayDate } from "../api/repository";
import { useWorkspace } from "../components/useWorkspace";
import { Activity, Patterns, Summary } from "./insights/Activity";
import { Milestones, Momentum, Rankings } from "./insights/Pursuits";
import { Experiments, History } from "./insights/History";
import "./InsightsPage.css";

const periods = [[7, "7 days"], [28, "28 days"], [84, "12 weeks"], [364, "52 weeks"]] as const;

export default function InsightsPage() {
  const { pursuits, loadFailed, retry } = useWorkspace();
  const [days, setDays] = useState(28);
  const [pursuit, setPursuit] = useState("");
  const params = new URLSearchParams({ days: String(days), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (pursuit) params.set("pursuit_id", pursuit);

  return <section className="insights" aria-labelledby="insights-heading">
    <header>
      <h1 id="insights-heading">Insights</h1>
      <div className="ins-filters">
        <select aria-label="Filter by pursuit" value={pursuit} onChange={e => setPursuit(e.target.value)}>
          <option value="">All pursuits</option>
          {pursuits?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <div role="group" aria-label="Time period" className="ins-switch">
          {periods.map(([n, label]) => <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>
            {label}
          </button>)}
        </div>
      </div>
    </header>
    {loadFailed && <p role="alert">Couldn’t load pursuit filters. <button onClick={retry}>Retry</button></p>}
    <InsightsReport key={params.toString()} path={"/insights?" + params} days={days} />
  </section>;
}

function InsightsReport({ path, days }: { path: string; days: number }) {
  const { data, failed, reload } = useDashboardData<Report>(path);
  if (failed) return <p role="alert">Couldn’t load insights. <button className="text-link" onClick={reload}>Try again</button></p>;
  if (!data) return <p role="status">Loading insights…</p>;
  const names = new Map(data.pursuits.map(p => [p.id, p.name]));
  return <>
    <p className="ins-dates">{displayDate(data.period.start)} – {displayDate(data.period.end)}</p>
    {!data.period.current.commits && <p className="ins-empty">No commits in this period. <Link to="/dashboard">Log activity on Overview</Link></p>}
    <Summary period={data.period} days={days} />
    <Activity report={data} days={days} />
    <Rankings report={data} />
    <Momentum pursuits={data.pursuits} />
    <div className="ins-grid">
      <Patterns pattern={data.pattern} />
      <Milestones stats={data.milestones} names={names} days={days} />
    </div>
    <Experiments rows={data.experiments} names={names} />
    <History rows={data.reflections} names={names} />
  </>;
}
