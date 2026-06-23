# Skippy Dev Spec

## Product Definition

Skippy is a personal executive assistant, chief of staff, and office manager. It helps organize life and work, identifies what matters, keeps the user focused on top priorities, and helps flesh out project ideas.

Skippy should be intelligent enough to infer useful context, make suggestions, and push back when the user is overcommitted, distracted, or acting against stated goals. Pushback should always include a constructive next action.

The user has ADD and wants help with attention management, organization, and prioritization.

## North Star

Open the web app and see a current briefing that explains what is going on and what is important.

The briefing should synthesize:

- Gmail
- Google Calendar
- High-priority tasks
- Active projects
- Top-level goals

The briefing should not be noisy. If nothing important stands out, Skippy should say so and keep the user anchored to planned priorities.

## MVP Boundary

The MVP should accomplish this end to end:

1. Open the web app and see a current briefing.
2. Briefing uses Gmail, Google Calendar, goals, projects, and high-priority tasks.
3. Skippy can suggest reply tasks for important emails.
4. User can create and manage goals.
5. User can create and manage projects.
6. User can create and manage tasks related to projects and optionally goals.
7. Goals influence priority ranking.
8. Assistant-generated changes are review-first.

## Deferred

### iMessage And Texts

iMessage/text support is desirable but not part of the MVP.

Likely future path:

- Local Mac-only read importer from Messages data.
- Convert selected recent messages into `sourceItems`.
- No sending at first.
- Treat message import as sensitive and opt-in.

### Developer Project Integrations

Skippy should be aware of software projects at a high level, but Codex/Claude and issue trackers are better suited for fine-grained implementation tracking.

Later integrations may include:

- GitHub
- Jira/Linear
- Slack/Discord
- Coding harness handoffs

Skippy's job is project awareness, commitments, decisions, deadlines, and handoffs, not commit-by-commit software tracking.

## Product Jobs

### Attention Management

Skippy should sift through email, calendar, and tasks to surface what stands out right now.

Important signals include:

- Known important people
- Clients and prospects
- Money, bills, contracts, and opportunities
- Deadlines
- Items waiting on the user
- Family, health, home, and relationship obligations
- Urgent or upset tone
- Calendar logistics
- Active goals or projects
- Messages ignored too long
- Spam, promotional, and routine email should be aggressively down-ranked

### Task And Priority Management

Skippy should create and manage tasks inside the web app. Tasks are the primary evidence that goals are moving forward or stalling.

Tasks should have a simple visible core:

- Title
- Status
- Priority
- Due date when known
- Linked source or context

Optional fields can include:

- Goal
- Project
- Summary
- Suggested next action
- Effort or energy level
- Reminder
- Waiting-on person

### Goals And Weekly Review

Skippy should support high-level goals, especially:

- Business
- Creative
- Money
- Relationships

There should eventually be a regular weekly goals interview. Skippy should arrive with inferred context, not a blank slate.

The weekly check-in should help decide:

- Which goals are still active
- What moved forward
- What stalled
- What should be killed or paused
- What deserves focus this week
- What concrete next actions should be scheduled
- Whether the calendar matches priorities
- Whether email/tasks are pulling attention away from goals
- What the user may be avoiding
- What new opportunities showed up

### Email Triage And Reply Tasks

For MVP, when an email stands out, Skippy should create or suggest a task to reply. It should not send email.

Initial behavior:

- Review-first suggestions for reply tasks.
- Link each task back to the source email/thread.
- Explain why the email matters.
- Allow approve, edit, or reject.

Later behavior:

- Auto-create reply tasks for high-confidence important emails.
- Draft replies in the user's voice.
- Create Gmail drafts with review.
- Eventually send within explicit trust rules.

### Writing Voice

Voice learning should start from Markdown files provided by the user, not sent-mail scraping.

Initial sample structure:

```txt
writing-samples/
  professional/
    examples.md
  personal/
    examples.md
```

Skippy should maintain two initial voice modes:

- Professional email voice
- Personal email voice

Skippy can infer which mode to use from recipient and context. When uncertain, it should default conservative or ask.

The first voice profile should capture:

- Greeting style
- Typical length
- Tone
- Sign-off style

## Autonomy Model

The north star is eventual full autonomy, but autonomy must be earned gradually.

