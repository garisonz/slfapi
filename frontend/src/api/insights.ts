export type Totals = {
  minutes: number;
  commits: number;
  active_days: number;
  longest_streak: number;
};

export type Comparison = {
  start: string;
  end: string;
  current: Totals;
  previous: Totals;
};

export type Progress = {
  id: string;
  name: string;
  status: string;
  last_active: string | null;
  current: Totals;
  previous: Totals;
};

type Completion = { id: string; pursuit_id: string; title: string; day: string; elapsed_days: number };
type Experiment = {
  id: string;
  pursuit_id: string;
  name: string;
  hypothesis: string;
  state: string;
  verdict: string | null;
  main: Totals;
  activity: Totals;
};
type JournalEntry = { id: string; pursuit_id: string | null; day: string; kind: string; body: string };

export type Report = {
  period: Comparison;
  week: Comparison;
  trend: Comparison[];
  pursuits: Progress[];
  skills: { name: string; minutes: number; commits: number }[];
  pattern: number[][];
  milestones: { finished: Completion[]; previous_count: number; undated_count: number; open_count: number };
  experiments: Experiment[];
  reflections: JournalEntry[];
};

export function shortDate(day: string, offset = 0, year = false) {
  const date = new Date(day + "T12:00:00");
  date.setDate(date.getDate() + offset);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: year ? "numeric" : undefined });
}

export function dateRange(period: Comparison, offset = 0, year = false) {
  const start = shortDate(period.start, offset, year);
  return period.start === period.end ? start : start + " – " + shortDate(period.end, offset, year);
}

export function count(n: number, noun: string) {
  return n + " " + noun + (n === 1 ? "" : "s");
}
