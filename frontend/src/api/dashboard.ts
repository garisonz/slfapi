import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import type { Commit, Issue } from "./repository";

export type Activity = Pick<Commit, "created_at" | "duration">;
export type ActivePursuit = {
  id: string;
  name: string;
  active_branch: string;
  last_commit: string | null;
  last_activity: string | null;
};

type WorkItem = { pursuit_id: string; id: string; title: string };
export type Overview = {
  activity: Activity[];
  pursuits: ActivePursuit[];
  issues: (WorkItem & Pick<Issue, "severity">)[];
  milestones: (WorkItem & { target_date: string })[];
};

export type FocusItem = { id: string; title: string; done: boolean };
export type Plan = { focus: FocusItem[]; reflection: string };

const questions = [
  "What did you learn today that changed your mind?",
  "What made it easier to get started today?",
  "Where did your time go, and was it worth it?",
  "What did you avoid today? What would make it easier tomorrow?",
  "What small win do you want to remember?",
  "What surprised you about your practice today?",
  "What would you do differently if you could repeat today?",
];

export function reflectionQuestion(day: string) {
  return questions[Math.floor(Date.parse(day) / 86400000) % questions.length];
}

export function useDashboardData<T>(path: string) {
  const { api } = useAuth();
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [api, path, revision]);

  const reload = useCallback(() => {
    setFailed(false);
    setRevision(n => n + 1);
  }, []);
  return { data, failed, reload };
}

export function localDay(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
