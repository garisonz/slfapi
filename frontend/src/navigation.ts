import { BookOpen, ChartNoAxesColumn, UserRound, House, FolderGit2, CalendarCheck } from "lucide-react";

export const overview = { label: "Overview", to: "/dashboard", icon: House };

export const workspaceLinks = [
  overview,
  { label: "Pursuits", to: "/pursuits", icon: FolderGit2 },
  { label: "Routines", to: "/routines", icon: CalendarCheck },
  { label: "Insights", to: "/insights", icon: ChartNoAxesColumn },
  { label: "Profile", to: "/account", icon: UserRound },
  { label: "Concept Guide", to: "/concept-guide", icon: BookOpen },
];