1. **Observe**: read/import/summarize only.
2. **Suggest**: propose tasks, reply tasks, project updates, priority changes, and goal links.
3. **Draft**: create draft responses or prepared actions, but require approval before execution.
4. **Execute With Confirmation**: perform actions after explicit confirmation.
5. **Autonomous Within Rules**: perform low-risk actions automatically with audit logs and clear escalation boundaries.
6. **Full Delegation**: act like a trusted assistant, with scoped permissions, auditability, and review paths.

## Architecture

Convex is the system of record. The Next.js web app is the user control surface. The standalone MCP app is the curated assistant-facing tool layer and the durable boundary between assistant harnesses and saved Skippy memory.

Codex, Claude Code, or another MCP-connected harness may use its own connectors to read Gmail, Google Calendar, iMessage, Slack, GitHub, local files, browser pages, or other sources. After the harness reads and reasons over that data, it must call Skippy MCP tools to save only structured, useful results into Convex. Clear noise should be discarded before storage.

Native Skippy source sync adapters may still exist for background jobs, fallback, and harnesses that lack a connector. These adapters are not the only ingestion path.

```txt
Harness connectors
  -> Codex / Claude / other MCP client
    -> Skippy MCP structured save tools
      -> Convex sourceItems, tasks, suggestions, contacts, audit log

Optional native source adapters
  -> Skippy MCP sync/import tools
    -> Convex sourceItems, tasks, suggestions, contacts, audit log

Browser
  -> Next.js dashboard
    -> Convex React client
      -> Convex database

Browser
  -> Next.js Google OAuth start/callback routes
    -> Store server-side Google tokens in Convex

MCP client
  -> Standalone MCP app /api/mcp
    -> shared MCP tool handler
      -> Convex queries/mutations and optional native adapter reads
        -> Convex database
```

The web app may host browser OAuth redirects when an adapter requires a browser flow. It must not directly read private external source records for briefing generation. The dashboard shows source-derived results only after MCP tools or reviewed user actions import them into Convex.

`apps/web/app/api/mcp` may remain temporarily as a local compatibility route, but production deployment should split `apps/web` and `apps/mcp`.

## Repo Shape

```txt
apps/
  web/
    app/
      globals.css
      layout.tsx
      page.tsx
    package.json
  mcp/
    app/
      api/mcp/route.ts
      api/health/route.ts
    package.json
convex/
  schema.ts
  context.ts
  goals.ts
  notes.ts
  prioritySignals.ts
  projects.ts
  sourceItems.ts
  suggestions.ts
  tasks.ts
packages/
  core/
    src/
      index.ts
      priorityRubric.ts
      types.ts
  mcp/
    src/
      auth.ts
      index.ts
      server.ts
```

## Frontend Rules

- Do not use Tailwind in any way.
- Styling lives in plain CSS.
- Use `apps/web/app/globals.css` for current global styles.
- Keep CSS variables minimal and only add variables actually used by the current UI.
- A later design system can replace or expand this foundation.

## Data Model

### `goals`

Top-level outcomes the user cares about. Projects and tasks can contribute to goals, but do not have to.

- `title`
- `summary`
- `status`: `active`, `paused`, `achieved`, `archived`
- `horizon`: `week`, `month`, `quarter`, `year`, `ongoing`
- `importance`: `low`, `medium`, `high`, `critical`
- `successCriteria`
- `createdAt`
- `updatedAt`
- `archivedAt`

### `projects`

Canonical projects and initiatives.

- `title`
- `summary`
- `status`: `active`, `blocked`, `paused`, `done`, `archived`
- `importance`: `low`, `medium`, `high`, `critical`
- `health`: `good`, `watch`, `blocked`, `unknown`
- `goalIds`
- `nextAction`
- `deadlineAt`
- `createdAt`
- `updatedAt`
- `archivedAt`

### `tasks`

Concrete actions.

- `title`
- `status`: `todo`, `doing`, `waiting`, `done`, `canceled`
- `projectId`
- `goalIds`
- `dueAt`
- `importance`
- `urgency`: `low`, `medium`, `high`
- `sourceId`
- `createdAt`
- `updatedAt`

### `notes`

Captured memory and observations.

