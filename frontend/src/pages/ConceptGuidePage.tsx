import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import "./ConceptGuidePage.css";

const sections = {
  Pursuits: "/pursuits",
  Routines: "/routines",
  Insights: "/insights",
  Profile: "/account",
};

type Concept = {
  name: string;
  meaning: string;
  usage: string;
  example: string;
  section: keyof typeof sections;
};

const concepts: Concept[] = [
  {
    name: "Repository",
    meaning: "Personal pursuit or project",
    usage: "A dedicated space combining goals, skills, habits, notes, and activity history for one area of life.",
    example: "My reading pursuit includes a book list, notes, and one daily habit. I’ll read for ten minutes after breakfast.",
    section: "Pursuits",
  },
  {
    name: "Routine",
    meaning: "A habit you want to repeat",
    usage: "Set a weekly target, choose rest days and check in after each session. Timed check-ins can also create commits.",
    example: "I read for ten minutes on four mornings each week. Sunday is a rest day.",
    section: "Routines",
  },
  {
    name: "Commit",
    meaning: "Completed activity or recorded progress",
    usage: "An honest timestamped entry capturing what you studied, built, practiced, or shipped.",
    example: "Monday, 8:15 a.m. — I read chapter three for 20 minutes and wrote down two questions.",
    section: "Pursuits",
  },
  {
    name: "Contribution graph",
    meaning: "Daily self-improvement activity",
    usage: "A 52-week visual record of consistency showing active streaks, intensity, and momentum over time.",
    example: "Looking back over the year, I can see that I read most consistently in the months when I took the train to work.",
    section: "Insights",
  },
  {
    name: "Issues",
    meaning: "Problems, weaknesses, or challenges",
    usage: "Track recurring friction points, blind spots, or habits to debug and close deliberately.",
    example: "I reach for my phone during reading time. This week I’ll leave it in another room and see if I finish a chapter.",
    section: "Pursuits",
  },
  {
    name: "Milestones",
    meaning: "Personal goals",
    usage: "Group checklists, target dates, and linked commits around clear outcomes.",
    example: "By the end of June, I’ll finish three books and write a one-page reflection on each.",
    section: "Pursuits",
  },
  {
    name: "Branches",
    meaning: "Alternative approaches or experiments",
    usage: "Test new routines or study methods without overwriting your main working system. Merge what sticks.",
    example: "For two weeks, I’ll try reading before bed and compare how much I remember with my usual morning sessions.",
    section: "Pursuits",
  },
  {
    name: "Releases",
    meaning: "Significant personal achievements",
    usage: "Version-tag breakthroughs, completed projects, and milestones worth remembering.",
    example: "Reading journal v1.0 — I published my first collection of twelve book reviews.",
    section: "Profile",
  },
  {
    name: "README",
    meaning: "Purpose, objectives, and personal philosophy",
    usage: "The living manifesto at the top of each pursuit defining why it matters and how you operate.",
    example: "I read to understand other people’s perspectives. After each book, I’ll write down one idea that changed my mind.",
    section: "Pursuits",
  },
  {
    name: "Discussions",
    meaning: "Reflections and ideas",
    usage: "Threaded notes for retrospectives, candid questions, and follow-up observations.",
    example: "Which ideas from this month’s books did I actually use? I’ll revisit this question after my next project.",
    section: "Pursuits",
  },
  {
    name: "Insights",
    meaning: "Personal growth analytics",
    usage: "Longitudinal views of weekly cadence, time allocation, streaks, and practiced skills.",
    example: "I read five mornings this week, up from two last week. Leaving the book on the table helped me remember to read.",
    section: "Insights",
  },
  {
    name: "Profile",
    meaning: "Personal identity and accomplishments",
    usage: "Your long-term body of work, personal philosophy, pinned pursuits, and releases timeline.",
    example: "My profile highlights my reading journal, my first published reviews, and the books that shaped my thinking.",
    section: "Profile",
  },
];

function ConceptRow({ concept }: { concept: Concept }) {
  const [open, setOpen] = useState(false);
  const { name, meaning, usage, example, section } = concept;
  const exampleId = "example-" + name.toLowerCase().replaceAll(" ", "-");

  return (
    <tbody>
      <tr className="concept-row">
        <th scope="row">{name}</th>
        <td className="meaning">{meaning}</td>
        <td className="usage">{usage}</td>
        <td className="open">
          <button type="button" aria-expanded={open} aria-controls={exampleId}
            aria-label={open ? `Hide ${name} example` : `View ${name} example`}
            onClick={() => setOpen(!open)}>
            {open ? "Hide" : "View"} <ChevronDown size={15} aria-hidden="true" />
          </button>
        </td>
      </tr>
      <tr id={exampleId} hidden={!open}>
        <td colSpan={4} className="example">
          <strong>{name} example</strong>
          <p>“{example}”</p>
          <Link className="text-link" to={sections[section]}>
            Go to {section} <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </td>
      </tr>
    </tbody>
  );
}

export default function ConceptGuidePage() {
  return (
    <section className="guide">
      <h1 id="guide-heading">Concept Guide</h1>
      <p>Select View to see how each concept applies to a reading habit.</p>
      <table aria-labelledby="guide-heading">
        <thead>
          <tr>
            <th scope="col">Concept</th>
            <th scope="col">slfapi meaning</th>
            <th scope="col">How to use it</th>
            <th scope="col" className="open">Open</th>
          </tr>
        </thead>
        {concepts.map((concept) => <ConceptRow key={concept.name} concept={concept} />)}
      </table>
    </section>
  );
}
