import { GitBranch } from "lucide-react";
import { Link, useLocation } from "react-router";

export default function Navbar() {
  const { state } = useLocation();

  return (
    <header className="app-header">
      <Link className="brand" to="/login" state={state}>
        <GitBranch size={18} aria-hidden="true" /> slfapi
      </Link>
    </header>
  );
}
