import { LiveBriefing } from "./live-briefing";
import { ReviewQueue } from "./review-queue";
import { WorkspacePanels } from "./workspace-panels";

const sections = [
  {
    id: "goals",
    label: "Goals",
    title: "What matters",
    text: "Top-level outcomes that shape project and task priority.",
  },
  {
    id: "projects",
    label: "Projects",
    title: "Active work",
    text: "Initiatives with status, health, next action, and goal links.",
  },
  {
    id: "tasks",
    label: "Tasks",
    title: "Next actions",
    text: "The concrete work Skippy uses to track progress and focus.",
  },
  {
    id: "inbox",
    label: "Inbox",
    title: "Review queue",
    text: "Reply tasks and other assistant suggestions awaiting approval.",
  },
  {
    id: "sources",
    label: "Sources",
    title: "Gmail and Calendar",
    text: "Read-only source items that can become tasks or context.",
  },
  {
    id: "memory",
    label: "Memory",
    title: "Searchable context",
    text: "Notes, decisions, sources, goals, projects, and tasks.",
  },
];

export default function Home() {
  return (
    <main className="shell">
      <header className="masthead">
        <div>
          <p className="eyebrow">Skippy</p>
          <h1>Current briefing</h1>
          <p className="lede">
            A calm command center for what stands out now, what needs attention,
            and what should stay in focus.
          </p>
        </div>
        <nav aria-label="Dashboard">
          {sections.map((section) => (
            <a href={`#${section.id}`} key={section.id}>
              {section.label}
            </a>
          ))}
        </nav>
      </header>

      <LiveBriefing />

      <ReviewQueue />
      <WorkspacePanels />
    </main>
  );
}
