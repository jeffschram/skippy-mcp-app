"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

function dateValue(value?: number) {
  return value ? new Date(value).toLocaleDateString() : "No due date";
}

export function WorkspacePanels() {
  const focus = useQuery(api.rankings.focusNow);
  const goals = useQuery(api.goals.list);
  const projects = useQuery(api.projects.list);
  const tasks = useQuery(api.tasks.list);
  const sources = useQuery(api.sourceItems.recent, { limit: 30 });
  const notes = useQuery(api.notes.recent, { limit: 12 });
  const contacts = useQuery(api.contacts.list);
  const suggestions = useQuery(api.suggestions.listPending);
  const voiceProfiles = useQuery(api.voiceProfiles.list);
  const createGoal = useMutation(api.goals.create);
  const createProject = useMutation(api.projects.create);
  const createTask = useMutation(api.tasks.create);
  const updateGoal = useMutation(api.goals.update);
  const updateProject = useMutation(api.projects.update);
  const updateTask = useMutation(api.tasks.update);
  const reviewSuggestion = useMutation(api.suggestions.review);
  const [searchText, setSearchText] = useState("");
  const searchResults = useQuery(api.search.context, { text: searchText, limit: 10 });

  async function submitGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await createGoal({ title: String(form.get("title")), summary: String(form.get("summary") || "") || undefined });
    event.currentTarget.reset();
  }

  async function submitProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await createProject({ title: String(form.get("title")), nextAction: String(form.get("nextAction") || "") || undefined });
    event.currentTarget.reset();
  }

  async function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const projectId = String(form.get("projectId") || "");
    const goalId = String(form.get("goalId") || "");
    const dueAt = String(form.get("dueAt") || "");
    await createTask({
      title: String(form.get("title")),
      projectId: projectId ? projectId as Id<"projects"> : undefined,
      goalIds: goalId ? [goalId as Id<"goals">] : undefined,
      dueAt: dueAt ? new Date(`${dueAt}T12:00:00`).getTime() : undefined,
      importance: String(form.get("importance") || "medium") as "low" | "medium" | "high" | "critical",
      nextAction: String(form.get("nextAction") || "") || undefined,
    });
    event.currentTarget.reset();
  }

  return (
    <>
      <section className="workspace-section" aria-labelledby="focus-heading">
        <div className="section-heading">
          <div><p className="eyebrow">Focus now</p><h2 id="focus-heading">What deserves attention</h2></div>
          <p>{focus?.overloaded ? `${focus.focus.length + focus.overflow.length} priorities are competing for attention. Choose what moves today and defer the rest.` : "Up to five ranked tasks, with the reasons kept visible."}</p>
        </div>
        <div className="item-list">
          {focus?.focus.length ? focus.focus.map((task) => (
            <article className="work-item" key={task._id}>
              <div><p className="item-meta">Score {task.score} · {task.reasons.join(" · ")}</p><h3>{task.title}</h3><p>{task.nextAction ?? task.context ?? "Choose the next concrete action."}</p></div>
              <div className="compact-actions">
                <button onClick={() => updateTask({ taskId: task._id, status: "done" })}>Complete</button>
                <button onClick={() => updateTask({ taskId: task._id, pinned: !task.pinned })}>{task.pinned ? "Unpin" : "Pin"}</button>
                <button onClick={() => updateTask({ taskId: task._id, snoozedUntil: Date.now() + 86_400_000 })}>Snooze</button>
                <button onClick={() => updateTask({ taskId: task._id, status: "canceled" })}>Dismiss</button>
              </div>
            </article>
          )) : <p className="queue-state">No ranked tasks yet. Add one below or let Gmail triage create reply tasks.</p>}
        </div>
      </section>

      <section className="workspace-section" id="goals" aria-labelledby="goals-heading">
        <div className="section-heading"><div><p className="eyebrow">Goals</p><h2 id="goals-heading">What matters</h2></div><p>Broad or measurable outcomes that shape priority.</p></div>
        <form className="inline-form" onSubmit={submitGoal}><input name="title" placeholder="New goal" required /><input name="summary" placeholder="Optional context" /><button>Add goal</button></form>
        <div className="item-list">{goals?.map((goal) => <article className="work-item" key={goal._id}><div><h3>{goal.title}</h3><p>{goal.summary ?? goal.successCriteria ?? `${goal.horizon} · ${goal.importance}`}</p></div><div className="compact-actions"><button onClick={() => updateGoal({ goalId: goal._id, status: goal.status === "paused" ? "active" : "paused" })}>{goal.status === "paused" ? "Resume" : "Pause"}</button><button onClick={() => updateGoal({ goalId: goal._id, status: "achieved" })}>Achieved</button><button onClick={() => updateGoal({ goalId: goal._id, status: "archived" })}>Archive</button></div></article>)}</div>
      </section>

      <section className="workspace-section" id="projects" aria-labelledby="projects-heading">
        <div className="section-heading"><div><p className="eyebrow">Projects</p><h2 id="projects-heading">Active work</h2></div><p>Initiatives with a visible next action.</p></div>
        <form className="inline-form" onSubmit={submitProject}><input name="title" placeholder="New project" required /><input name="nextAction" placeholder="Next action" /><button>Add project</button></form>
        <div className="item-list">{projects?.map((project) => <article className="work-item" key={project._id}><div><h3>{project.title}</h3><p>{project.nextAction ?? project.summary ?? `${project.status} · ${project.importance}`}</p></div><div className="compact-actions"><button onClick={() => updateProject({ projectId: project._id, status: "active", health: "good" })}>Active</button><button onClick={() => updateProject({ projectId: project._id, status: "blocked", health: "blocked" })}>Blocked</button><button onClick={() => updateProject({ projectId: project._id, status: "done" })}>Done</button></div></article>)}</div>
      </section>

      <section className="workspace-section" id="tasks" aria-labelledby="tasks-heading">
        <div className="section-heading"><div><p className="eyebrow">Tasks</p><h2 id="tasks-heading">Next actions</h2></div><p>Manual tasks and automatic reply tasks share one list.</p></div>
        <form className="task-form" onSubmit={submitTask}>
          <input name="title" placeholder="New task" required /><input name="nextAction" placeholder="Concrete next action" />
          <select name="importance" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select>
          <select name="projectId" defaultValue=""><option value="">No project</option>{projects?.map((item) => <option value={item._id} key={item._id}>{item.title}</option>)}</select>
          <select name="goalId" defaultValue=""><option value="">No goal</option>{goals?.map((item) => <option value={item._id} key={item._id}>{item.title}</option>)}</select>
          <input name="dueAt" type="date" /><button>Add task</button>
        </form>
        <div className="item-list">{tasks?.filter((task) => !["done", "canceled"].includes(task.status)).map((task) => <article className="simple-item" key={task._id}><div><h3>{task.title}</h3><p>{task.nextAction ?? task.context ?? dateValue(task.dueAt)}</p></div><button onClick={() => updateTask({ taskId: task._id, status: "done" })}>Complete</button></article>)}</div>
      </section>

      <section className="workspace-section" id="sources" aria-labelledby="sources-heading">
        <div className="section-heading"><div><p className="eyebrow">Sources</p><h2 id="sources-heading">Retained context</h2></div><p>Only useful Gmail records are retained. Calendar remains comprehensive.</p></div>
        <div className="source-list">{sources?.map((source) => <article className="simple-item" key={source._id}><p className="item-meta">{source.provider.replace("_", " ")}</p><h3>{source.title}</h3><p>{source.provider === "google_calendar" ? (source.occurredAt ? new Date(source.occurredAt).toLocaleString() : "Calendar event") : (source.summary ?? "Retained Gmail context")}</p>{source.sourceUrl ? <a href={source.sourceUrl} target="_blank" rel="noreferrer">Open source</a> : null}</article>)}</div>
      </section>

      <section className="workspace-section" aria-labelledby="contacts-heading">
        <div className="section-heading"><div><p className="eyebrow">Contacts</p><h2 id="contacts-heading">People Skippy knows</h2></div><p>Created from retained correspondence, with explicit importance overrides coming next.</p></div>
        <div className="item-list">{contacts?.map((contact) => <article className="simple-item" key={contact._id}><h3>{contact.displayName}</h3><p>{contact.manualImportance ?? contact.inferredImportance} importance</p></article>)}</div>
      </section>

      <section className="workspace-section" id="memory" aria-labelledby="memory-heading">
        <div className="section-heading"><div><p className="eyebrow">Memory</p><h2 id="memory-heading">Search saved context</h2></div><p>Search goals, projects, tasks, notes, and retained sources.</p></div>
        <input className="search-input" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search Skippy memory" />
        {searchText ? <pre className="search-results">{JSON.stringify(searchResults, null, 2)}</pre> : <div className="item-list">{notes?.map((note) => <article className="simple-item" key={note._id}><h3>{note.summary ?? note.kind}</h3><p>{note.body}</p></article>)}</div>}
      </section>

      <section className="workspace-section" aria-labelledby="voice-heading">
        <div className="section-heading"><div><p className="eyebrow">Voice</p><h2 id="voice-heading">Writing profiles</h2></div><p>Generated from local Markdown samples for future review-only Gmail drafts.</p></div>
        <div className="item-list">{voiceProfiles?.map((profile) => <article className="simple-item" key={profile._id}><h3>{profile.mode}</h3><p>{profile.sampleCount} sample(s) · {profile.typicalLength ?? "Add samples to learn length"} · {profile.signOffStyle ?? "Add samples to learn sign-off"}</p></article>)}</div>
      </section>

      {suggestions?.some((suggestion) => suggestion.kind !== "source_review") ? (
        <section className="workspace-section" aria-labelledby="suggestions-heading">
          <div className="section-heading"><div><p className="eyebrow">Suggestions</p><h2 id="suggestions-heading">Assistant proposals</h2></div><p>Review-first changes proposed through MCP conversations.</p></div>
          <div className="item-list">{suggestions.filter((item) => item.kind !== "source_review").map((item) => <article className="work-item" key={item._id}><div><h3>{item.title}</h3><p>{item.body ?? item.kind}</p></div><div className="compact-actions"><button onClick={() => reviewSuggestion({ suggestionId: item._id, action: "accept" })}>Accept</button><button onClick={() => reviewSuggestion({ suggestionId: item._id, action: "reject" })}>Reject</button></div></article>)}</div>
        </section>
      ) : null}
    </>
  );
}
