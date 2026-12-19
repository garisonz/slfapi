import { Link, useLocation } from "react-router";

export default function Navbar() {
  const { state } = useLocation();

  return (
    <header className="app-header">
      <Link className="brand" to="/login" state={state}>
        SELF <span>API</span>
      </Link>
    </header>
  );
}
