export type Importance = "low" | "medium" | "high" | "critical";

export type GoalStatus = "active" | "paused" | "achieved" | "archived";
export type GoalHorizon = "week" | "month" | "quarter" | "year" | "ongoing";

export type ProjectStatus =
  | "active"
  | "blocked"
  | "paused"
  | "done"
  | "archived";
export type ProjectHealth = "good" | "watch" | "blocked" | "unknown";

export type TaskStatus = "todo" | "doing" | "waiting" | "done" | "canceled";
export type Urgency = "low" | "medium" | "high";

export type SourceProvider =
  | "gmail"
  | "google_calendar"
  | "imessage"
  | "sms"
  | "slack"
  | "github"
  | "jira"
  | "web"
  | "file"
  | "manual";

export type SuggestionKind =
  | "reply_task"
  | "task"
  | "project_update"
  | "goal_update"
  | "note"
  | "decision"
  | "link";
export type SuggestionStatus = "pending" | "accepted" | "rejected" | "edited";

export type PrioritySignalKind =
  | "user_pin"
  | "goal_alignment"
  | "due_date"
  | "calendar_proximity"
  | "waiting_on_user"
  | "blocked"
  | "recent_source_activity"
  | "staleness"
  | "confidence"
  | "manual"
  | "contact_importance"
  | "commitment"
  | "consequence"
  | "neglected_area"
  | "learned_rule";

export type Briefing = {
  activeGoals: unknown[];
  activeProjects: unknown[];
  priorityTasks: unknown[];
  pendingSuggestions: unknown[];
  recentSourceItems: unknown[];
  prioritySignals: unknown[];
};
