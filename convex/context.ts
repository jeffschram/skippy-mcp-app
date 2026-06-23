import { v } from "convex/values";
import { query } from "./_generated/server";

export const getNowContext = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 10;
    const activeGoals = await ctx.db
      .query("goals")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .take(limit);
    const activeProjects = await ctx.db
      .query("projects")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .take(limit);
    const priorityTasks = (await ctx.db.query("tasks").collect())
      .filter((task) => !["done", "canceled"].includes(task.status))
      .slice(0, limit);
    const pendingSuggestions = await ctx.db
      .query("suggestions")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .take(limit);
    const recentSourceItems = await ctx.db
      .query("sourceItems")
      .order("desc")
      .take(limit);
    const prioritySignals = await ctx.db
      .query("prioritySignals")
      .order("desc")
      .take(limit);

    return {
      activeGoals,
      activeProjects,
      priorityTasks,
      pendingSuggestions,
      recentSourceItems,
      prioritySignals,
    };
  },
});

export const getDashboardSummary = query({
  args: {},
  handler: async (ctx) => {
    const connection = await ctx.db
      .query("googleConnections")
      .withIndex("by_provider", (q) => q.eq("provider", "google"))
      .unique();
    const sourceItems = await ctx.db.query("sourceItems").collect();
    const tasks = await ctx.db.query("tasks").collect();
    const suggestions = await ctx.db
      .query("suggestions")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .collect();

    return {
      googleConnected: Boolean(connection),
      googleEmail: connection?.email,
      gmailDraftReady: connection?.scopes.includes(
        "https://www.googleapis.com/auth/gmail.compose",
      ) ?? false,
      gmailSourceCount: sourceItems.filter((item) => item.provider === "gmail")
        .length,
      calendarSourceCount: sourceItems.filter(
        (item) => item.provider === "google_calendar",
      ).length,
      openTaskCount: tasks.filter(
        (task) => !["done", "canceled"].includes(task.status),
      ).length,
      pendingReviewCount: suggestions.filter(
        (suggestion) => suggestion.kind === "source_review",
      ).length,
    };
  },
});
