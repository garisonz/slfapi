import type { Pursuit } from "./pursuits";

type Entry = { id: string; created_at: string };
export type Branch = Entry & {
  name: string; hypothesis: string;
  state: "open" | "merged" | "archived";
  verdict: "adopted" | "partial" | "abandoned" | null;
};
export type Commit = Entry & {
  title: string; hash: string; duration: number; branch: string;
  milestone_ids: string[]; skills: string[]; notes: string;
};
export type Issue = Entry & {
  title: string; severity: string; closed: boolean; milestone_id: string | null; notes: string;
};
export type Task = { text: string; done: boolean };
export type Milestone = Entry & {
  title: string; target_date: string | null; checklist: Task[]; completed: boolean;
};
export type Release = Entry & {
  title: string; tag: string; notes: string; milestone_id: string | null;
};
export type TimelineItem = Release & { pursuit_name: string; pursuit_id: string };
export type Reflection = Entry & {
  kind: string; body: string; parent_id: string | null;
};
export type Repository = Pursuit & {
  readme: string; active_branch: string;
  branches: Branch[]; commits: Commit[]; issues: Issue[];
  routine_commit_ids: string[];
  milestones: Milestone[]; releases: Release[]; reflections: Reflection[];
};

export type RepoProps = {
  repo: Repository;
  save: (path: string, body?: object, method?: "POST" | "PUT" | "DELETE") => Promise<boolean>;
  busy: boolean;
};

export function onBranch(repo: Repository, name: string) {
  const included = new Set([name]);
  if (name === "main") {
    for (const branch of repo.branches) {
      if (branch.state === "merged") included.add(branch.name);
    }
  }
  return repo.commits.filter(commit => included.has(commit.branch));
}

export const splitSkills = (value: FormDataEntryValue | null) =>
  String(value ?? "").split(",").map(skill => skill.trim()).filter(Boolean);

export const displayDate = (value: string) =>
  new Date(value.length === 10 ? value + "T00:00:00" : value).toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric",
  });

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours || !minutes ? hours + "h" : "", remainder ? remainder + "m" : ""].filter(Boolean).join(" ");
}
