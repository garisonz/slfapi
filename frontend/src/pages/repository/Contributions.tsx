import { useState } from "react";
import type { Activity } from "../../api/dashboard";
import { formatDuration } from "../../api/repository";
import "./Contributions.css";

function calendar(commits: Activity[], months: number) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today.getFullYear(), today.getMonth() - months + 1, 0);
  start.setDate(Math.min(start.getDate(), today.getDate()) + 1);
  const counts = new Map<number, number>();
  let minutes = 0;
  let total = 0;
  for (const commit of commits) {
    const day = new Date(commit.created_at).setHours(0, 0, 0, 0);
    if (day < start.getTime() || day > today.getTime()) continue;
    counts.set(day, (counts.get(day) ?? 0) + 1);
    minutes += commit.duration;
    total++;
  }

  const days = [];
  const labels = [];
  const cursor = new Date(start);
  // Align weeks to Sunday and advance in local calendar days across clock changes.
  cursor.setDate(cursor.getDate() - cursor.getDay());
  // Leave two columns for the first month label when the range starts mid-month.
  const firstLabelEnd = new Date(cursor);
  firstLabelEnd.setDate(cursor.getDate() + 13);
  let lastMonth = -1;
  while (cursor <= today) {
    const count = counts.get(cursor.getTime()) ?? 0;
    const week = Math.floor(days.length / 7);
    if (cursor >= start && cursor.getMonth() !== lastMonth) {
      if (week > 0 || firstLabelEnd.getMonth() === start.getMonth()) {
        labels.push({ week, name: cursor.toLocaleDateString("en", { month: "short" }) });
      }
      lastMonth = cursor.getMonth();
    }
    days.push({ date: cursor.toDateString(), count, visible: cursor >= start });
    cursor.setDate(cursor.getDate() + 1);
  }
  return { days, labels, total, minutes, active: counts.size };
}

export default function Contributions({ commits, title = "Your contributions" }: { commits: Activity[]; title?: string }) {
  const [months, setMonths] = useState(12);
  const { days, labels, total, minutes, active } = calendar(commits, months);
  const period = months === 12 ? "year" : months + " months";
  return (
    <section className="repo-card contributions" aria-label={title}>
      <header className="repo-line">
        <div>
          <div className="repo-group">
            <h2>{title}</h2>
            <span>{total} {total === 1 ? "commit" : "commits"} in the past {period}</span>
          </div>
          <p>{active} active {active === 1 ? "day" : "days"} · {formatDuration(minutes)} invested</p>
        </div>
        <div className="period" role="group" aria-label="Contribution period">
          {[12, 6, 3].map(value => <button key={value} aria-pressed={months === value}
            onClick={() => setMonths(value)}>{value}m</button>)}
        </div>
      </header>
      <div className="calendar-layout">
        <div className="weekdays"><span>Mon</span><span>Wed</span><span>Fri</span></div>
        <div className="calendar-scroll">
          <div className="contribution-calendar" data-months={months}>
            {labels.map(({ week, name }) => <span key={week} style={{ gridColumn: week + 1, gridRow: 1 }}>{name}</span>)}
            {days.map(({ count, date, visible }, i) => visible && <span key={date}
              className="day" data-level={Math.min(4, count)}
              style={{ gridColumn: Math.floor(i / 7) + 1, gridRow: i % 7 + 2 }}
              title={`${date} · ${count} ${count === 1 ? "commit" : "commits"}`} />)}
          </div>
        </div>
      </div>
      <div className="calendar-key">
        Less {[0, 1, 2, 3, 4].map(level => <span key={level} className="day" data-level={level} />)} More
      </div>
    </section>
  );
}
