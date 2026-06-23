import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

function assertIntegrationSecret(integrationSecret: string) {
  if (
    !process.env.GOOGLE_CONNECTION_SECRET ||
    integrationSecret !== process.env.GOOGLE_CONNECTION_SECRET
  ) {
    throw new Error("Unauthorized Google connection access.");
  }
}

export const getStatus = query({
  args: {},
  handler: async (ctx) => {
    const connection = await ctx.db
      .query("googleConnections")
      .withIndex("by_provider", (q) => q.eq("provider", "google"))
      .unique();

    if (!connection) {
      return null;
    }

    return {
      connectedAt: connection.connectedAt,
      email: connection.email,
      scopes: connection.scopes,
      updatedAt: connection.updatedAt,
    };
  },
});

export const getForSync = query({
  args: {
    integrationSecret: v.string(),
  },
  handler: async (ctx, args) => {
    assertIntegrationSecret(args.integrationSecret);

    return await ctx.db
      .query("googleConnections")
      .withIndex("by_provider", (q) => q.eq("provider", "google"))
      .unique();
  },
});

export const upsert = mutation({
  args: {
    integrationSecret: v.string(),
    email: v.optional(v.string()),
    scopes: v.array(v.string()),
    accessToken: v.optional(v.string()),
    accessTokenExpiresAt: v.optional(v.number()),
    refreshToken: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertIntegrationSecret(args.integrationSecret);

    const now = Date.now();
    const existing = await ctx.db
      .query("googleConnections")
      .withIndex("by_provider", (q) => q.eq("provider", "google"))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        email: args.email ?? existing.email,
        scopes: args.scopes,
        accessToken: args.accessToken,
        accessTokenExpiresAt: args.accessTokenExpiresAt,
        refreshToken: args.refreshToken ?? existing.refreshToken,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("googleConnections", {
      provider: "google",
      email: args.email,
      scopes: args.scopes,
      accessToken: args.accessToken,
      accessTokenExpiresAt: args.accessTokenExpiresAt,
      refreshToken: args.refreshToken,
      connectedAt: now,
      updatedAt: now,
    });
  },
});
