import { useState } from "react";
import { count, dateRange, shortDate, type Comparison, type Report, type Totals } from "../../api/insights";
import { formatDuration } from "../../api/repository";

const metrics = {
  minutes: "Time invested",
  commits: "Commits",
  active_days: "Active days",
  longest_streak: "Longest streak",
};

type Metric = keyof Totals;

function value(metric: Metric, n: number) {
  if (metric === "minutes") return formatDuration(n);
  if (metric === "longest_streak") return count(n, "day");
  return String(n);
}

export function Change({ current, previous, metric }: { current: number; previous: number; metric: Metric }) {
  const diff = current - previous;
  return <span className="ins-change" data-sign={Math.sign(diff)}>
    {diff === 0 ? "No change" : (diff > 0 ? "+" : "−") + value(metric, Math.abs(diff))}
  </span>;
}

export function Summary({ period, days }: { period: Comparison; days: number }) {
  return <section aria-label="Period summary" className="ins-summary ins-panel">
    {(Object.keys(metrics) as Metric[]).map(key => <div key={key}>
      <h2>{metrics[key]}</h2>
      <strong>{value(key, period.current[key])}</strong>
      <Change current={period.current[key]} previous={period.previous[key]} metric={key} />
      <small> vs prior {days} days</small>
    </div>)}
  </section>;
}

function Trend({ trend, days }: { trend: Comparison[]; days: number }) {
  const [metric, setMetric] = useState<"minutes" | "commits">("minutes");
  const [selected, setSelected] = useState(trend.length - 1);
  const peak = Math.max(...trend.flatMap(row => [row.current[metric], row.previous[metric]]));
  const step = metric === "minutes" ? (peak > 240 ? 120 : 30) : 2;
  const max = Math.max(1, Math.ceil(peak / step)) * step;
  const detail = trend[selected];
  function describe(row: Comparison, previous = false) {
    const n = previous ? row.previous[metric] : row.current[metric];
    return dateRange(row, previous ? -days : 0, days === 364) + " · " + (metric === "minutes" ? formatDuration(n) : count(n, "commit"));
  }
  return <section className="ins-panel ins-trend">
    <header>
      <h2>{days === 7 ? "Daily" : days === 364 ? "Four-week" : "Weekly"} activity</h2>
      <div role="group" aria-label="Chart metric" className="ins-switch">
        <button aria-pressed={metric === "minutes"} onClick={() => setMetric("minutes")}>Time</button>
        <button aria-pressed={metric === "commits"} onClick={() => setMetric("commits")}>Commits</button>
      </div>
    </header>
    <div className="ins-bars">
      <div className="ins-scale" aria-hidden="true">
        <span>{value(metric, max)}</span><span>{value(metric, max / 2)}</span><span>0</span>
      </div>
      {trend.map((row, i) => <button key={row.start} aria-pressed={i === selected}
        aria-label={describe(row) + " compared with " + describe(row, true)}
        onClick={() => setSelected(i)} onFocus={() => setSelected(i)} onMouseEnter={() => setSelected(i)}>
        <span className="ins-bar-pair">
          <span style={{ height: row.previous[metric] / max * 100 + "%" }} />
          <span style={{ height: row.current[metric] / max * 100 + "%" }} />
        </span>
        <span className="ins-axis">{shortDate(row.start)}</span>
      </button>)}
    </div>
    <div className="ins-legend" aria-live="polite">
      <span><b>Selected</b> {describe(detail)}</span>
      <span><b>Prior</b> {describe(detail, true)}</span>
    </div>
  </section>;
}

function Week({ week }: { week: Comparison }) {
  return <section className="ins-panel">
    <h2>Weekly comparison</h2>
    <p>{dateRange(week)} vs {dateRange(week, -7)}</p>
    <table className="ins-table ins-week">
      <thead><tr><th>Metric</th><th>Last 7 days</th><th>Prior 7</th></tr></thead>
      <tbody>
        {(["minutes", "commits", "active_days"] as const).map(key => <tr key={key}>
          <th>{metrics[key]}</th>
          <td><strong>{value(key, week.current[key])}</strong></td>
          <td>{value(key, week.previous[key])}</td>
        </tr>)}
      </tbody>
    </table>
  </section>;
}

export function Activity({ report, days }: { report: Report; days: number }) {
  return <div className="ins-grid ins-wide">
    <Trend trend={report.trend} days={days} />
    <Week week={report.week} />
  </div>;
}

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const slots = ["12–6 am", "6 am–12 pm", "12–6 pm", "6 pm–12 am"];

export function Patterns({ pattern }: { pattern: number[][] }) {
  const max = Math.max(...pattern.flat());
  return <section className="ins-panel">
    <h2>Activity patterns</h2>
    <p>Commits by local logging time</p>
    <table className="ins-heat" aria-label="Commit counts by weekday and time of day">
      <thead><tr><th scope="col">Time</th>{weekdays.map(day => <th key={day} scope="col">{day}</th>)}</tr></thead>
      <tbody>
        {slots.map((label, slot) => <tr key={label}>
          <th scope="row">{label}</th>
          {pattern.map((values, day) => <td key={day} data-level={max ? Math.ceil(values[slot] * 4 / max) : 0}
            title={weekdays[day] + " " + label + " · " + count(values[slot], "commit")}>{values[slot] || "–"}</td>)}
        </tr>)}
      </tbody>
    </table>
  </section>;
}
