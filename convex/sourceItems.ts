import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const provider = v.union(
  v.literal("gmail"),
  v.literal("google_calendar"),
  v.literal("imessage"),
  v.literal("sms"),
  v.literal("slack"),
  v.literal("github"),
  v.literal("jira"),
  v.literal("web"),
  v.literal("file"),
  v.literal("manual"),
);

export const recent = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("sourceItems")
      .order("desc")
      .take(args.limit ?? 20);
  },
});

export const upsert = mutation({
  args: {
    provider,
    providerId: v.string(),
    sourceUrl: v.optional(v.string()),
    title: v.string(),
    body: v.optional(v.string()),
    summary: v.optional(v.string()),
    occurredAt: v.optional(v.number()),
    relevance: v.optional(
      v.union(v.literal("relevant"), v.literal("uncertain")),
    ),
    relevanceConfidence: v.optional(v.number()),
    relevanceReasons: v.optional(v.array(v.string())),
    contactIds: v.optional(v.array(v.id("contacts"))),
    recurringEventId: v.optional(v.id("recurringEvents")),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("sourceItems")
      .withIndex("by_provider_id", (q) =>
        q.eq("provider", args.provider).eq("providerId", args.providerId),
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        sourceUrl: args.sourceUrl,
        title: args.title,
        body: args.body,
        summary: args.summary,
        occurredAt: args.occurredAt,
        relevance: args.relevance,
        relevanceConfidence: args.relevanceConfidence,
        relevanceReasons: args.relevanceReasons,
        contactIds: args.contactIds,
        recurringEventId: args.recurringEventId,
        metadata: args.metadata,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("sourceItems", {
      provider: args.provider,
      providerId: args.providerId,
      sourceUrl: args.sourceUrl,
      title: args.title,
      body: args.body,
      summary: args.summary,
      occurredAt: args.occurredAt,
      relevance: args.relevance,
      relevanceConfidence: args.relevanceConfidence,
      relevanceReasons: args.relevanceReasons,
      contactIds: args.contactIds,
      recurringEventId: args.recurringEventId,
      metadata: args.metadata,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const legacyGmailCleanupPreview = query({
  args: {},
  handler: async (ctx) => {
    const gmailItems = await ctx.db
      .query("sourceItems")
      .withIndex("by_provider", (q) => q.eq("provider", "gmail"))
      .collect();
    const legacyItems = gmailItems.filter((item) => !item.relevance);

    return {
      legacyCount: legacyItems.length,
      classifiedCount: gmailItems.length - legacyItems.length,
      totalCount: gmailItems.length,
    };
  },
});

export const deleteLegacyGmailImports = mutation({
  args: {},
  handler: async (ctx) => {
    const gmailItems = await ctx.db
      .query("sourceItems")
      .withIndex("by_provider", (q) => q.eq("provider", "gmail"))
      .collect();
    const legacyItems = gmailItems.filter((item) => !item.relevance);

    for (const item of legacyItems) {
      await ctx.db.delete(item._id);
    }

    return { deleted: legacyItems.length };
  },
});

export const resetGmailTriageData = mutation({
  args: {},
  handler: async (ctx) => {
    const gmailItems = await ctx.db
      .query("sourceItems")
      .withIndex("by_provider", (q) => q.eq("provider", "gmail"))
      .collect();
    let deletedTasks = 0;
    let deletedSuggestions = 0;

    for (const item of gmailItems) {
      const tasks = await ctx.db
        .query("tasks")
        .withIndex("by_source_item", (q) => q.eq("sourceItemId", item._id))
        .collect();
      const suggestions = await ctx.db
        .query("suggestions")
        .withIndex("by_source_item", (q) => q.eq("sourceItemId", item._id))
        .collect();

      for (const task of tasks) {
        await ctx.db.delete(task._id);
        deletedTasks += 1;
      }
      for (const suggestion of suggestions) {
        await ctx.db.delete(suggestion._id);
        deletedSuggestions += 1;
      }
      await ctx.db.delete(item._id);
    }

    const syncState = await ctx.db
      .query("googleSyncState")
      .withIndex("by_provider", (q) => q.eq("provider", "google"))
      .unique();
    if (syncState) {
      await ctx.db.patch(syncState._id, {
        gmailBackfillComplete: false,
        gmailPageToken: undefined,
        gmailHistoryId: undefined,
        updatedAt: Date.now(),
      });
    }

    return {
      deletedSourceItems: gmailItems.length,
      deletedTasks,
      deletedSuggestions,
    };
  },
});

export const gmailNeedingBodyHydration = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const gmailItems = await ctx.db
      .query("sourceItems")
      .withIndex("by_provider", (q) => q.eq("provider", "gmail"))
      .collect();

    return gmailItems
      .filter(
        (item) =>
          item.relevance === "relevant" &&
          !item.body &&
          item.metadata?.needsBodyHydration,
      )
      .slice(0, args.limit ?? 25);
  },
});
