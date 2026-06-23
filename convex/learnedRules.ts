import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const kind = v.union(v.literal("sender_filter"), v.literal("sender_priority"), v.literal("content_pattern"), v.literal("project"), v.literal("contact"), v.literal("calendar"), v.literal("general"));

export const listActive = query({
  args: {}, handler: async (ctx) => await ctx.db.query("learnedRules").withIndex("by_status", (q) => q.eq("status", "active")).collect(),
});

export const create = mutation({
  args: { name: v.string(), kind, condition: v.any(), action: v.any(), reason: v.optional(v.string()), confidence: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("learnedRules", { ...args, status: "active", origin: "inferred", createdAt: now, updatedAt: now });
  },
});

export const disable = mutation({
  args: { ruleId: v.id("learnedRules") },
  handler: async (ctx, args) => { await ctx.db.patch(args.ruleId, { status: "disabled", updatedAt: Date.now() }); return args.ruleId; },
});

export const ensureSenderFilter = mutation({
  args: { sender: v.string(), reason: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const sender = args.sender.trim().toLowerCase();
    const existing = (await ctx.db.query("learnedRules").withIndex("by_kind", (q) => q.eq("kind", "sender_filter")).collect())
      .find((rule) => rule.status === "active" && rule.condition?.sender === sender);
    if (existing) return existing._id;
    const now = Date.now();
    return await ctx.db.insert("learnedRules", {
      name: `Ignore routine mail from ${sender}`, status: "active", origin: "inferred",
      kind: "sender_filter", condition: { sender }, action: { discardRoutineMail: true },
      reason: args.reason ?? "Learned from an ignored review-queue item.",
      confidence: 0.9, createdAt: now, updatedAt: now,
    });
  },
});
