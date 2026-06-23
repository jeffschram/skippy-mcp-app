import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const kind = v.union(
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
);

export const forTarget = query({
  args: {
    targetTable: v.string(),
    targetId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("prioritySignals")
      .withIndex("by_target", (q) =>
        q.eq("targetTable", args.targetTable).eq("targetId", args.targetId),
      )
      .collect();
  },
});

export const create = mutation({
  args: {
    targetTable: v.string(),
    targetId: v.string(),
    kind,
    label: v.string(),
    weight: v.number(),
    score: v.number(),
    reason: v.optional(v.string()),
    source: v.optional(v.string()),
    confidence: v.optional(v.number()),
    rubricVersionId: v.optional(v.id("rubricVersions")),
    expiresAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("prioritySignals", {
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});
