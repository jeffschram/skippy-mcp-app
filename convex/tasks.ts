import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const importance = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
  v.literal("critical"),
);

const urgency = v.union(v.literal("low"), v.literal("medium"), v.literal("high"));
const status = v.union(v.literal("todo"), v.literal("doing"), v.literal("waiting"), v.literal("done"), v.literal("canceled"));

export const listOpen = query({
  args: {},
  handler: async (ctx) => {
    const tasks = await ctx.db.query("tasks").collect();
    return tasks.filter((task) => !["done", "canceled"].includes(task.status));
  },
});

export const list = query({ args: {}, handler: async (ctx) => await ctx.db.query("tasks").collect() });

export const create = mutation({
  args: {
    title: v.string(),
    projectId: v.optional(v.id("projects")),
    goalIds: v.optional(v.array(v.id("goals"))),
    sourceItemId: v.optional(v.id("sourceItems")),
    dueAt: v.optional(v.number()),
    importance: v.optional(importance),
    urgency: v.optional(urgency),
    context: v.optional(v.string()),
    nextAction: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    return await ctx.db.insert("tasks", {
      title: args.title,
      status: "todo",
      importance: args.importance ?? "medium",
      urgency: args.urgency ?? "medium",
      projectId: args.projectId,
      goalIds: args.goalIds ?? [],
      sourceItemId: args.sourceItemId,
      dueAt: args.dueAt,
      context: args.context,
      nextAction: args.nextAction,
      pinned: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    taskId: v.id("tasks"), title: v.optional(v.string()), status: v.optional(status),
    importance: v.optional(importance), urgency: v.optional(urgency),
    projectId: v.optional(v.id("projects")), goalIds: v.optional(v.array(v.id("goals"))),
    dueAt: v.optional(v.number()), context: v.optional(v.string()),
    nextAction: v.optional(v.string()), pinned: v.optional(v.boolean()),
    snoozedUntil: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { taskId, ...patch } = args;
    const now = Date.now();
    await ctx.db.patch(taskId, { ...patch, updatedAt: now, ...(patch.status === "done" ? { completedAt: now } : {}) });
    if (patch.status === "canceled") {
      const task = await ctx.db.get(taskId);
      const sourceItem = task?.sourceItemId ? await ctx.db.get(task.sourceItemId) : null;
      const sender = sourceItem?.metadata?.from as string | undefined;
      const email = sender?.match(/<([^>]+)>/)?.[1] ?? sender?.match(/[\w.+-]+@[\w.-]+/)?.[0];
      if (email) {
        const normalized = email.toLowerCase();
        const existing = (await ctx.db.query("learnedRules").withIndex("by_kind", (q) => q.eq("kind", "sender_filter")).collect())
          .find((rule) => rule.status === "active" && rule.condition?.sender === normalized);
        if (!existing) await ctx.db.insert("learnedRules", {
          name: `Ignore routine mail from ${normalized}`, status: "active", origin: "inferred",
          kind: "sender_filter", condition: { sender: normalized }, action: { discardRoutineMail: true },
          reason: "Learned from a dismissed generated task.", confidence: 0.9,
          createdAt: now, updatedAt: now,
        });
      }
    }
    if (patch.status === "done" || patch.pinned !== undefined || patch.snoozedUntil) {
      await ctx.db.insert("feedbackEvents", {
        targetTable: "tasks", targetId: taskId,
        kind: patch.status === "done" ? "completed" : patch.pinned ? "pinned" : patch.pinned === false ? "unpinned" : "snoozed",
        explicit: true, createdAt: now,
      });
    }
    if (patch.status === "canceled") {
      await ctx.db.insert("feedbackEvents", {
        targetTable: "tasks", targetId: taskId, kind: "dismissed",
        explicit: true, createdAt: now,
      });
    }
    await ctx.db.insert("auditLog", {
      actor: "user", action: "task.update", targetTable: "tasks", targetId: taskId,
      metadata: patch, reversible: true, createdAt: now,
    });
    return taskId;
  },
});

export const createReplyIfMissing = mutation({
  args: {
    sourceItemId: v.id("sourceItems"),
    title: v.string(),
    context: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("tasks")
      .withIndex("by_source_item", (q) => q.eq("sourceItemId", args.sourceItemId))
      .first();

    if (existing) return existing._id;

    const now = Date.now();
    return await ctx.db.insert("tasks", {
      title: args.title,
      status: "todo",
      importance: "high",
      urgency: "medium",
      goalIds: [],
      sourceItemId: args.sourceItemId,
      context: args.context,
      nextAction: "Open the email and reply.",
      pinned: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});
