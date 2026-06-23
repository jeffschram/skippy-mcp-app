import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const recent = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("notes")
      .order("desc")
      .take(args.limit ?? 10);
  },
});

export const capture = mutation({
  args: {
    body: v.string(),
    summary: v.optional(v.string()),
    projectId: v.optional(v.id("projects")),
    goalIds: v.optional(v.array(v.id("goals"))),
    tags: v.optional(v.array(v.string())),
    provenance: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    return await ctx.db.insert("notes", {
      body: args.body,
      summary: args.summary,
      kind: "note",
      projectId: args.projectId,
      goalIds: args.goalIds ?? [],
      tags: args.tags ?? [],
      provenance: args.provenance,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const recordDecision = mutation({
  args: {
    body: v.string(), summary: v.optional(v.string()),
    projectId: v.optional(v.id("projects")), goalIds: v.optional(v.array(v.id("goals"))),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("notes", {
      body: args.body, summary: args.summary, kind: "decision",
      projectId: args.projectId, goalIds: args.goalIds ?? [], tags: ["decision"],
      provenance: "mcp:record_decision", createdAt: now, updatedAt: now,
    });
  },
});
