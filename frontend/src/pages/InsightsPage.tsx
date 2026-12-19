import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";

export default function InsightsPage() {
  return (
    <section className="reflection">
      <h1>Insights</h1>
      <p>Look back at what worked and decide what you’d like to repeat.</p>
      <h2>What helped you make progress this week?</h2>
      <Link className="text-link" to="/concept-guide">See an example in the Concept Guide <ArrowUpRight size={16} aria-hidden="true" /></Link>
    </section>
  );
}
