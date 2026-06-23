import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({ args: {}, handler: async (ctx) => await ctx.db.query("recurringEvents").collect() });

export const upsert = mutation({
  args: {
    providerId: v.string(), calendarId: v.string(), title: v.string(),
    recurrenceRules: v.optional(v.array(v.string())), occurredAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("recurringEvents")
      .withIndex("by_provider_id", (q) => q.eq("provider", "google_calendar").eq("providerId", args.providerId)).unique();
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, { title: args.title, recurrenceRules: args.recurrenceRules ?? existing.recurrenceRules, lastOccurrenceAt: args.occurredAt, updatedAt: now });
      return existing._id;
    }
    return await ctx.db.insert("recurringEvents", {
      provider: "google_calendar", providerId: args.providerId, calendarId: args.calendarId,
      title: args.title, recurrenceRules: args.recurrenceRules ?? [], contactIds: [], goalIds: [], projectIds: [],
      inferredImportance: "medium", inferredImportanceReasons: ["Recurring Calendar series."],
      lastOccurrenceAt: args.occurredAt, createdAt: now, updatedAt: now,
    });
  },
});
