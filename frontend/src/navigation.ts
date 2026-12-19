import { BookOpen, ChartNoAxesColumn, CircleUserRound, LayoutGrid, Target } from "lucide-react";

export const overview = { label: "Overview", to: "/dashboard", icon: LayoutGrid };

export const workspaceLinks = [
  overview,
  { label: "Pursuits", to: "/pursuits", icon: Target },
  { label: "Insights", to: "/insights", icon: ChartNoAxesColumn },
  { label: "Profile", to: "/account", icon: CircleUserRound },
  { label: "Concept Guide", to: "/concept-guide", icon: BookOpen },
];
