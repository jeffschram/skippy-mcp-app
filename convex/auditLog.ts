import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const recent = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) =>
    await ctx.db.query("auditLog").withIndex("by_createdAt").order("desc").take(args.limit ?? 30),
});

export const record = mutation({
  args: {
    actor: v.string(),
    action: v.string(),
    targetTable: v.optional(v.string()),
    targetId: v.optional(v.string()),
    metadata: v.optional(v.any()),
    reversible: v.optional(v.boolean()),
  },
  handler: async (ctx, args) =>
    await ctx.db.insert("auditLog", { ...args, createdAt: Date.now() }),
});
