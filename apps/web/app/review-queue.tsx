"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

type ReviewAction = "keep" | "ignore" | "create_task";

export function ReviewQueue() {
  const suggestions = useQuery(api.suggestions.listSourceReview);
  const cleanupPreview = useQuery(api.sourceItems.legacyGmailCleanupPreview);
  const reviewSource = useMutation(api.suggestions.reviewSource);
  const deleteLegacy = useMutation(api.sourceItems.deleteLegacyGmailImports);
  const resetGmailTriage = useMutation(api.sourceItems.resetGmailTriageData);

  async function handleReview(
    suggestionId: Id<"suggestions">,
    action: ReviewAction,
  ) {
    await reviewSource({ suggestionId, action });
  }

  async function handleTriageReset() {
    const count = cleanupPreview?.totalCount ?? 0;
    if (
      count > 0 &&
      window.confirm(
        `Reset Gmail triage data? This deletes ${count} stored Gmail source records and related generated tasks or review items, then restarts Gmail backfill from the beginning. Calendar data is preserved.`,
      )
    ) {
      await resetGmailTriage();
    }
  }

  async function handleCleanup() {
    const count = cleanupPreview?.legacyCount ?? 0;
    if (
      count > 0 &&
      window.confirm(
        `Delete ${count} legacy Gmail source records imported before triage classification?`,
      )
    ) {
      await deleteLegacy();
    }
  }

  return (
    <section className="review-area" id="inbox" aria-labelledby="review-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Inbox</p>
          <h2 id="review-heading">Review queue</h2>
        </div>
        <p>
          Uncertain messages stay here until you decide. Clear noise never
          reaches Convex.
        </p>
      </div>

      {suggestions === undefined ? (
        <p className="queue-state">Loading review items...</p>
      ) : suggestions.length === 0 ? (
        <p className="queue-state">No uncertain email needs review.</p>
      ) : (
        <div className="review-list">
          {suggestions.map((suggestion) => {
            const payload = suggestion.payload as {
              from?: string;
              sourceUrl?: string;
              reasons?: string[];
            };

            return (
              <article className="review-item" key={suggestion._id}>
                <div>
                  <p className="review-meta">{payload.from ?? "Unknown sender"}</p>
                  <h3>{suggestion.title.replace(/^Review email: /, "")}</h3>
                  {suggestion.body ? <p>{suggestion.body}</p> : null}
                  <p className="review-reason">
                    {payload.reasons?.join(" ") ??
                      "Skippy could not confidently classify this message."}
                  </p>
                </div>
                <div className="review-actions">
                  {payload.sourceUrl ? (
                    <a href={payload.sourceUrl} target="_blank" rel="noreferrer">
                      Open Gmail
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleReview(suggestion._id, "keep")}
                  >
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview(suggestion._id, "create_task")}
                  >
                    Create task
                  </button>
                  <button
                    className="quiet-button"
                    type="button"
                    onClick={() => handleReview(suggestion._id, "ignore")}
                  >
                    Ignore
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <aside className="cleanup-panel" aria-labelledby="cleanup-heading">
        <div>
          <h3 id="cleanup-heading">Legacy Gmail cleanup</h3>
          <p>
            Remove Gmail source records imported before relevance
            classification. Classified email and Calendar events are preserved.
          </p>
        </div>
        <div className="cleanup-actions">
          <button
            className="quiet-button"
            type="button"
            disabled={!cleanupPreview?.legacyCount}
            onClick={handleCleanup}
          >
            Delete {cleanupPreview?.legacyCount ?? 0} legacy records
          </button>
          <button
            className="quiet-button"
            type="button"
            disabled={!cleanupPreview?.totalCount}
            onClick={handleTriageReset}
          >
            Reset all {cleanupPreview?.totalCount ?? 0} Gmail records
          </button>
        </div>
      </aside>
    </section>
  );
}
