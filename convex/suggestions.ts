import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const suggestionKind = v.union(
  v.literal("reply_task"),
  v.literal("task"),
  v.literal("project_update"),
  v.literal("goal_update"),
  v.literal("note"),
  v.literal("decision"),
  v.literal("link"),
  v.literal("source_review"),
);

export const listPending = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("suggestions")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .collect();
  },
});

export const listSourceReview = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("suggestions")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .filter((q) => q.eq(q.field("kind"), "source_review"))
      .collect();
  },
});

export const create = mutation({
  args: {
    kind: suggestionKind,
    title: v.string(),
    body: v.optional(v.string()),
    payload: v.optional(v.any()),
    confidence: v.optional(v.number()),
    sourceTool: v.optional(v.string()),
    sourceItemId: v.optional(v.id("sourceItems")),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("suggestions", {
      kind: args.kind,
      status: "pending",
      title: args.title,
      body: args.body,
      payload: args.payload ?? {},
      confidence: args.confidence,
      sourceTool: args.sourceTool,
      sourceItemId: args.sourceItemId,
      createdAt: Date.now(),
    });
  },
});

export const createSourceReviewIfMissing = mutation({
  args: {
    title: v.string(),
    body: v.optional(v.string()),
    payload: v.optional(v.any()),
    confidence: v.optional(v.number()),
    sourceItemId: v.id("sourceItems"),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("suggestions")
      .withIndex("by_source_item", (q) => q.eq("sourceItemId", args.sourceItemId))
      .filter((q) =>
        q.and(
          q.eq(q.field("kind"), "source_review"),
          q.eq(q.field("status"), "pending"),
        ),
      )
      .first();

    if (existing) return existing._id;

    return await ctx.db.insert("suggestions", {
      kind: "source_review",
      status: "pending",
      title: args.title,
      body: args.body,
      payload: args.payload ?? {},
      confidence: args.confidence,
      sourceTool: "mcp:sync_google_sources",
      sourceItemId: args.sourceItemId,
      createdAt: Date.now(),
    });
  },
});

export const reviewSource = mutation({
  args: {
    suggestionId: v.id("suggestions"),
    action: v.union(
      v.literal("keep"),
      v.literal("ignore"),
      v.literal("create_task"),
    ),
  },
  handler: async (ctx, args) => {
    const suggestion = await ctx.db.get(args.suggestionId);
    if (!suggestion || suggestion.kind !== "source_review") {
      throw new Error("Source review suggestion not found.");
    }

    const now = Date.now();
    if (args.action === "ignore" && suggestion.sourceItemId) {
      const sender = (suggestion.payload as { from?: string })?.from;
      if (sender) {
        const email = sender.match(/<([^>]+)>/)?.[1] ?? sender.match(/[\w.+-]+@[\w.-]+/)?.[0];
        if (email) {
          const normalized = email.toLowerCase();
          const existing = (await ctx.db.query("learnedRules").withIndex("by_kind", (q) => q.eq("kind", "sender_filter")).collect())
            .find((rule) => rule.status === "active" && rule.condition?.sender === normalized);
          if (!existing) await ctx.db.insert("learnedRules", {
            name: `Ignore routine mail from ${normalized}`, status: "active", origin: "inferred",
            kind: "sender_filter", condition: { sender: normalized }, action: { discardRoutineMail: true },
            reason: "Learned from an ignored review-queue item.", confidence: 0.9,
            createdAt: now, updatedAt: now,
          });
        }
      }
      await ctx.db.delete(suggestion.sourceItemId);
    }

    if (args.action === "keep" && suggestion.sourceItemId) {
      const sourceItem = await ctx.db.get(suggestion.sourceItemId);
      if (sourceItem) {
        await ctx.db.patch(suggestion.sourceItemId, {
          relevance: "relevant",
          relevanceConfidence: 1,
          relevanceReasons: ["Kept during manual review."],
          metadata: {
            ...(sourceItem.metadata ?? {}),
            needsBodyHydration: true,
          },
          updatedAt: now,
        });
      }
    }

    if (args.action === "create_task" && suggestion.sourceItemId) {
      const sourceItem = await ctx.db.get(suggestion.sourceItemId);
      if (sourceItem) {
        await ctx.db.patch(sourceItem._id, {
          relevance: "relevant",
          relevanceConfidence: 1,
          relevanceReasons: ["Promoted to task during manual review."],
          metadata: {
            ...(sourceItem.metadata ?? {}),
            needsBodyHydration: true,
          },
          updatedAt: now,
        });
        await ctx.db.insert("tasks", {
          title: `Review: ${sourceItem.title}`,
          status: "todo",
          importance: "medium",
          urgency: "medium",
          goalIds: [],
          sourceItemId: sourceItem._id,
          context: sourceItem.summary,
          nextAction: "Open the source email and decide the next response.",
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    await ctx.db.patch(suggestion._id, {
      status: "accepted",
      reviewedAt: now,
    });

    return { accepted: true };
  },
});

export const review = mutation({
  args: {
    suggestionId: v.id("suggestions"),
    action: v.union(v.literal("accept"), v.literal("reject")),
  },
  handler: async (ctx, args) => {
    const suggestion = await ctx.db.get(args.suggestionId);
    if (!suggestion) throw new Error("Suggestion not found.");
    const now = Date.now();
    await ctx.db.patch(suggestion._id, {
      status: args.action === "accept" ? "accepted" : "rejected",
      reviewedAt: now,
    });
    await ctx.db.insert("feedbackEvents", {
      targetTable: "suggestions", targetId: suggestion._id,
      kind: args.action === "accept" ? "accepted" : "rejected",
      explicit: true, createdAt: now,
    });
    await ctx.db.insert("auditLog", {
      actor: "user", action: `suggestion.${args.action}`,
      targetTable: "suggestions", targetId: suggestion._id,
      reversible: true, createdAt: now,
    });
    return suggestion._id;
  },
});
