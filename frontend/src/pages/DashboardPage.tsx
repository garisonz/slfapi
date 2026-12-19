import { ArrowUpRight, CircleDot, FolderGit2, GitCommitHorizontal, Milestone } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { localDay, useDashboardData, type ActivePursuit, type Overview } from "../api/dashboard";
import { displayDate } from "../api/repository";
import { useWorkspace } from "../components/useWorkspace";
import DailyPlan from "./dashboard/DailyPlan";
import { TodaysRoutines } from "./routines/Today";
import QuickCommit from "./dashboard/QuickCommit";
import Contributions from "./repository/Contributions";
import "./DashboardPage.css";

function WorkList({ title, empty, children }: { title: ReactNode; empty: string; children: ReactNode[] }) {
  const [expanded, setExpanded] = useState(false);
  return <section className="dash-panel work-list">
    <h2>{title}</h2>
    {!children.length ? <p>{empty}</p> : <ul>{expanded ? children : children.slice(0, 4)}</ul>}
    {children.length > 4 && <button className="text-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Show less" : "Show all " + children.length}
    </button>}
  </section>;
}

function WorkLists({ data, today }: { data: Overview; today: string }) {
  const names = new Map(data.pursuits.map(p => [p.id, p.name]));
  return <div className="work-grid">
    <WorkList title={<><FolderGit2 size={17} />Continue where you left off</>} empty="Your active pursuits will appear here.">
      {data.pursuits.map(p => <li key={p.id}>
        <Link to={"/pursuits/" + p.id}>
          <span><strong>{p.name}</strong><small>{p.last_activity
            ? (localDay(new Date(p.last_activity)) === today ? "Today" : displayDate(p.last_activity)) + " · " + p.last_commit
            : "No commits yet"}</small></span>
          <ArrowUpRight size={16} />
        </Link>
      </li>)}
    </WorkList>
    <WorkList title={<><Milestone size={17} />Upcoming milestones</>} empty="No upcoming deadlines.">
      {data.milestones.map(m => <li key={m.id}>
        <Link to={`/pursuits/${m.pursuit_id}/milestones#${m.id}`}>
          <span><strong>{m.title}</strong><small>{names.get(m.pursuit_id)}</small></span>
          <time dateTime={m.target_date} className={m.target_date < today ? "urgent" : ""}>
            {m.target_date < today && "Overdue · "}{m.target_date === today ? "Today" : displayDate(m.target_date)}
          </time>
        </Link>
      </li>)}
    </WorkList>
    <WorkList title={<><CircleDot size={17} />Open issues</>} empty="No open issues in active pursuits.">
      {data.issues.map(i => <li key={i.id}>
        <Link to={`/pursuits/${i.pursuit_id}/issues#${i.id}`}>
          <span><strong>{i.title}</strong><small>{names.get(i.pursuit_id)}</small></span>
          <span className={"severity " + i.severity}>{i.severity}</span>
        </Link>
      </li>)}
    </WorkList>
  </div>;
}

export default function DashboardPage() {
  const { data, failed, reload } = useDashboardData<Overview>("/dashboard");
  const { openDialog } = useWorkspace();
  const [today, setToday] = useState(() => localDay());
  const [logging, setLogging] = useState(false);
  const [logged, setLogged] = useState<ActivePursuit>();

  useEffect(() => {
    const update = () => setToday(localDay());
    const timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);

  return <section className="dashboard" aria-labelledby="dashboard-heading">
    <header className="repo-line">
      <h1 id="dashboard-heading">Overview</h1>
      {!!data?.pursuits.length && !logging && <button className="primary"
        onClick={() => { setLogging(true); setLogged(undefined); }}>
        <GitCommitHorizontal size={17} />Quick commit
      </button>}
    </header>
    {failed && <p role="alert">Couldn’t refresh your activity. <button className="text-link" onClick={reload}>Try again</button></p>}
    {!data && !failed && <p role="status">Loading activity…</p>}
    {data && !data.pursuits.length && <div className="dashboard-start repo-line">
      <p>Create or <Link className="text-link" to="/pursuits">resume a pursuit</Link> to log a quick commit.</p>
      <button className="primary" onClick={() => openDialog({ mode: "create" })}>Create pursuit</button>
    </div>}
    {logging && !!data?.pursuits.length && <QuickCommit pursuits={data.pursuits} cancel={() => setLogging(false)}
      saved={p => { setLogged(p); setLogging(false); reload(); }} />}
    {logged && <p role="status">Commit logged in <Link className="text-link" to={`/pursuits/${logged.id}/commits`}>{logged.name}</Link>.</p>}
    <DailyPlan today={today} />
    <TodaysRoutines key={today} onChange={reload} />
    {data && <>
      <Contributions commits={data.activity} title="Contributions across all pursuits" />
      <WorkLists data={data} today={today} />
    </>}
  </section>;
}
