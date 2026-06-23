import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const importance = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
  v.literal("critical"),
);

const sourceProvider = v.union(
  v.literal("gmail"),
  v.literal("google_calendar"),
  v.literal("imessage"),
  v.literal("sms"),
  v.literal("slack"),
  v.literal("github"),
  v.literal("jira"),
  v.literal("web"),
  v.literal("file"),
  v.literal("manual"),
);

export default defineSchema({
  goals: defineTable({
    title: v.string(),
    summary: v.optional(v.string()),
    status: v.union(
      v.literal("active"),
      v.literal("paused"),
      v.literal("achieved"),
      v.literal("archived"),
    ),
    horizon: v.union(
      v.literal("week"),
      v.literal("month"),
      v.literal("quarter"),
      v.literal("year"),
      v.literal("ongoing"),
    ),
    importance,
    successCriteria: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    archivedAt: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["status"],
    }),

  projects: defineTable({
    title: v.string(),
    summary: v.optional(v.string()),
    status: v.union(
      v.literal("active"),
      v.literal("blocked"),
      v.literal("paused"),
      v.literal("done"),
      v.literal("archived"),
    ),
    importance,
    health: v.union(
      v.literal("good"),
      v.literal("watch"),
      v.literal("blocked"),
      v.literal("unknown"),
    ),
    goalIds: v.array(v.id("goals")),
    nextAction: v.optional(v.string()),
    deadlineAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
    archivedAt: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["status"],
    }),

  tasks: defineTable({
    title: v.string(),
    status: v.union(
      v.literal("todo"),
      v.literal("doing"),
      v.literal("waiting"),
      v.literal("done"),
      v.literal("canceled"),
    ),
    importance,
    urgency: v.union(v.literal("low"), v.literal("medium"), v.literal("high")),
    projectId: v.optional(v.id("projects")),
    goalIds: v.array(v.id("goals")),
    sourceItemId: v.optional(v.id("sourceItems")),
    dueAt: v.optional(v.number()),
    context: v.optional(v.string()),
    nextAction: v.optional(v.string()),
    pinned: v.optional(v.boolean()),
    snoozedUntil: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .index("by_project", ["projectId"])
    .index("by_source_item", ["sourceItemId"]),

  sourceItems: defineTable({
    provider: sourceProvider,
    providerId: v.string(),
    sourceUrl: v.optional(v.string()),
    title: v.string(),
    body: v.optional(v.string()),
    summary: v.optional(v.string()),
    occurredAt: v.optional(v.number()),
    relevance: v.optional(
      v.union(v.literal("relevant"), v.literal("uncertain")),
    ),
    relevanceConfidence: v.optional(v.number()),
    relevanceReasons: v.optional(v.array(v.string())),
    contactIds: v.optional(v.array(v.id("contacts"))),
    recurringEventId: v.optional(v.id("recurringEvents")),
    metadata: v.optional(v.any()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_provider", ["provider"])
    .index("by_provider_id", ["provider", "providerId"])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["provider"],
    }),

  googleConnections: defineTable({
    provider: v.literal("google"),
    email: v.optional(v.string()),
    scopes: v.array(v.string()),
    accessToken: v.optional(v.string()),
    accessTokenExpiresAt: v.optional(v.number()),
    refreshToken: v.optional(v.string()),
    connectedAt: v.number(),
    updatedAt: v.number(),
  }).index("by_provider", ["provider"]),

  googleSyncState: defineTable({
    provider: v.literal("google"),
    gmailBackfillComplete: v.boolean(),
    gmailPageToken: v.optional(v.string()),
    gmailHistoryId: v.optional(v.string()),
    calendarDiscoveryComplete: v.boolean(),
    calendarListPageToken: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_provider", ["provider"]),

  googleCalendars: defineTable({
    calendarId: v.string(),
    title: v.string(),
    accessRole: v.optional(v.string()),
    primary: v.optional(v.boolean()),
    selected: v.optional(v.boolean()),
    eventsBackfillComplete: v.boolean(),
    eventsPageToken: v.optional(v.string()),
    syncToken: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_calendar_id", ["calendarId"]),

  suggestions: defineTable({
    kind: v.union(
      v.literal("reply_task"),
      v.literal("task"),
      v.literal("project_update"),
      v.literal("goal_update"),
      v.literal("note"),
      v.literal("decision"),
      v.literal("link"),
      v.literal("source_review"),
    ),
    status: v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("rejected"),
      v.literal("edited"),
    ),
    title: v.string(),
    body: v.optional(v.string()),
    payload: v.any(),
    confidence: v.optional(v.number()),
    sourceTool: v.optional(v.string()),
    sourceItemId: v.optional(v.id("sourceItems")),
    createdAt: v.number(),
    reviewedAt: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .index("by_source_item", ["sourceItemId"]),

  notes: defineTable({
    body: v.string(),
    summary: v.optional(v.string()),
    kind: v.union(
      v.literal("note"),
      v.literal("decision"),
      v.literal("meeting"),
      v.literal("idea"),
      v.literal("source"),
    ),
    projectId: v.optional(v.id("projects")),
    goalIds: v.array(v.id("goals")),
    tags: v.array(v.string()),
    provenance: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_project", ["projectId"])
    .searchIndex("search_body", { searchField: "body" }),

  prioritySignals: defineTable({
    targetTable: v.string(),
    targetId: v.string(),
    kind: v.union(
      v.literal("user_pin"),
      v.literal("goal_alignment"),
      v.literal("due_date"),
      v.literal("calendar_proximity"),
      v.literal("waiting_on_user"),
      v.literal("blocked"),
      v.literal("recent_source_activity"),
      v.literal("staleness"),
      v.literal("confidence"),
      v.literal("manual"),
      v.literal("contact_importance"),
      v.literal("commitment"),
      v.literal("consequence"),
      v.literal("neglected_area"),
      v.literal("learned_rule"),
    ),
    label: v.string(),
    weight: v.number(),
    score: v.number(),
    reason: v.optional(v.string()),
    source: v.optional(v.string()),
    confidence: v.optional(v.number()),
    rubricVersionId: v.optional(v.id("rubricVersions")),
    expiresAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index("by_target", ["targetTable", "targetId"])
    .index("by_kind", ["kind"]),

  rubricVersions: defineTable({
    version: v.number(),
    status: v.union(v.literal("active"), v.literal("superseded")),
    weights: v.any(),
    policies: v.any(),
    changeSummary: v.optional(v.string()),
    createdBy: v.union(v.literal("system"), v.literal("user"), v.literal("skippy")),
    createdAt: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_version", ["version"]),

  learnedRules: defineTable({
    name: v.string(),
    status: v.union(v.literal("active"), v.literal("disabled"), v.literal("reverted")),
    origin: v.union(v.literal("explicit"), v.literal("inferred"), v.literal("default")),
    kind: v.union(
      v.literal("sender_filter"),
      v.literal("sender_priority"),
      v.literal("content_pattern"),
      v.literal("project"),
      v.literal("contact"),
      v.literal("calendar"),
      v.literal("general"),
    ),
    condition: v.any(),
    action: v.any(),
    reason: v.optional(v.string()),
    confidence: v.optional(v.number()),
    rubricVersionId: v.optional(v.id("rubricVersions")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_kind", ["kind"]),

  writingSamples: defineTable({
    mode: v.union(v.literal("professional"), v.literal("personal")),
    path: v.string(),
    body: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_mode", ["mode"]),

  voiceProfiles: defineTable({
    mode: v.union(v.literal("professional"), v.literal("personal")),
    sampleCount: v.number(),
    greetingStyle: v.optional(v.string()),
    typicalLength: v.optional(v.string()),
    tone: v.optional(v.string()),
    signOffStyle: v.optional(v.string()),
    notes: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_mode", ["mode"]),

  priorityRankings: defineTable({
    targetTable: v.string(),
    targetId: v.string(),
    rubricVersionId: v.id("rubricVersions"),
    totalScore: v.number(),
    bucket: v.union(
      v.literal("focus_now"),
      v.literal("needs_attention"),
      v.literal("worth_knowing"),
      v.literal("low_priority"),
      v.literal("noise"),
    ),
    signalIds: v.array(v.id("prioritySignals")),
    explanation: v.string(),
    rank: v.optional(v.number()),
    isCurrent: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_current_bucket", ["isCurrent", "bucket"])
    .index("by_target_current", ["targetTable", "targetId", "isCurrent"]),

  feedbackEvents: defineTable({
    targetTable: v.string(),
    targetId: v.string(),
    kind: v.union(
      v.literal("completed"),
      v.literal("postponed"),
      v.literal("snoozed"),
      v.literal("dismissed"),
      v.literal("promoted"),
      v.literal("demoted"),
      v.literal("pinned"),
      v.literal("unpinned"),
      v.literal("accepted"),
      v.literal("edited"),
      v.literal("rejected"),
      v.literal("reordered"),
      v.literal("ignored"),
      v.literal("kept"),
    ),
    explicit: v.boolean(),
    metadata: v.optional(v.any()),
    createdAt: v.number(),
  })
    .index("by_target", ["targetTable", "targetId"])
    .index("by_kind", ["kind"]),

  contacts: defineTable({
    displayName: v.string(),
    relationship: v.optional(
      v.union(
        v.literal("business"),
        v.literal("personal"),
        v.literal("family"),
        v.literal("collaborator"),
        v.literal("vendor"),
        v.literal("other"),
      ),
    ),
    manualImportance: v.optional(importance),
    inferredImportance: importance,
    inferredImportanceScore: v.number(),
    inferredImportanceReasons: v.array(v.string()),
    notes: v.optional(v.string()),
    goalIds: v.array(v.id("goals")),
    projectIds: v.array(v.id("projects")),
    lastInteractionAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).searchIndex("search_name", { searchField: "displayName" }),

  contactMethods: defineTable({
    contactId: v.id("contacts"),
    kind: v.union(v.literal("email"), v.literal("phone")),
    value: v.string(),
    normalizedValue: v.string(),
    primary: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_contact", ["contactId"])
    .index("by_normalized_value", ["kind", "normalizedValue"]),

  recurringEvents: defineTable({
    provider: v.literal("google_calendar"),
    providerId: v.string(),
    calendarId: v.string(),
    title: v.string(),
    recurrenceRules: v.array(v.string()),
    summary: v.optional(v.string()),
    contactIds: v.array(v.id("contacts")),
    goalIds: v.array(v.id("goals")),
    projectIds: v.array(v.id("projects")),
    manualImportance: v.optional(importance),
    inferredImportance: importance,
    inferredImportanceReasons: v.array(v.string()),
    lastOccurrenceAt: v.optional(v.number()),
    nextOccurrenceAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_provider_id", ["provider", "providerId"])
    .index("by_next_occurrence", ["nextOccurrenceAt"]),

  weeklyGoalReviews: defineTable({
    status: v.union(v.literal("in_progress"), v.literal("completed")),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
    summary: v.optional(v.string()),
    rubricVersionId: v.optional(v.id("rubricVersions")),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_status", ["status"]),

  weeklyGoalReviewEntries: defineTable({
    reviewId: v.id("weeklyGoalReviews"),
    goalId: v.id("goals"),
    status: v.union(v.literal("pending"), v.literal("reviewed")),
    observation: v.optional(v.string()),
    reflection: v.optional(v.string()),
    blockers: v.optional(v.string()),
    nextAction: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_review", ["reviewId"])
    .index("by_goal", ["goalId"]),

  auditLog: defineTable({
    actor: v.string(),
    action: v.string(),
    targetTable: v.optional(v.string()),
    targetId: v.optional(v.string()),
    metadata: v.optional(v.any()),
    reversible: v.optional(v.boolean()),
    reversesAuditLogId: v.optional(v.id("auditLog")),
    createdAt: v.number(),
  }).index("by_createdAt", ["createdAt"]),
});
