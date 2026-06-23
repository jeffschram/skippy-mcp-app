import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const importance = v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("critical"));

export const list = query({ args: {}, handler: async (ctx) => await ctx.db.query("contacts").collect() });

export const upsertEmail = mutation({
  args: { email: v.string(), displayName: v.string(), occurredAt: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const normalizedValue = args.email.trim().toLowerCase();
    const method = await ctx.db.query("contactMethods")
      .withIndex("by_normalized_value", (q) => q.eq("kind", "email").eq("normalizedValue", normalizedValue)).first();
    const now = Date.now();
    if (method) {
      await ctx.db.patch(method.contactId, { lastInteractionAt: args.occurredAt ?? now, updatedAt: now });
      return method.contactId;
    }
    const contactId = await ctx.db.insert("contacts", {
      displayName: args.displayName || args.email, inferredImportance: "medium",
      inferredImportanceScore: 0, inferredImportanceReasons: ["Created from retained correspondence."],
      goalIds: [], projectIds: [], lastInteractionAt: args.occurredAt ?? now, createdAt: now, updatedAt: now,
    });
    await ctx.db.insert("contactMethods", {
      contactId, kind: "email", value: args.email, normalizedValue, primary: true, createdAt: now, updatedAt: now,
    });
    return contactId;
  },
});

export const setImportance = mutation({
  args: { contactId: v.id("contacts"), manualImportance: importance },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.contactId, { manualImportance: args.manualImportance, updatedAt: Date.now() });
    return args.contactId;
  },
});
