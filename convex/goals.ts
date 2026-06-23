import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const importance = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
  v.literal("critical"),
);

const horizon = v.union(
  v.literal("week"),
  v.literal("month"),
  v.literal("quarter"),
  v.literal("year"),
  v.literal("ongoing"),
);
const status = v.union(v.literal("active"), v.literal("paused"), v.literal("achieved"), v.literal("archived"));

export const listActive = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("goals")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();
  },
});

export const list = query({ args: {}, handler: async (ctx) => await ctx.db.query("goals").collect() });

export const create = mutation({
  args: {
    title: v.string(),
    summary: v.optional(v.string()),
    horizon: v.optional(horizon),
    importance: v.optional(importance),
    successCriteria: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    return await ctx.db.insert("goals", {
      title: args.title,
      summary: args.summary,
      status: "active",
      horizon: args.horizon ?? "ongoing",
      importance: args.importance ?? "medium",
      successCriteria: args.successCriteria,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    goalId: v.id("goals"), title: v.optional(v.string()), summary: v.optional(v.string()),
    status: v.optional(status), horizon: v.optional(horizon), importance: v.optional(importance),
    successCriteria: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { goalId, ...patch } = args;
    await ctx.db.patch(goalId, { ...patch, updatedAt: Date.now(), ...(patch.status === "archived" ? { archivedAt: Date.now() } : {}) });
    return goalId;
  },
});
