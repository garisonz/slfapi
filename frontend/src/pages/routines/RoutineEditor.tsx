import { useState } from "react";
import type { Pursuit } from "../../api/pursuits";
import { splitSkills } from "../../api/repository";
import { weekdays, type Routine, type SaveRoutine } from "../../api/routines";
import { Editor } from "../repository/Controls";

type Props = {
  pursuits: Pursuit[];
  initialPursuit: string;
  routine?: Routine;
  busy: boolean;
  save: SaveRoutine;
  close: () => void;
};

export default function RoutineEditor({ pursuits, initialPursuit, routine, busy, save, close }: Props) {
  const [weekly, setWeekly] = useState(!!routine?.weekly_target);
  const [rest, setRest] = useState(routine?.rest_days ?? []);
  const [timed, setTimed] = useState(!!routine?.duration);
  const [target, setTarget] = useState(routine?.weekly_target ?? 3);
  const [skills, setSkills] = useState(routine?.skills.join(", ") ?? "");
  const [minutes, setMinutes] = useState(String(routine?.duration ?? ""));
  const available = 7 - rest.length;

  function changeRest(day: number) {
    const next = rest.includes(day) ? rest.filter(d => d !== day) : [...rest, day];
    setRest(next);
    setTarget(Math.min(target, 7 - next.length));
  }

  return <Editor busy={busy} cancel={close} label={routine ? "Save changes" : "Create routine"}
    submit={async form => {
      const pursuitId = routine?.pursuit_id ?? String(form.get("pursuit"));
      const fields = {
        title: form.get("title"), rest_days: rest,
        weekly_target: weekly ? target : null, duration: timed ? Number(minutes) : null,
        skills: timed ? splitSkills(skills) : [],
      };
      if (await save(pursuitId, routine ? "/" + routine.id : "", fields, routine ? "PUT" : "POST")) close();
    }}>
    <h3>{routine ? "Edit routine" : "New routine"}</h3>
    <div className="repo-columns">
      <label>Routine name
        <input name="title" autoFocus required maxLength={180} pattern=".*\S.*" defaultValue={routine?.title}
          placeholder="Strength training" />
      </label>
      <label>Pursuit
        <select name="pursuit" required disabled={!!routine} defaultValue={routine?.pursuit_id || initialPursuit}>
          {!initialPursuit && !routine && <option value="">Choose a pursuit</option>}
          {pursuits.map(p => <option key={p.id} value={p.id}>{p.name}{p.status !== "active" && " (" + p.status + ")"}</option>)}
        </select>
      </label>
    </div>
    <div className="repo-columns">
      <label>Frequency
        <select value={weekly ? "weekly" : "daily"} onChange={e => setWeekly(e.target.value === "weekly")}>
          <option value="daily">Every non-rest day</option>
          <option value="weekly">Weekly target</option>
        </select>
      </label>
      {weekly && <label>Days per week
        <select value={target} onChange={e => setTarget(Number(e.target.value))}>
          {weekdays.slice(0, available).map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
      </label>}
    </div>
    <fieldset className="rest-picker">
      <legend>Planned rest days</legend>
      <div className="repo-group">
        {weekdays.map((name, i) => <button key={name} type="button" aria-pressed={rest.includes(i)}
          disabled={available === 1 && !rest.includes(i)} onClick={() => changeRest(i)}>{name}</button>)}
      </div>
      <small>{weekly ? `Choose any ${target} of ${available} available days each week.`
        : `Scheduled ${available} ${available === 1 ? "day" : "days"} per week.`} Rest days repeat every week.</small>
    </fieldset>
    <label className="routine-timed">
      <input type="checkbox" checked={timed} onChange={e => setTimed(e.target.checked)} />
      Automatically log a commit when I check in
    </label>
    {timed && <>
      <div className="repo-columns">
        <label>Minutes per check-in
          <input type="number" min={1} max={1440} required value={minutes} onChange={e => setMinutes(e.target.value)} />
        </label>
        <label>Skills (comma-separated)
          <input value={skills} onChange={e => setSkills(e.target.value)} placeholder="Strength, mobility" />
        </label>
      </div>
      <small>Each check-in logs this duration on the pursuit’s current branch. You can adjust the minutes in Commits.</small>
    </>}
  </Editor>;
}