- `body`
- `summary`
- `kind`: `note`, `decision`, `meeting`, `idea`, `source`
- `projectId`
- `tags`
- `provenance`
- `createdAt`
- `updatedAt`

### `suggestions`

Assistant-proposed changes that need review.

- `kind`: `task`, `project_update`, `note`, `decision`, `link`
- `status`: `pending`, `accepted`, `rejected`, `edited`
- `title`
- `body`
- `payload`
- `confidence`
- `sourceTool`
- `createdAt`
- `reviewedAt`

### `sourceItems`

Read-only imported source records from Gmail, Google Calendar, harness imports, manual import, and future connectors.

- `provider`: `gmail`, `google_calendar`, `imessage`, `sms`, `slack`, `github`, `jira`, `web`, `file`, `manual`
- `providerId`
- `sourceUrl`
- `title`
- `body`
- `summary`
- `occurredAt`
- `relevance`: `relevant`, `uncertain`
- `relevanceConfidence`
- `relevanceReasons`
- `contactIds`
- `recurringEventId`
- `metadata`
- `createdAt`
- `updatedAt`

### `prioritySignals`

Inspectable signals used to rank goals, projects, tasks, source items, and suggestions.

- `targetTable`
- `targetId`
- `kind`
- `label`
- `weight`
- `score`
- `reason`
- `source`
- `expiresAt`
- `createdAt`

### `rubricVersions`

Versioned priority policy. Each version stores editable signal weights and user-facing policies. When Skippy changes the rubric, active priorities are recalculated immediately while previous versions remain available for explanation and rollback.

### `learnedRules`

Versioned, reversible personal rules learned from explicit instructions and behavior. Rules can adjust sender filtering, sender importance, content handling, project treatment, contact importance, calendar handling, or general ranking behavior.

### `priorityRankings`

Calculated ranking snapshots for goals, projects, tasks, source items, and suggestions. A current snapshot stores the rubric version, total score, bucket, contributing signals, rank, and a plain-language explanation.

### `feedbackEvents`

Append-only behavioral and explicit feedback such as completion, postponement, snoozing, dismissal, promotion, demotion, pinning, review decisions, and focus-list reordering.

### `contacts` And `contactMethods`

First-class people records created automatically for genuine correspondents while excluding obvious automated senders and mailing lists. Contacts store relationship context, linked goals and projects, interaction recency, manual importance, inferred importance, and explainable inference reasons. Multiple email addresses or future phone numbers can link to one contact.

### `recurringEvents`

Shared context for a recurring Calendar series. Individual event instances remain in `sourceItems`; durable notes, standard preparation, repeated follow-ups, linked contacts, and inferred series importance belong on the recurring record.

### `weeklyGoalReviews` And `weeklyGoalReviewEntries`

Saved review sessions for a conversational weekly interview in any MCP-connected assistant. Every active goal is reviewed. Convex stores summaries, reflections, blockers, next actions, and the rubric version used during the review.

### `auditLog`

Tool calls and accepted mutations.

- `actor`
- `action`
- `targetTable`
- `targetId`
- `metadata`
- `createdAt`

## MVP Source Integrations

### Harness Connector Ingestion

Codex, Claude Code, or another MCP-connected harness may use its own source connectors to read external context, then call Skippy MCP to persist only structured results. This is the preferred portable pattern for connectors that Skippy should not own directly, including iMessage/texts, Slack, GitHub, Jira, browser research, and local files.

The canonical runbook is `docs/CONNECTOR_INGESTION_RUN.md`. The repo command `pnpm connector:prompt` prints a reusable prompt for a harness ingestion pass.

The ingestion run should:

- start with `get_now_context`,
- inspect a bounded source window,
- call `save_source_triage_result` for relevant or uncertain items,
- skip clear noise without Convex storage,
- propose linked tasks for required replies, prep, follow-up, invoices, risks, and commitments,
- report inspected/saved/uncertain/discarded counts.

### Gmail

Start read-only. Ingestion may happen through either native Skippy sync or a harness connector that calls Skippy MCP save tools.

- Backfill all messages, including spam and trash, through paginated MCP sync runs.
- Use Gmail history IDs for incremental updates after backfill completes.
- Preserve sender, recipients, subject, timestamps, labels, and source URL or provider ID.
- Detect possible commitments, waiting states, deadlines, and people.
- Write uncertain interpretations as `suggestions`, not tasks.
- Never send, archive, delete, or label email from the MVP surface.

