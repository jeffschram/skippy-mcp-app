import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

function assertIntegrationSecret(integrationSecret: string) {
  if (
    !process.env.GOOGLE_CONNECTION_SECRET ||
    integrationSecret !== process.env.GOOGLE_CONNECTION_SECRET
  ) {
    throw new Error("Unauthorized Google sync access.");
  }
}

export const getState = query({
  args: {
    integrationSecret: v.string(),
  },
  handler: async (ctx, args) => {
    assertIntegrationSecret(args.integrationSecret);

    return await ctx.db
      .query("googleSyncState")
      .withIndex("by_provider", (q) => q.eq("provider", "google"))
      .unique();
  },
});

export const updateState = mutation({
  args: {
    integrationSecret: v.string(),
    gmailBackfillComplete: v.optional(v.boolean()),
    gmailPageToken: v.optional(v.union(v.string(), v.null())),
    gmailHistoryId: v.optional(v.string()),
    calendarDiscoveryComplete: v.optional(v.boolean()),
    calendarListPageToken: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    assertIntegrationSecret(args.integrationSecret);
    const now = Date.now();
    const existing = await ctx.db
      .query("googleSyncState")
      .withIndex("by_provider", (q) => q.eq("provider", "google"))
      .unique();
    const patch = {
      ...(args.gmailBackfillComplete === undefined
        ? {}
        : { gmailBackfillComplete: args.gmailBackfillComplete }),
      ...(args.gmailPageToken === undefined
        ? {}
        : { gmailPageToken: args.gmailPageToken ?? undefined }),
      ...(args.gmailHistoryId === undefined
        ? {}
        : { gmailHistoryId: args.gmailHistoryId }),
      ...(args.calendarDiscoveryComplete === undefined
        ? {}
        : { calendarDiscoveryComplete: args.calendarDiscoveryComplete }),
      ...(args.calendarListPageToken === undefined
        ? {}
        : { calendarListPageToken: args.calendarListPageToken ?? undefined }),
      updatedAt: now,
    };

    if (existing) {
      await ctx.db.patch(existing._id, patch);
      return existing._id;
    }

    return await ctx.db.insert("googleSyncState", {
      provider: "google",
      gmailBackfillComplete: args.gmailBackfillComplete ?? false,
      gmailPageToken: args.gmailPageToken ?? undefined,
      gmailHistoryId: args.gmailHistoryId,
      calendarDiscoveryComplete: args.calendarDiscoveryComplete ?? false,
      calendarListPageToken: args.calendarListPageToken ?? undefined,
      updatedAt: now,
    });
  },
});

export const listCalendars = query({
  args: {
    integrationSecret: v.string(),
  },
  handler: async (ctx, args) => {
    assertIntegrationSecret(args.integrationSecret);
    return await ctx.db.query("googleCalendars").collect();
  },
});

export const upsertCalendar = mutation({
  args: {
    integrationSecret: v.string(),
    calendarId: v.string(),
    title: v.string(),
    accessRole: v.optional(v.string()),
    primary: v.optional(v.boolean()),
    selected: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    assertIntegrationSecret(args.integrationSecret);
    const now = Date.now();
    const existing = await ctx.db
      .query("googleCalendars")
      .withIndex("by_calendar_id", (q) => q.eq("calendarId", args.calendarId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        title: args.title,
        accessRole: args.accessRole,
        primary: args.primary,
        selected: args.selected,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("googleCalendars", {
      calendarId: args.calendarId,
      title: args.title,
      accessRole: args.accessRole,
      primary: args.primary,
      selected: args.selected,
      eventsBackfillComplete: false,
      updatedAt: now,
    });
  },
});

export const updateCalendarProgress = mutation({
  args: {
    integrationSecret: v.string(),
    calendarId: v.string(),
    eventsBackfillComplete: v.optional(v.boolean()),
    eventsPageToken: v.optional(v.union(v.string(), v.null())),
    syncToken: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    assertIntegrationSecret(args.integrationSecret);
    const calendar = await ctx.db
      .query("googleCalendars")
      .withIndex("by_calendar_id", (q) => q.eq("calendarId", args.calendarId))
      .unique();

    if (!calendar) {
      throw new Error("Google calendar sync state is missing.");
    }

    await ctx.db.patch(calendar._id, {
      ...(args.eventsBackfillComplete === undefined
        ? {}
        : { eventsBackfillComplete: args.eventsBackfillComplete }),
      ...(args.eventsPageToken === undefined
        ? {}
        : { eventsPageToken: args.eventsPageToken ?? undefined }),
      ...(args.syncToken === undefined
        ? {}
        : { syncToken: args.syncToken ?? undefined }),
      updatedAt: Date.now(),
    });
  },
});
