import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const kind = v.union(
  v.literal("completed"), v.literal("postponed"), v.literal("snoozed"),
  v.literal("dismissed"), v.literal("promoted"), v.literal("demoted"),
  v.literal("pinned"), v.literal("unpinned"), v.literal("accepted"),
  v.literal("edited"), v.literal("rejected"), v.literal("reordered"),
  v.literal("ignored"), v.literal("kept"),
);

export const forTarget = query({
  args: { targetTable: v.string(), targetId: v.string() },
  handler: async (ctx, args) =>
    await ctx.db.query("feedbackEvents").withIndex("by_target", (q) =>
      q.eq("targetTable", args.targetTable).eq("targetId", args.targetId)).collect(),
});

export const record = mutation({
  args: {
    targetTable: v.string(),
    targetId: v.string(),
    kind,
    explicit: v.optional(v.boolean()),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) =>
    await ctx.db.insert("feedbackEvents", {
      ...args, explicit: args.explicit ?? true, createdAt: Date.now(),
    }),
});