### Google Calendar

Start read-only. Calendar ingestion may happen through either native Skippy sync or a harness connector that calls Skippy MCP save tools.

- Discover every readable calendar through the user's calendar list.
- Backfill all events through paginated MCP sync runs.
- Use Calendar sync tokens for incremental updates after backfill completes.
- Preserve event title, attendees, start/end, location, meeting URL, description summary, and provider ID.
- Feed near-term events into `get_now_context`.
- Create suggestions for prep tasks, follow-ups, and relevant project links.
- Never create, update, or cancel events from the MVP surface.

Calendar events land as `sourceItems`. Gmail messages are classified before storage: save relevant messages, queue uncertain messages for review, and discard clear noise. Normalize high-confidence interpretations automatically; send uncertain interpretations to `suggestions`.

Harness-based ingestion follows the same policy. The harness can read broadly with its connector, but Skippy MCP should receive only:

- relevant source records,
- uncertain source records for review,
- proposed tasks or decisions,
- contact/ranking signals,
- explicit feedback.

Clear noise is acknowledged by the harness and not saved in Convex.

## Priority Rubric

Use a transparent weighted rubric backed by explicit `prioritySignals`. AI extracts signals and learns preferences, but surfaced priorities must remain explainable.

The default briefing mixes business, money, creative, and relationship priorities together by score. `Focus now` contains at most five items. When more than five items qualify, Skippy should show an overload alert, recommend concrete next actions, and move the remainder into visible overflow under `Needs attention soon`.

Skippy may point out a neglected goal area as a gentle `Worth considering` note, but it should not reserve briefing slots or automatically displace higher-ranked work.

Initial weights:

- User pinned or manually marked critical: `+100`
- Goal alignment with high or critical goal: `+40`
- Due within 24 hours: `+35`
- Due within 7 days: `+20`
- Calendar event within 24 hours: `+25`
- Waiting on user response: `+25`
- Blocked active project: `+20`
- Recent Gmail or Calendar activity on linked project: `+15`
- Stale active project with no update in 14 days: `+10`
- Low confidence inferred item: `-15`
- Archived, done, canceled, or muted item: exclude or heavily down-rank

Commitments to other people and private tasks use the same rubric. A commitment is evidence, not a privileged lane.

Manual pins remain active until the user removes them. Skippy may suggest breaking down a stalled pinned item, but never unpin it automatically.

Skippy learns from explicit feedback and behavior: completed, postponed, snoozed, dismissed, promoted, demoted, reordered, accepted, edited, and rejected items. It may automatically tune global weights and create personalized rules. Changes must be gradual, bounded, versioned, explainable, reversible, and followed by immediate recalculation of active priorities. Explicit instructions outrank inferred behavior.

Do not hide priority behind embeddings. Embeddings can help find related context, but explicit signals decide what floats to the top.

## Email Triage Policy

Comprehensive Gmail ingestion means inspect everything, not store everything.

- Clear relevance: save the full normalized email body and useful metadata as a `sourceItem`.
- Clear noise: discard before writing to Convex. Do not save per-message records, counts, or summaries.
- Uncertain relevance: save a compact review item indefinitely until accepted or dismissed.
- Usually noisy sender with an unusual actionable message: inspect and override the sender rule.
- Possible reply requirement: never silently discard.
- High-confidence reply requirement: automatically create a ranked task.
- Medium- or low-confidence reply requirement: create a review-queue proposal.

Relevant emails are those that require a reply; affect a goal, project, task, calendar event, or important relationship; contain a commitment, deadline, decision, or risk; or contain information likely to be needed later.

Sender-level filtering preferences may be saved as compact learned rules. Full bodies are stored only for emails classified as relevant. Uncertain review items store enough metadata and summary for review without copying the full body until promoted.

## Calendar Policy

Save every Calendar event. Calendar is already a curated source and the volume is manageable.

- Save individual event instances for workload, preparation, cancellations, and follow-ups.
- Link recurring instances to a shared `recurringEvents` record.
- Attach durable notes and repeated follow-ups to the series automatically when confidence is high.
- Keep unusual one-off context attached to the individual event.
- Promote repeated occurrence-specific patterns into series context with an audit entry and undo.

