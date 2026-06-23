import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const start = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const reviewId = await ctx.db.insert("weeklyGoalReviews", { status: "in_progress", startedAt: now, createdAt: now, updatedAt: now });
    const goals = await ctx.db.query("goals").withIndex("by_status", (q) => q.eq("status", "active")).collect();
    for (const goal of goals) await ctx.db.insert("weeklyGoalReviewEntries", { reviewId, goalId: goal._id, status: "pending", createdAt: now, updatedAt: now });
    return reviewId;
  },
});

export const packet = query({
  args: { reviewId: v.id("weeklyGoalReviews") },
  handler: async (ctx, args) => {
    const review = await ctx.db.get(args.reviewId);
    const entries = await ctx.db.query("weeklyGoalReviewEntries").withIndex("by_review", (q) => q.eq("reviewId", args.reviewId)).collect();
    return { review, entries: await Promise.all(entries.map(async (entry) => ({ ...entry, goal: await ctx.db.get(entry.goalId) }))) };
  },
});

export const recordGoal = mutation({
  args: { entryId: v.id("weeklyGoalReviewEntries"), reflection: v.optional(v.string()), blockers: v.optional(v.string()), nextAction: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { entryId, ...patch } = args;
    await ctx.db.patch(entryId, { ...patch, status: "reviewed", updatedAt: Date.now() });
    return entryId;
  },
});

export const complete = mutation({
  args: { reviewId: v.id("weeklyGoalReviews"), summary: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.reviewId, { status: "completed", summary: args.summary, completedAt: Date.now(), updatedAt: Date.now() });
    return args.reviewId;
  },
});
