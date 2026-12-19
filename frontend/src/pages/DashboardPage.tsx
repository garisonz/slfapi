import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

const destinations = [
  { to: "/pursuits", title: "Pursuits", description: "What are you working toward?" },
  { to: "/insights", title: "Insights", description: "What have you learned along the way?" },
  { to: "/concept-guide", title: "Concept Guide", description: "Explore the terms and see how they apply to a daily practice." },
];

export default function DashboardPage() {
  const [today] = useState(() => new Date().toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  }));

  return (
    <section aria-labelledby="dashboard-heading">
      <span className="eyebrow">{today}</span>
      <h1 id="dashboard-heading">Overview</h1>
      <ol className="overview-links">
        {destinations.map(({ to, title, description }, index) => (
          <li key={to}>
            <Link to={to}>
              <span className="index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
              <span className="open-link"><ArrowUpRight size={19} aria-hidden="true" /></span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