## Automatic Action Policy

Default to automated action when confidence is high. Place uncertain interpretation or linkage into the review queue.

- Automatically infer high-confidence links among emails, events, recurring meetings, contacts, tasks, projects, and goals.
- Automatically create high-confidence reply tasks.
- Automatically revise a stalled task's concrete next action or split an oversized task into smaller tasks.
- Automatically infer contact importance while preserving explicit importance overrides.
- Propose inferred new goals for review; never activate a new inferred goal automatically.
- Preserve an audit trail and easy undo for automatic changes.

Risky actions remain outside the automatic boundary for now: sending email, spending money, canceling meetings, and deleting data.

## Weekly Goal Review

The weekly check-in is a conversation in Codex, Claude, or another MCP-connected assistant. Convex is the shared context, not the chat UI. Each review starts from saved Convex context and walks through every active goal because the active goal list should remain manageable.

Goals may be broad and directional, measurable, milestone-based, or habit-oriented. Skippy should use saved context to ask what changed, whether the goal still matters, what is blocked or neglected, the most useful next action, and whether importance, status, or linked projects should change.

## Web Dashboard

### Now

The default screen. Shows the current briefing, active priorities, urgent tasks, open loops, recent notes, and pending suggestions.

Each surfaced item should eventually explain why it is important: deadline, goal alignment, waiting-on state, user pin, meeting proximity, recent source activity, or repeated resurfacing.

### Goals

Top-level view of outcomes, linked projects, linked tasks, and current priority signals.

### Projects

Project list and detail view with status, health, next action, linked tasks, linked goals, and recent notes.

### Tasks

Task management UI for personal operating tasks. Must support goal/project linking, status, priority, due dates, and source context.

### Inbox

Pending suggestions and captured notes that need review.

### Sources

Gmail and Google Calendar source feed with normalization suggestions and links to related goals, projects, tasks, and notes.

The view reads only Convex `sourceItems`. It does not call Google APIs.

### Memory

Searchable notes, projects, tasks, source items, and decisions.

## MCP Tools

MCP tools should expose intent-shaped operations, not raw database access.

### Current/early tools

- `get_now_context`
- `capture_note`
- `sync_google_sources`
- `save_source_triage_result`

### MVP tools

- `search_context`
- `list_active_goals`
- `list_active_projects`
- `get_project_context`
- `import_source_item`
- `propose_task`
- `propose_project_update`
- `record_decision`
- `review_suggestion`
- `save_source_triage_result`

## Auth And Safety

- Development can run MCP without auth only when `SKIPPY_MCP_BEARER_TOKEN` is unset.
- Production MCP must require `Authorization: Bearer <token>`.
- Google OAuth tokens must be stored server-side and never exposed to the browser.
- Tool calls should be logged before public deployment.
- Risky writes go to `suggestions` first. Sending email, spending money, canceling meetings, and deleting data always require review for now.
- The dashboard remains the correction surface.

## Implementation Task List

### Foundation

- [x] Create pnpm workspace.
- [x] Create Next.js web app.
- [x] Create standalone MCP app.
- [x] Create Convex backend.
- [x] Create shared core package.
- [x] Create MCP package.
- [x] Configure Convex deployment/codegen.
- [x] Add plain CSS frontend shell without Tailwind.

### Convex

- [x] Define initial schema for goals, projects, tasks, notes, suggestions, source items, priority signals, and audit log.
- [x] Add starter functions for goals.
- [x] Add starter functions for projects.
- [x] Add starter functions for tasks.
- [x] Add starter functions for notes.
- [x] Add starter functions for source items.
- [x] Add starter functions for priority signals.
- [x] Add `getNowContext` query.
- [x] Add schema for rubric versions, learned rules, ranking snapshots, and feedback events.
- [x] Add schema for contacts, recurring events, and weekly goal review sessions.
- [x] Add update/archive functions for goals, projects, and tasks.
- [x] Add suggestion review/accept/reject flow.
- [x] Add simple search query.
- [x] Add starter audit log writes for reviewed suggestions and task updates.
- [x] Add versioned priority scoring and recalculation functions.
- [x] Add bounded automatic rubric tuning and learned-rule functions.
- [x] Add learned-rule storage and reversible disable operation.
- [x] Add contact CRUD, correspondence inference, and importance updates.
- [x] Add weekly goal review functions for MCP conversations.

