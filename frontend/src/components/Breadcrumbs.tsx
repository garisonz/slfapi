import { ChevronRight } from "lucide-react";
import { Link, matchPath, useLocation } from "react-router";
import { overview, workspaceLinks } from "../navigation";

export default function Breadcrumbs({ pursuitName }: { pursuitName?: string }) {
  const { pathname } = useLocation();
  const current = workspaceLinks.find(({ to }) => pursuitName ? to === "/pursuits" : matchPath(to, pathname));
  if (!current || current === overview) return null;

  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li><Link to={overview.to}>{overview.label}</Link></li>
        {pursuitName && (
          <li>
            <ChevronRight size={14} aria-hidden="true" />
            <Link to={current.to}>{current.label}</Link>
          </li>
        )}
        <li aria-current="page">
          <ChevronRight size={14} aria-hidden="true" />
          {pursuitName ?? current.label}
        </li>
      </ol>
    </nav>
  );
}
