export const statusLabels = {
  active: "Active",
  paused: "Paused",
  completed: "Completed",
  archived: "Archived",
};

export type Pursuit = {
  id: string;
  name: string;
  objective: string;
  status: keyof typeof statusLabels;
  skills: string[];
  created_at: string;
};