### Gmail And Calendar

- [x] Configure Google OAuth app.
- [x] Add Google connect/callback routes.
- [x] Store Google account connection metadata.
- [x] Store refresh token server-side in Convex for local MVP.
- [x] Protect token reads/writes with a server integration secret.
- [x] Import Gmail threads as `sourceItems` through MCP.
- [x] Import Calendar events as `sourceItems` through MCP.
- [x] Add resumable all-message Gmail backfill and history-ID incremental sync.
- [x] Add readable-calendar discovery, resumable all-event backfill, and sync-token incremental refresh.
- [x] Remove direct Google reads from the web app.
- [x] Complete the one-time Google reconnect for calendar-list permission.
- [x] Add initial conservative Gmail classifier before storage: relevant, uncertain review, or discarded noise.
- [x] Store full normalized bodies only for relevant email.
- [x] Generate automatic or review-first reply tasks based on confidence.
- [x] Add review queue UI for uncertain Gmail classification.
- [x] Add explicit legacy Gmail cleanup and full Gmail triage reset options.
- [ ] Calibrate Gmail classifier against real review outcomes before resuming unattended sync.
- [x] Link recurring Calendar instances to shared recurring-event records.
- [x] Surface imported source items in Now and Sources.

### Web Dashboard

- [x] Build static shell for Now, Goals, Projects, Inbox, Memory, and Sources.
- [x] Add Convex provider/client wiring.
- [x] Build live Now briefing.
- [x] Build Goals CRUD.
- [x] Build Projects CRUD.
- [x] Build Tasks CRUD.
- [x] Build Inbox review queue.
- [x] Build Sources view.
- [x] Build Memory search.

### MCP

- [x] Add bearer-token auth helper.
- [x] Add standalone `apps/mcp` `/api/mcp` route.
- [x] Implement `get_now_context`.
- [x] Implement `capture_note`.
- [x] Implement `sync_google_sources`.
- [x] Register local Skippy MCP endpoint with Codex.
- [x] Add manual `pnpm sync:google` command.
- [x] Add hourly local Google-source sync automation.
- [x] Pause unattended Google-source sync until pre-storage Gmail classification is implemented.
- [x] Implement `list_active_goals`.
- [x] Implement `list_active_projects`.
- [x] Implement `search_context`.
- [x] Implement `get_project_context`.
- [x] Implement `import_source_item`.
- [x] Implement `propose_task`.
- [x] Implement `propose_project_update`.
- [x] Implement `record_decision`.
- [x] Implement `review_suggestion`.
- [x] Implement saved weekly goal review MCP tools.
- [x] Test with MCP Inspector.
- [x] Add reusable harness connector ingestion runbook and prompt command.

### Later

- [x] Add opt-in local iMessage/text read-only preview scaffold.
- [x] Writing sample Markdown import.
- [x] Voice profile generation.
- [x] Gmail draft creation.
- [x] Saved weekly goals interview workflow through MCP-connected assistants.
- [ ] GitHub/Jira/Slack awareness.

## Acceptance Criteria For MVP

- `pnpm install` succeeds from the repo root.
- `pnpm dev` starts the web app.
- `pnpm dev:mcp` starts the standalone MCP server.
- `pnpm convex:dev` starts Convex development.
- The dashboard renders without Tailwind.
- User can connect Google account locally.
- Gmail source items can be imported read-only.
- Calendar source items can be imported read-only.
- Harness connectors can persist relevant or uncertain source triage results through MCP without saving clear noise.
- User can create and manage goals.
- User can create and manage projects.
- User can create and manage tasks.
- Goals can be linked from projects and tasks.
- Current briefing includes active goals, active projects, high-priority tasks, Gmail/Calendar source signals, and pending suggestions.
- Important emails can produce review-first reply-task suggestions.
- Pending suggestions can be accepted, edited, or rejected.
- Standalone `/api/mcp` exposes `get_now_context` and `capture_note`.
- `get_now_context` includes active goals and priority signals.
- iMessage/text source import is explicitly deferred.
