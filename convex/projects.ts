import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const importance = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
  v.literal("critical"),
);
const status = v.union(v.literal("active"), v.literal("blocked"), v.literal("paused"), v.literal("done"), v.literal("archived"));
const health = v.union(v.literal("good"), v.literal("watch"), v.literal("blocked"), v.literal("unknown"));

export const listActive = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("projects")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();
  },
});

export const list = query({ args: {}, handler: async (ctx) => await ctx.db.query("projects").collect() });

export const getContext = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    const project = await ctx.db.get(args.projectId);
    const tasks = await ctx.db.query("tasks").withIndex("by_project", (q) => q.eq("projectId", args.projectId)).collect();
    const notes = await ctx.db.query("notes").withIndex("by_project", (q) => q.eq("projectId", args.projectId)).collect();
    return { project, tasks, notes };
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    summary: v.optional(v.string()),
    importance: v.optional(importance),
    goalIds: v.optional(v.array(v.id("goals"))),
    nextAction: v.optional(v.string()),
    deadlineAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    return await ctx.db.insert("projects", {
      title: args.title,
      summary: args.summary,
      status: "active",
      importance: args.importance ?? "medium",
      health: "unknown",
      goalIds: args.goalIds ?? [],
      nextAction: args.nextAction,
      deadlineAt: args.deadlineAt,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    projectId: v.id("projects"), title: v.optional(v.string()), summary: v.optional(v.string()),
    status: v.optional(status), health: v.optional(health), importance: v.optional(importance),
    goalIds: v.optional(v.array(v.id("goals"))), nextAction: v.optional(v.string()),
    deadlineAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { projectId, ...patch } = args;
    await ctx.db.patch(projectId, { ...patch, updatedAt: Date.now(), ...(patch.status === "archived" ? { archivedAt: Date.now() } : {}) });
    return projectId;
  },
});
