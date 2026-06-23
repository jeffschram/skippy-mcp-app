import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const mode = v.union(v.literal("professional"), v.literal("personal"));

export const list = query({
  args: {},
  handler: async (ctx) => await ctx.db.query("voiceProfiles").collect(),
});

export const importSample = mutation({
  args: { mode, path: v.string(), body: v.string() },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = (await ctx.db.query("writingSamples").withIndex("by_mode", (q) => q.eq("mode", args.mode)).collect())
      .find((sample) => sample.path === args.path);
    if (existing) {
      await ctx.db.patch(existing._id, { body: args.body, updatedAt: now });
      return existing._id;
    }
    return await ctx.db.insert("writingSamples", { ...args, createdAt: now, updatedAt: now });
  },
});

export const upsert = mutation({
  args: {
    mode, sampleCount: v.number(), greetingStyle: v.optional(v.string()),
    typicalLength: v.optional(v.string()), tone: v.optional(v.string()),
    signOffStyle: v.optional(v.string()), notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("voiceProfiles").withIndex("by_mode", (q) => q.eq("mode", args.mode)).unique();
    if (existing) { await ctx.db.patch(existing._id, { ...args, updatedAt: Date.now() }); return existing._id; }
    return await ctx.db.insert("voiceProfiles", { ...args, updatedAt: Date.now() });
  },
});
