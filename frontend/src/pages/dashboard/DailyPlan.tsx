import { Check, ChevronLeft, ChevronRight, ListChecks, NotebookPen, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { localDay, reflectionQuestion, useDashboardData, type FocusItem, type Plan } from "../../api/dashboard";
import { useAuth } from "../../auth/AuthContext";

export default function DailyPlan({ today }: { today: string }) {
  const [day, setDay] = useState(today);
  const date = new Date(day + "T12:00:00");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previousToday, setPreviousToday] = useState(today);
  if (previousToday !== today) {
    if (day === previousToday && !dirty && !busy) setDay(today);
    setPreviousToday(today);
  }

  function move(offset: number) {
    if (dirty && !window.confirm("Discard your unsaved changes and change days?")) return;
    const next = new Date(date);
    next.setDate(next.getDate() + offset);
    const target = offset ? localDay(next) : today;
    setDirty(false);
    setDay(target);
  }

  return <section aria-label="Daily plan">
    <div className="day-picker">
      <button aria-label="Previous day" disabled={busy} onClick={() => move(-1)}><ChevronLeft size={16} /></button>
      <time dateTime={day}>{date.toLocaleDateString(undefined, { dateStyle: "full" })}</time>
      <button aria-label="Next day" disabled={busy || day >= today} onClick={() => move(1)}><ChevronRight size={16} /></button>
      {day !== today && <button disabled={busy} onClick={() => move(0)}>Today</button>}
    </div>
    <DayContent key={day} day={day} today={today} setDirty={setDirty} busy={busy} setBusy={setBusy} />
  </section>;
}

type DayProps = {
  day: string; today: string;
  busy: boolean; setBusy: (value: boolean) => void; setDirty: (value: boolean) => void;
};

function DayContent(props: DayProps) {
  const path = "/dashboard/" + props.day;
  const { data, failed, reload } = useDashboardData<Plan>(path);
  if (failed) return <p role="alert">Couldn’t load this day. <button className="text-link" onClick={reload}>Try again</button></p>;
  if (!data) return <p role="status">Loading your plan…</p>;
  return <PlanEditor {...props} path={path} plan={data} />;
}

function PlanEditor({ day, today, path, plan, busy, setBusy, setDirty }: DayProps & { path: string; plan: Plan }) {
  const { api } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState(plan.focus);
  const [title, setTitle] = useState("");
  const [saved, setSaved] = useState(plan.reflection);
  const [body, setBody] = useState(plan.reflection);
  const [error, setError] = useState("");
  const completed = items.filter(item => item.done).length;

  async function write<T>(suffix: string, method: string, fields?: object) {
    setBusy(true);
    setError("");
    try {
      const result = await api<T>(path + suffix, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields),
      });
      return { result };
    } catch {
      setError("Couldn’t save your changes. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (!title.trim() || busy) return;
    const response = await write<FocusItem>("/focus", "POST", { title });
    if (response) {
      setItems([...items, response.result]);
      setTitle("");
      setDirty(body !== saved);
      input.current?.focus();
    }
  }

  async function change(item: FocusItem, remove = false) {
    const done = !item.done;
    setItems(remove ? items.filter(i => i.id !== item.id)
      : items.map(i => i.id === item.id ? { ...i, done } : i));
    const response = await write("/focus/" + item.id, remove ? "DELETE" : "PATCH", remove ? undefined : { done });
    if (!response) setItems(items);
  }

  async function reflect() {
    const response = await write<{ body: string }>("/reflection", "PUT", { body });
    if (response) {
      setSaved(response.result.body);
      setBody(response.result.body);
      setDirty(!!title);
    }
  }

  return <>
    <div className="daily-grid">
      <section className="dash-panel">
        <header className="repo-line">
          <h2><ListChecks size={18} />{day === today ? "Today’s focus" : "Focus"}</h2>
          <span className="focus-count" aria-live="polite">{completed} of {items.length} done</span>
        </header>
        <form className="add-focus" onSubmit={e => { e.preventDefault(); void add(); }}>
          <input ref={input} required aria-label="New focus item" maxLength={180} value={title} readOnly={busy}
            placeholder="Add a focus item…" onChange={e => {
              setTitle(e.target.value);
              setDirty(!!e.target.value || body !== saved);
            }} />
          <button className="primary" disabled={busy || !title.trim()}><Plus size={15} />Add</button>
        </form>
        <ul className="focus-list">
          {items.map(item => <li key={item.id}>
            <label>
              <input type="checkbox" checked={item.done} disabled={busy} onChange={() => void change(item)} />
              <span>{item.title}</span>
            </label>
            <button aria-label={"Remove " + item.title} disabled={busy} onClick={() => void change(item, true)}>
              <X size={16} />
            </button>
          </li>)}
        </ul>
      </section>
      <section className="dash-panel">
        <h2><NotebookPen size={17} />Daily reflection</h2>
        <label className="reflection-question" htmlFor="daily-answer">{reflectionQuestion(day)}</label>
        <textarea id="daily-answer" rows={3} value={body} maxLength={10000} readOnly={busy}
          placeholder="Write a private note…" onChange={e => {
            setBody(e.target.value);
            setDirty(!!title || e.target.value !== saved);
          }} />
        <div className="reflection-actions">
          {saved && saved === body && <span role="status"><Check size={15} />Saved</span>}
          <button className="primary" disabled={busy || body.trim() === saved} onClick={() => void reflect()}>
            Save reflection
          </button>
        </div>
      </section>
    </div>
    {error && <p role="alert">{error}</p>}
  </>;
}
