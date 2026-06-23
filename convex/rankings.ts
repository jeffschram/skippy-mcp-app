import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const importanceScore = { low: 0, medium: 15, high: 30, critical: 60 };
const urgencyScore = { low: 0, medium: 10, high: 25 };

function scoreTask(task: {
  importance: keyof typeof importanceScore;
  urgency: keyof typeof urgencyScore;
  dueAt?: number;
  pinned?: boolean;
  snoozedUntil?: number;
  status: string;
}) {
  const now = Date.now();
  const reasons: string[] = [];
  let score = importanceScore[task.importance] + urgencyScore[task.urgency];
  if (task.pinned) { score += 100; reasons.push("Pinned by you"); }
  if (task.dueAt && task.dueAt <= now + 86_400_000) { score += 35; reasons.push("Due within 24 hours"); }
  else if (task.dueAt && task.dueAt <= now + 604_800_000) { score += 20; reasons.push("Due within 7 days"); }
  if (task.status === "waiting") { score += 10; reasons.push("Waiting state needs attention"); }
  if (task.snoozedUntil && task.snoozedUntil > now) { score -= 1000; reasons.push("Snoozed"); }
  if (!reasons.length) reasons.push(`${task.importance} importance`, `${task.urgency} urgency`);
  return { score, reasons };
}

export const focusNow = query({
  args: {},
  handler: async (ctx) => {
    const openTasks = (await ctx.db.query("tasks").collect())
      .filter((task) => !["done", "canceled"].includes(task.status))
      .map((task) => ({ ...task, ...scoreTask(task) }))
      .filter((task) => task.score > -500)
      .sort((a, b) => b.score - a.score);
    return {
      focus: openTasks.slice(0, 5),
      overflow: openTasks.slice(5),
      overloaded: openTasks.length > 5,
    };
  },
});

export const ensureInitialRubric = mutation({
  args: {},
  handler: async (ctx) => {
    const active = await ctx.db.query("rubricVersions")
      .withIndex("by_status", (q) => q.eq("status", "active")).first();
    if (active) return active._id;
    return await ctx.db.insert("rubricVersions", {
      version: 1, status: "active", createdBy: "system", createdAt: Date.now(),
      weights: { user_pin: 100, due_24h: 35, due_7d: 20, high_importance: 30, high_urgency: 25 },
      policies: { focusLimit: 5, manualPinsExpire: false },
      changeSummary: "Initial transparent task-priority rubric.",
    });
  },
});

export const recalculate = mutation({
  args: {},
  handler: async (ctx) => {
    let rubric = await ctx.db.query("rubricVersions")
      .withIndex("by_status", (q) => q.eq("status", "active")).first();
    if (!rubric) {
      const rubricId = await ctx.db.insert("rubricVersions", {
        version: 1, status: "active", createdBy: "system", createdAt: Date.now(),
        weights: { user_pin: 100, due_24h: 35, due_7d: 20, high_importance: 30, high_urgency: 25 },
        policies: { focusLimit: 5, manualPinsExpire: false },
        changeSummary: "Initial transparent task-priority rubric.",
      });
      rubric = await ctx.db.get(rubricId);
    }
    if (!rubric) throw new Error("Unable to create active rubric.");
    const previous = await ctx.db.query("priorityRankings")
      .withIndex("by_current_bucket", (q) => q.eq("isCurrent", true)).collect();
    for (const item of previous) await ctx.db.patch(item._id, { isCurrent: false });
    const tasks = (await ctx.db.query("tasks").collect()).filter((task) => !["done", "canceled"].includes(task.status));
    const ranked = tasks.map((task) => ({ task, ...scoreTask(task) })).sort((a, b) => b.score - a.score);
    for (const [index, item] of ranked.entries()) {
      await ctx.db.insert("priorityRankings", {
        targetTable: "tasks", targetId: item.task._id, rubricVersionId: rubric._id,
        totalScore: item.score, bucket: index < 5 ? "focus_now" : "needs_attention",
        signalIds: [], explanation: item.reasons.join(" · "), rank: index + 1,
        isCurrent: true, createdAt: Date.now(),
      });
    }
    return { recalculated: ranked.length, overloaded: ranked.length > 5 };
  },
});

export const tuneWeight = mutation({
  args: { key: v.string(), value: v.number(), reason: v.string() },
  handler: async (ctx, args) => {
    const active = await ctx.db.query("rubricVersions")
      .withIndex("by_status", (q) => q.eq("status", "active")).first();
    if (!active) throw new Error("Initialize the rubric first.");
    const weights = active.weights as Record<string, number>;
    const previousValue = weights[args.key] ?? 0;
    if (Math.abs(args.value - previousValue) > 10) {
      throw new Error("Automatic rubric tuning is limited to a 10-point change per version.");
    }
    await ctx.db.patch(active._id, { status: "superseded" });
    return await ctx.db.insert("rubricVersions", {
      version: active.version + 1, status: "active", createdBy: "skippy",
      weights: { ...weights, [args.key]: args.value }, policies: active.policies,
      changeSummary: args.reason, createdAt: Date.now(),
    });
  },
});
