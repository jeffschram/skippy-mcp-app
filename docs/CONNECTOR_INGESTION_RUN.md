# Connector Ingestion Run

This runbook is the portable ingestion pattern for Codex, Claude Code, or any other assistant harness that can both read external sources and call Skippy MCP tools.

Skippy's durable boundary is Convex through MCP. Harness connectors may read Gmail, Google Calendar, iMessage, Slack, GitHub, Jira, browser pages, or local files, but the harness should save only structured outcomes through Skippy MCP.

## Contract

The harness reads broadly, reasons carefully, and then calls Skippy MCP:

- `get_now_context` to understand current goals, projects, tasks, suggestions, and retained sources.
- `save_source_triage_result` for every source item that is relevant, uncertain, or explicitly discarded during a sampled run.
- `propose_task` only when a task is useful but not tied to a specific source item.
- `capture_note` or `record_decision` only for durable context that should outlive the source.

Clear noise must not create Convex records. Use `save_source_triage_result` with `relevance: "discarded"` only when an audit-style acknowledgement is useful for a test run; routine bulk runs may simply skip clear noise.

## Relevance Policy

Classify a source item as `relevant` when it:

- requires a reply or decision from the user,
- affects a goal, project, task, important relationship, or meaningful decision,
- contains a commitment, deadline, risk, invoice, payment issue, opportunity, or account/security issue,
- changes calendar workload, preparation, logistics, or follow-up,
- is likely to be needed later as business, creative, money, relationship, legal, medical, or home context.

Classify a source item as `uncertain` when it might matter but confidence is not high enough to keep automatically. Uncertain records should include a short summary and metadata, but avoid storing a full private body unless the user promotes it later.

Classify a source item as clear noise when it is routine promotional, social, newsletter, digest, notification, receipt-like trivia, platform engagement bait, or otherwise does not affect goals, projects, tasks, calendar, important relationships, decisions, risks, or money.

Calendar events are usually retained because calendar volume is manageable. Still summarize descriptions carefully and avoid storing meeting credentials or sensitive URLs in summaries.

## Task Proposal Policy

Create a proposed task when:

- a reply appears required,
- an upcoming event needs preparation or follow-up,
- an invoice/payment/security/account item needs review,
- a commitment needs tracking,
- the item creates a next action that is not already represented in Skippy context.

Prefer `save_source_triage_result` with `proposedTaskTitle`, `proposedTaskBody`, and `proposedTaskConfidence` so the task proposal is linked to the source item.

Do not send email, modify calendar events, spend money, archive/delete messages, or mark messages read as part of ingestion.

## Batch Size

For interactive runs, start small:

- Gmail: 10 to 25 recent non-promotional messages, then widen by search if needed.
- Calendar: upcoming 7 to 14 days, plus recently changed or recently completed events if the connector supports it.
- iMessage/texts: recent conversations only, opt-in, and summarize minimally.

Bulk ingestion should be paged and should report progress after each page. The harness should not flood Convex with low-value records.

## Reusable Prompt

Use this prompt in Codex, Claude Code, or another MCP-connected assistant:

```txt
Run a Skippy connector ingestion pass.

Use your available source connectors to read recent source context, then save only useful structured outcomes through the Skippy MCP. Skippy/Convex is the durable system of record; the source connector is only a read capability.

Before reading sources:
1. Call Skippy MCP `get_now_context` with a limit around 10.
2. Use that context to identify active goals, projects, priority tasks, important relationships, pending suggestions, and existing retained source items.

Source windows for this pass:
- Gmail: inspect 10-25 recent non-promotional messages first. Include inbox/update categories and any messages likely to involve money, deadlines, direct replies, business, calendar logistics, or important people. Do not mark messages read or modify labels.
- Google Calendar: inspect the next 7-14 days of events, plus very recent past events if follow-up is likely. Do not create/update/delete/respond to events.
- iMessage/texts, Slack, GitHub, Jira, browser, or files: use only if available and relevant to the current pass. Do not import sensitive bulk history unnecessarily.

For each item inspected:
- Save `relevance: "relevant"` when the item requires a reply/decision, affects a goal/project/task/calendar event/important relationship, contains a commitment/deadline/risk/opportunity/invoice/payment/account issue, or is likely to be needed later.
- Save `relevance: "uncertain"` when it might matter but confidence is not high enough. Store a compact summary and useful metadata; avoid storing full body text for uncertain items.
- Treat clear noise as discarded. For ordinary bulk runs, skip clear noise without saving it. For calibration/test runs, you may call `save_source_triage_result` with `relevance: "discarded"` for a few examples to prove the filter.

When saving through `save_source_triage_result`, include:
- `provider`: one of `gmail`, `google_calendar`, `imessage`, `sms`, `slack`, `github`, `jira`, `web`, `file`, `manual`.
- `providerId`: stable source ID from the connector.
- `title`: concise user-facing title.
- `summary`: short explanation of why it matters.
- `body`: only for relevant items where retaining full text is useful.
- `sourceUrl`: if the connector provides a stable link.
- `occurredAt`: source timestamp in milliseconds since epoch when known.
- `relevanceConfidence`: 0 to 1.
- `relevanceReasons`: short signal labels such as `requires reply`, `money signal`, `calendar logistics`, `deadline`, `important relationship`, `security`, `business opportunity`.
- `metadata`: compact non-secret facts such as sender, recipients, labels, calendar ID, start/end, thread ID, connector name.

If the item creates a concrete next action, include `proposedTaskTitle`, `proposedTaskBody`, and `proposedTaskConfidence` in the same `save_source_triage_result` call. Use this especially for required replies, event prep, follow-ups, payment/account review, or commitments.

Safety rules:
- Do not send email.
- Do not create Gmail drafts unless explicitly asked separately.
- Do not modify Gmail labels/read state/archive/delete.
- Do not create/update/delete/respond to calendar events.
- Do not store clear noise in Convex.
- Do not store meeting credentials or sensitive tokens in summaries.
- Do not create thousands of records; page deliberately and report what changed.

At the end, report:
- number of items inspected by source,
- number saved as relevant,
- number saved as uncertain,
- number discarded/skipped as noise,
- proposed tasks created,
- anything that needs user review,
- whether the next run should widen, narrow, or change the rubric.
```

## Expected Result

After a successful run:

- Relevant retained records appear in the web app Sources view.
- Uncertain records appear in the review queue.
- Proposed tasks appear as pending suggestions or linked review tasks.
- Clear noise does not appear in Convex.
