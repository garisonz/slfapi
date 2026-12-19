import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { localDay, useDashboardData } from "./dashboard";
import type { RepoProps } from "./repository";
import { ApiError } from "./request";

type Check = { id: string; day: string; commit_hash: string | null };
export type Routine = {
  id: string; title: string; pursuit_id: string; pursuit_name: string;
  pursuit_status: string; active_branch: string; paused: boolean;
  weekly_target: number | null; rest_days: number[];
  duration: number | null; skills: string[]; checks: Check[];
};
export type Board = { today: string; week_start: string; routines: Routine[] };
export type SaveRoutine = (pursuitId: string, suffix: string, body?: object, method?: "POST" | "PUT" | "DELETE") => Promise<boolean>;
export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function dayAt(start: string, offset: number) {
  const date = new Date(start + "T12:00:00");
  date.setDate(date.getDate() + offset);
  return localDay(date);
}

export function progress(r: Routine, board: Board) {
  const paused = r.paused || r.pursuit_status !== "active";
  const today = r.checks.find(check => check.day === board.today);
  const total = r.checks.filter(check => check.day >= board.week_start).length;
  const target = r.weekly_target ?? 7 - r.rest_days.length;
  const weekday = (new Date(board.today + "T12:00:00").getDay() + 6) % 7;
  const rest = r.rest_days.includes(weekday);
  const met = total >= target;
  const due = !paused && !today && !rest && !met;
  return { paused, today, total, target, rest, met, due };
}

export function useRoutines(repository?: RepoProps, onChange?: () => void) {
  const { api } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const timezone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const scope = repository ? "&pursuit_id=" + repository.repo.id : "";
  const { data, failed, reload } = useDashboardData<Board>("/routines?timezone=" + timezone + scope);
  const busy = saving || !!repository?.busy;

  useEffect(() => {
    function update() {
      if (data && data.today !== localDay()) reload();
    }
    const timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [data, reload]);

  const save: SaveRoutine = async (pursuitId, suffix, body, method = "POST") => {
    if (busy) return false;
    setSaving(true);
    setError("");
    const path = "/routines" + suffix;
    try {
      if (repository) {
        if (!await repository.save(path, body, method)) return false;
      } else {
        await api("/pursuits/" + pursuitId + path, {
          method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
      }
      reload();
      onChange?.();
      return true;
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Couldn’t save changes. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  async function toggle(r: Routine) {
    if (!data) return;
    const { today } = progress(r, data);
    const path = "/" + r.id + "/checks/";
    if (today) {
      if (today.commit_hash && !window.confirm(
        "Undo this check-in and delete commit " + today.commit_hash + ", including any edits?"
      )) return;
      await save(r.pursuit_id, path + today.id, undefined, "DELETE");
    } else {
      await save(r.pursuit_id, path + data.today + "?timezone=" + timezone, undefined, "PUT");
    }
  }

  return { data, failed, reload, save, toggle, busy, error };
}
