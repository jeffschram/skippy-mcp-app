"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";

export function LiveBriefing() {
  const summary = useQuery(api.context.getDashboardSummary);

  if (summary === undefined) {
    return (
      <section className="briefing" aria-labelledby="briefing-heading">
        <div>
          <p className="eyebrow">Now</p>
          <h2 id="briefing-heading">Loading your briefing...</h2>
        </div>
      </section>
    );
  }

  const totalSources = summary.gmailSourceCount + summary.calendarSourceCount;

  return (
    <section className="briefing" aria-labelledby="briefing-heading">
      <div>
        <p className="eyebrow">Now</p>
        <h2 id="briefing-heading">
          {summary.googleConnected
            ? "Google sources connected."
            : "Connect Google sources."}
        </h2>
        <p>
          {summary.googleConnected
            ? `${totalSources} source items are available for Skippy to organize into useful context.`
            : "Authorize Gmail and Calendar so Skippy can build a current briefing."}
        </p>
      </div>

      <dl className="briefing-stats">
        <div>
          <dt>Gmail</dt>
          <dd>{summary.gmailSourceCount}</dd>
        </div>
        <div>
          <dt>Calendar</dt>
          <dd>{summary.calendarSourceCount}</dd>
        </div>
        <div>
          <dt>Open tasks</dt>
          <dd>{summary.openTaskCount}</dd>
        </div>
        <div>
          <dt>Review queue</dt>
          <dd>{summary.pendingReviewCount}</dd>
        </div>
      </dl>

      <div className="actions" aria-label="Google integration actions">
        {summary.googleConnected ? (
          <>
            <p className="connection-status">
              Connected{summary.googleEmail ? ` as ${summary.googleEmail}` : ""}
            </p>
            {!summary.gmailDraftReady ? (
              <p className="connection-status">
                Reconnect once to enable review-only Gmail drafts.
              </p>
            ) : null}
            <a className="secondary-action" href="/api/google/start">
              Reconnect
            </a>
          </>
        ) : (
          <a className="primary-action" href="/api/google/start">
            Connect Google
          </a>
        )}
      </div>
    </section>
  );
}
