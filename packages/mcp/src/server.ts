import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { isAuthorized } from "./auth";
import { createConvexClient } from "./convexClient";
import { createGmailDraft, syncGoogleSources } from "./google";

const sourceProvider = z.enum([
  "gmail",
  "google_calendar",
  "imessage",
  "sms",
  "slack",
  "github",
  "jira",
  "web",
  "file",
  "manual",
]);

export function createHandler() {
  const handler = createMcpHandler(
    (server) => {
      server.tool(
        "get_now_context",
        "Returns the current Skippy briefing context.",
        {
          limit: z.number().int().min(1).max(20).optional(),
        },
        async ({ limit }) => {
          const context = await createConvexClient().query(
            api.context.getNowContext,
            { limit },
          );

          return {
            content: [{ type: "text", text: JSON.stringify(context, null, 2) }],
          };
        },
      );

      server.tool(
        "capture_note",
        "Captures an auditable note in Skippy memory.",
        {
          body: z.string().min(1),
          summary: z.string().optional(),
          projectId: z.string().optional(),
          tags: z.array(z.string()).optional(),
        },
        async ({ body, summary, projectId, tags }) => {
          const noteId = await createConvexClient().mutation(api.notes.capture, {
            body,
            summary,
            projectId: projectId as Id<"projects"> | undefined,
            tags,
            provenance: "mcp:capture_note",
          });

          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({ accepted: true, noteId }, null, 2),
              },
            ],
          };
        },
      );

      server.tool(
        "sync_google_sources",
        "Advances comprehensive Gmail and Google Calendar ingestion through Skippy MCP. Re-run until backfill is complete; later runs perform incremental refresh.",
        {
          gmailPageSize: z.number().int().min(1).max(500).optional(),
          calendarPageSize: z.number().int().min(1).max(250).optional(),
          maxCalendarPages: z.number().int().min(1).max(20).optional(),
        },
        async ({ gmailPageSize, calendarPageSize, maxCalendarPages }) => {
          const result = await syncGoogleSources({
            gmailPageSize,
            calendarPageSize,
            maxCalendarPages,
          });

          return {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          };
        },
      );

      server.tool("list_active_goals", "Lists active Skippy goals.", {}, async () => ({
        content: [{ type: "text", text: JSON.stringify(await createConvexClient().query(api.goals.listActive, {}), null, 2) }],
      }));

      server.tool("list_active_projects", "Lists active Skippy projects.", {}, async () => ({
        content: [{ type: "text", text: JSON.stringify(await createConvexClient().query(api.projects.listActive, {}), null, 2) }],
      }));

      server.tool("get_project_context", "Returns a project with linked tasks and notes.", {
        projectId: z.string(),
      }, async ({ projectId }) => ({
        content: [{ type: "text", text: JSON.stringify(await createConvexClient().query(api.projects.getContext, { projectId: projectId as Id<"projects"> }), null, 2) }],
      }));

      server.tool("search_context", "Searches Skippy goals, projects, tasks, notes, and retained sources.", {
        text: z.string().min(1), limit: z.number().int().min(1).max(50).optional(),
      }, async ({ text, limit }) => ({
        content: [{ type: "text", text: JSON.stringify(await createConvexClient().query(api.search.context, { text, limit }), null, 2) }],
      }));

      server.tool("import_source_item", "Imports a source item that an MCP-connected harness already read and judged worth saving.", {
        provider: sourceProvider.optional(),
        providerId: z.string(),
        title: z.string(),
        body: z.string().optional(),
        summary: z.string().optional(),
        sourceUrl: z.string().optional(),
        occurredAt: z.number().optional(),
        relevance: z.enum(["relevant", "uncertain"]).optional(),
        relevanceConfidence: z.number().min(0).max(1).optional(),
        relevanceReasons: z.array(z.string()).optional(),
        metadata: z.record(z.string(), z.unknown()).optional(),
      }, async ({ provider, providerId, title, body, summary, sourceUrl, occurredAt, relevance, relevanceConfidence, relevanceReasons, metadata }) => {
        const sourceItemId = await createConvexClient().mutation(api.sourceItems.upsert, {
          provider: provider ?? "manual",
          providerId,
          title,
          body,
          summary,
          sourceUrl,
          occurredAt,
          relevance: relevance ?? "relevant",
          relevanceConfidence,
          relevanceReasons,
          metadata: {
            ...(metadata ?? {}),
            ingestionAdapter: provider ? "harness" : "manual",
          },
        });
        return { content: [{ type: "text", text: JSON.stringify({ accepted: true, sourceItemId }, null, 2) }] };
      });

      server.tool("save_source_triage_result", "Persists the result of source triage performed by Codex, Claude, or another harness. Clear noise is acknowledged but not saved.", {
        provider: sourceProvider,
        providerId: z.string(),
        title: z.string(),
        body: z.string().optional(),
        summary: z.string().optional(),
        sourceUrl: z.string().optional(),
        occurredAt: z.number().optional(),
        relevance: z.enum(["relevant", "uncertain", "discarded"]),
        relevanceConfidence: z.number().min(0).max(1).optional(),
        relevanceReasons: z.array(z.string()).optional(),
        metadata: z.record(z.string(), z.unknown()).optional(),
        proposedTaskTitle: z.string().optional(),
        proposedTaskBody: z.string().optional(),
        proposedTaskConfidence: z.number().min(0).max(1).optional(),
      }, async ({ provider, providerId, title, body, summary, sourceUrl, occurredAt, relevance, relevanceConfidence, relevanceReasons, metadata, proposedTaskTitle, proposedTaskBody, proposedTaskConfidence }) => {
        if (relevance === "discarded") {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  accepted: true,
                  saved: false,
                  reason: "Classified as clear noise; no Convex record was created.",
                }, null, 2),
              },
            ],
          };
        }

        const client = createConvexClient();
        const sourceItemId = await client.mutation(api.sourceItems.upsert, {
          provider,
          providerId,
          title,
          body: relevance === "relevant" ? body : undefined,
          summary,
          sourceUrl,
          occurredAt,
          relevance,
          relevanceConfidence,
          relevanceReasons,
          metadata: {
            ...(metadata ?? {}),
            ingestionAdapter: "harness",
            bodyHeldBack: relevance === "uncertain" && Boolean(body),
          },
        });

        let suggestionId: Id<"suggestions"> | undefined;
        if (relevance === "uncertain") {
          suggestionId = await client.mutation(api.suggestions.createSourceReviewIfMissing, {
            title: `Review source: ${title}`,
            body: summary,
            payload: { provider, providerId, relevanceReasons, ...metadata },
            confidence: relevanceConfidence,
            sourceItemId,
          });
        }

        let taskSuggestionId: Id<"suggestions"> | undefined;
        if (proposedTaskTitle) {
          taskSuggestionId = await client.mutation(api.suggestions.create, {
            kind: provider === "gmail" ? "reply_task" : "task",
            title: proposedTaskTitle,
            body: proposedTaskBody,
            confidence: proposedTaskConfidence ?? relevanceConfidence,
            payload: { provider, providerId },
            sourceTool: "mcp:save_source_triage_result",
            sourceItemId,
          });
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                accepted: true,
                saved: true,
                sourceItemId,
                suggestionId,
                taskSuggestionId,
              }, null, 2),
            },
          ],
        };
      });

      server.tool("propose_task", "Creates a review-first task suggestion.", {
        title: z.string().min(1), body: z.string().optional(), confidence: z.number().min(0).max(1).optional(),
      }, async ({ title, body, confidence }) => {
        const suggestionId = await createConvexClient().mutation(api.suggestions.create, {
          kind: "task", title, body, confidence, sourceTool: "mcp:propose_task",
        });
        return { content: [{ type: "text", text: JSON.stringify({ accepted: true, suggestionId }, null, 2) }] };
      });

      server.tool("propose_project_update", "Creates a review-first project update suggestion.", {
        title: z.string().min(1), body: z.string().optional(), projectId: z.string().optional(),
      }, async ({ title, body, projectId }) => {
        const suggestionId = await createConvexClient().mutation(api.suggestions.create, {
          kind: "project_update", title, body, payload: { projectId }, sourceTool: "mcp:propose_project_update",
        });
        return { content: [{ type: "text", text: JSON.stringify({ accepted: true, suggestionId }, null, 2) }] };
      });

      server.tool("record_decision", "Records a durable decision in Skippy memory.", {
        body: z.string().min(1), summary: z.string().optional(), projectId: z.string().optional(),
      }, async ({ body, summary, projectId }) => {
        const noteId = await createConvexClient().mutation(api.notes.recordDecision, {
          body, summary, projectId: projectId as Id<"projects"> | undefined,
        });
        return { content: [{ type: "text", text: JSON.stringify({ accepted: true, noteId }, null, 2) }] };
      });

      server.tool("review_suggestion", "Accepts or rejects a pending Skippy suggestion.", {
        suggestionId: z.string(), action: z.enum(["accept", "reject"]),
      }, async ({ suggestionId, action }) => {
        const reviewedId = await createConvexClient().mutation(api.suggestions.review, {
          suggestionId: suggestionId as Id<"suggestions">, action,
        });
        return { content: [{ type: "text", text: JSON.stringify({ accepted: true, reviewedId }, null, 2) }] };
      });

      server.tool("start_weekly_goal_review", "Starts a saved weekly review for every active goal.", {}, async () => {
        const reviewId = await createConvexClient().mutation(api.weeklyReviews.start, {});
        const packet = await createConvexClient().query(api.weeklyReviews.packet, { reviewId });
        return { content: [{ type: "text", text: JSON.stringify(packet, null, 2) }] };
      });

      server.tool("record_weekly_goal_review", "Records one goal reflection during a weekly review.", {
        entryId: z.string(), reflection: z.string().optional(), blockers: z.string().optional(), nextAction: z.string().optional(),
      }, async ({ entryId, reflection, blockers, nextAction }) => {
        const reviewedEntryId = await createConvexClient().mutation(api.weeklyReviews.recordGoal, {
          entryId: entryId as Id<"weeklyGoalReviewEntries">, reflection, blockers, nextAction,
        });
        return { content: [{ type: "text", text: JSON.stringify({ accepted: true, reviewedEntryId }, null, 2) }] };
      });

      server.tool("complete_weekly_goal_review", "Completes a weekly goal review with a durable summary.", {
        reviewId: z.string(), summary: z.string().optional(),
      }, async ({ reviewId, summary }) => {
        const completedReviewId = await createConvexClient().mutation(api.weeklyReviews.complete, {
          reviewId: reviewId as Id<"weeklyGoalReviews">, summary,
        });
        return { content: [{ type: "text", text: JSON.stringify({ accepted: true, completedReviewId }, null, 2) }] };
      });

      server.tool("create_gmail_draft", "Creates a Gmail draft for review. This never sends email.", {
        to: z.string().email(), cc: z.string().email().optional(),
        subject: z.string().min(1), body: z.string().min(1),
      }, async ({ to, cc, subject, body }) => {
        const result = await createGmailDraft({ to, cc, subject, body });
        if (!result.reconnectRequired) {
          await createConvexClient().mutation(api.auditLog.record, {
            actor: "mcp:create_gmail_draft", action: "gmail.draft.create",
            metadata: { to, cc, subject, draftId: result.draftId },
            reversible: true,
          });
        }
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      });

      server.tool("list_voice_profiles", "Lists saved professional and personal writing voice profiles.", {}, async () => ({
        content: [{ type: "text", text: JSON.stringify(await createConvexClient().query(api.voiceProfiles.list, {}), null, 2) }],
      }));
    },
    {},
    { basePath: "/api" },
  );

  return async function authorizedHandler(request: Request) {
    if (!isAuthorized(request)) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    return handler(request);
  };
}
