import { v } from "convex/values";
import { query } from "./_generated/server";

export const context = query({
  args: { text: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const text = args.text.trim().toLowerCase();
    const limit = args.limit ?? 20;
    if (!text) return { goals: [], projects: [], tasks: [], notes: [], sourceItems: [] };
    const includes = (value?: string) => value?.toLowerCase().includes(text);
    const [goals, projects, tasks, notes, sourceItems] = await Promise.all([
      ctx.db.query("goals").collect(), ctx.db.query("projects").collect(),
      ctx.db.query("tasks").collect(), ctx.db.query("notes").collect(),
      ctx.db.query("sourceItems").collect(),
    ]);
    return {
      goals: goals.filter((item) => includes(item.title) || includes(item.summary)).slice(0, limit),
      projects: projects.filter((item) => includes(item.title) || includes(item.summary)).slice(0, limit),
      tasks: tasks.filter((item) => includes(item.title) || includes(item.context)).slice(0, limit),
      notes: notes.filter((item) => includes(item.body) || includes(item.summary)).slice(0, limit),
      sourceItems: sourceItems.filter((item) => includes(item.title) || includes(item.summary)).slice(0, limit),
    };
  },
});
