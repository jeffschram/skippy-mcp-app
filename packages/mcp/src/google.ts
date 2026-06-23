import { api } from "../../../convex/_generated/api";
import { createConvexClient } from "./convexClient";

type GoogleConnection = {
  refreshToken?: string;
  accessToken?: string;
  accessTokenExpiresAt?: number;
  scopes: string[];
};

type TokenResponse = {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

type GmailList = {
  messages?: Array<{ id: string; threadId: string }>;
  nextPageToken?: string;
};

type GmailMessage = {
  id: string;
  threadId: string;
  historyId?: string;
  labelIds?: string[];
  snippet?: string;
  payload?: {
    mimeType?: string;
    body?: { data?: string };
    headers?: Array<{ name: string; value: string }>;
    parts?: GmailMessage["payload"][];
  };
  internalDate?: string;
};

type GmailHistory = {
  history?: Array<{
    messagesAdded?: Array<{ message: { id: string; threadId: string } }>;
  }>;
  historyId?: string;
  nextPageToken?: string;
};

type CalendarList = {
  items?: Array<{
    id: string;
    summary?: string;
    accessRole?: string;
    primary?: boolean;
    selected?: boolean;
  }>;
  nextPageToken?: string;
};

type CalendarEvents = {
  items?: Array<{
    id: string;
    status?: string;
    htmlLink?: string;
    summary?: string;
    description?: string;
    start?: { date?: string; dateTime?: string };
    end?: { date?: string; dateTime?: string };
    attendees?: Array<{ email?: string; displayName?: string }>;
    location?: string;
    recurringEventId?: string;
    recurrence?: string[];
  }>;
  nextPageToken?: string;
  nextSyncToken?: string;
};

const calendarListScope =
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly";
const gmailComposeScope = "https://www.googleapis.com/auth/gmail.compose";

function getGoogleEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const integrationSecret = process.env.GOOGLE_CONNECTION_SECRET;

  if (!clientId || !clientSecret || !integrationSecret) {
    throw new Error("Google MCP environment is not configured.");
  }

  return { clientId, clientSecret, integrationSecret };
}

function header(message: GmailMessage, name: string) {
  return message.payload?.headers?.find(
    (item) => item.name.toLowerCase() === name.toLowerCase(),
  )?.value;
}

function parseMailbox(value?: string) {
  if (!value) return undefined;
  const email = value.match(/<([^>]+)>/)?.[1] ?? value.match(/[\w.+-]+@[\w.-]+/)?.[0];
  if (!email) return undefined;
  const displayName = value.replace(/<[^>]+>/, "").replace(/^"|"$/g, "").trim() || email;
  return { email, displayName };
}

async function getGoogleConnection() {
  const { integrationSecret } = getGoogleEnv();
  const connection = await createConvexClient().query(
    api.googleConnections.getForSync,
    { integrationSecret },
  );

  if (!connection) {
    throw new Error("Google is not connected yet.");
  }

  return connection;
}

async function refreshAccessToken(connection: GoogleConnection) {
  if (
    connection.accessToken &&
    connection.accessTokenExpiresAt &&
    connection.accessTokenExpiresAt > Date.now() + 60_000
  ) {
    return connection.accessToken;
  }

  if (!connection.refreshToken) {
    throw new Error("Google connection is missing a refresh token.");
  }

  const { clientId, clientSecret, integrationSecret } = getGoogleEnv();
  let response: Response;
  try {
    response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: connection.refreshToken,
      }),
    });
  } catch (error) {
    throw new Error(
      `Google OAuth token refresh network request failed: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
  }
  const tokens = (await response.json()) as TokenResponse;

  if (!response.ok || tokens.error || !tokens.access_token) {
    throw new Error(tokens.error_description ?? "Google token refresh failed.");
  }

  await createConvexClient().mutation(api.googleConnections.upsert, {
    integrationSecret,
    scopes: connection.scopes,
    accessToken: tokens.access_token,
    accessTokenExpiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
  });

  return tokens.access_token;
}

async function fetchJson<T>(url: string, accessToken: string) {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
  } catch (error) {
    throw new Error(
      `Google API network request failed for ${new URL(url).pathname}: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
  }

  if (!response.ok) {
    throw new Error(`Google API request failed with ${response.status}.`);
  }

  return (await response.json()) as T;
}

async function mapConcurrent<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
) {
  const results: R[] = [];

  for (let index = 0; index < items.length; index += concurrency) {
    results.push(
      ...(await Promise.all(
        items.slice(index, index + concurrency).map(worker),
      )),
    );
  }

  return results;
}

async function fetchGmailMessage(accessToken: string, messageId: string) {
  return await fetchJson<GmailMessage>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`,
    accessToken,
  );
}

function decodeBase64Url(data?: string) {
  if (!data) return "";
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString(
    "utf8",
  );
}

function stripHtml(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtmlEntities(text?: string) {
  if (!text) return text;
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function collectBodies(
  payload: GmailMessage["payload"],
  collected: { plain: string[]; html: string[] },
) {
  if (!payload) return collected;

  const decoded = decodeBase64Url(payload.body?.data);
  if (decoded && payload.mimeType === "text/plain") collected.plain.push(decoded);
  if (decoded && payload.mimeType === "text/html") collected.html.push(decoded);

  for (const part of payload.parts ?? []) {
    collectBodies(part, collected);
  }

  return collected;
}

function normalizedBody(message: GmailMessage) {
  const bodies = collectBodies(message.payload, { plain: [], html: [] });
  const body = bodies.plain.join("\n\n").trim() || stripHtml(bodies.html.join("\n"));
  return body.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

type GmailClassification =
  | {
      relevance: "relevant";
      confidence: number;
      reasons: string[];
      replyRequired: boolean;
    }
  | {
      relevance: "uncertain";
      confidence: number;
      reasons: string[];
      replyRequired: boolean;
    }
  | { relevance: "noise"; confidence: number; reasons: string[] };

function classifyGmailMessage(
  message: GmailMessage,
  ignoredSenders: Set<string>,
): GmailClassification {
  const subject = header(message, "Subject") ?? "";
  const from = header(message, "From") ?? "";
  const snippet = decodeHtmlEntities(message.snippet) ?? "";
  const signalText = `${subject}\n${snippet}`;
  const listHeaders = [
    header(message, "List-Unsubscribe"),
    header(message, "List-Id"),
    header(message, "Precedence"),
    header(message, "Auto-Submitted"),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const hasQuestion = /\?/.test(signalText);
  const directRequest =
    /\b(please|can you|could you|would you|will you|let me know|reply|respond|confirm|rsvp)\b/i.test(
      signalText,
    );
  const consequence =
    /\b(due|deadline|overdue|failed|declined|past due|cancell?ed|urgent|action required|security alert|appointment)\b/i.test(
      signalText,
    );
  const automatedSender =
    /\b(no[-_ ]?reply|do[-_ ]?not[-_ ]?reply|auto[-_ ]?confirm|notifications?|newsletter|marketing|updates?)\b/i.test(
      from,
    );
  const bulk =
    /\b(bulk|list|auto-generated|auto-replied)\b/.test(listHeaders) ||
    Boolean(header(message, "List-Unsubscribe")) ||
    Boolean(header(message, "List-Id"));
  const spamLike = (message.labelIds ?? []).some((label) =>
    ["SPAM", "CATEGORY_PROMOTIONS", "CATEGORY_UPDATES", "CATEGORY_SOCIAL"].includes(
      label,
    ),
  );
  const inInbox = (message.labelIds ?? []).includes("INBOX");
  const sentOnly =
    (message.labelIds ?? []).includes("SENT") &&
    !(message.labelIds ?? []).includes("INBOX");
  const routineNotification =
    /\b(order(?:ed)?|about to ship|shipped|tracking|daily digest|subscription (?:is )?confirmed|receipt|transaction|authorized|delivery|claim your free|loyalty program)\b/i.test(
      signalText,
    );
  const obviousSpam =
    /\b(claim your free|chosen to participate|answer for free|fantastic prize|limited time offer)\b/i.test(
      signalText,
    );
  const mailbox = parseMailbox(from);

  if (sentOnly) {
    return {
      relevance: "noise",
      confidence: 0.98,
      reasons: ["Sent-only message is not part of inbox triage."],
    };
  }

  if (
    mailbox &&
    ignoredSenders.has(mailbox.email.toLowerCase()) &&
    !consequence &&
    !hasQuestion &&
    !directRequest
  ) {
    return {
      relevance: "noise",
      confidence: 0.98,
      reasons: ["Matches a learned sender-level routine-mail filter."],
    };
  }

  if (!consequence && (routineNotification || obviousSpam)) {
    return {
      relevance: "noise",
      confidence: obviousSpam ? 0.99 : 0.92,
      reasons: ["Looks like a routine receipt, delivery update, digest, or promotion."],
    };
  }

  if (consequence) {
    return {
      relevance: "relevant",
      confidence: 0.9,
      reasons: ["Contains a deadline, risk, payment, account, or appointment signal."],
      replyRequired: inInbox && !bulk && !automatedSender && (hasQuestion || directRequest),
    };
  }

  if (inInbox && !bulk && !automatedSender && (hasQuestion || directRequest)) {
    return {
      relevance: "relevant",
      confidence: 0.92,
      reasons: ["Appears to contain a direct question or request."],
      replyRequired: true,
    };
  }

  if ((bulk || automatedSender) && spamLike) {
    return {
      relevance: "noise",
      confidence: 0.94,
      reasons: ["Looks like routine bulk, automated, or promotional email."],
    };
  }

  if (bulk || automatedSender) {
    return {
      relevance: "noise",
      confidence: 0.86,
      reasons: ["Looks like routine bulk or automated email without an action signal."],
    };
  }

  return {
    relevance: "uncertain",
    confidence: 0.55,
    reasons: ["No clear action signal or clear noise pattern was detected."],
    replyRequired: false,
  };
}

async function processGmailMessage(
  message: GmailMessage,
  ignoredSenders: Set<string>,
) {
  const classification = classifyGmailMessage(message, ignoredSenders);
  if (classification.relevance === "noise") {
    return { inspected: 1, stored: 0, discarded: 1, uncertain: 0, replyTasks: 0 };
  }

  const body =
    classification.relevance === "relevant" ? normalizedBody(message) : undefined;
  const mailbox = parseMailbox(header(message, "From"));
  const contactId = mailbox
    ? await createConvexClient().mutation(api.contacts.upsertEmail, {
        ...mailbox,
        occurredAt: message.internalDate ? Number.parseInt(message.internalDate, 10) : undefined,
      })
    : undefined;
  const sourceItemId = await createConvexClient().mutation(api.sourceItems.upsert, {
    provider: "gmail",
    providerId: message.id,
    sourceUrl: `https://mail.google.com/mail/u/0/#all/${message.threadId}`,
    title: header(message, "Subject") ?? "(No subject)",
    body,
    summary: decodeHtmlEntities(message.snippet),
    occurredAt: message.internalDate
      ? Number.parseInt(message.internalDate, 10)
      : undefined,
    relevance: classification.relevance,
    relevanceConfidence: classification.confidence,
    relevanceReasons: classification.reasons,
    contactIds: contactId ? [contactId] : undefined,
    metadata: {
      from: header(message, "From"),
      to: header(message, "To"),
      date: header(message, "Date"),
      threadId: message.threadId,
      labelIds: message.labelIds,
    },
  });

  if (classification.relevance === "uncertain") {
    await createConvexClient().mutation(api.suggestions.createSourceReviewIfMissing, {
      title: `Review email: ${header(message, "Subject") ?? "(No subject)"}`,
      body: decodeHtmlEntities(message.snippet),
      payload: {
        from: header(message, "From"),
        sourceUrl: `https://mail.google.com/mail/u/0/#all/${message.threadId}`,
        reasons: classification.reasons,
      },
      confidence: classification.confidence,
      sourceItemId,
    });
  }

  if (
    classification.relevance === "relevant" &&
    classification.replyRequired &&
    classification.confidence >= 0.9
  ) {
    await createConvexClient().mutation(api.tasks.createReplyIfMissing, {
      sourceItemId,
      title: `Reply: ${header(message, "Subject") ?? "(No subject)"}`,
      context: decodeHtmlEntities(message.snippet),
    });
  }

  return {
    inspected: 1,
    stored: 1,
    discarded: 0,
    uncertain: classification.relevance === "uncertain" ? 1 : 0,
    replyTasks:
      classification.relevance === "relevant" &&
      classification.replyRequired &&
      classification.confidence >= 0.9
        ? 1
        : 0,
  };
}

function summarizeGmailProcessing(
  results: Array<{
    inspected: number;
    stored: number;
    discarded: number;
    uncertain: number;
    replyTasks: number;
  }>,
) {
  return results.reduce(
    (total, result) => ({
      inspected: total.inspected + result.inspected,
      stored: total.stored + result.stored,
      discarded: total.discarded + result.discarded,
      uncertain: total.uncertain + result.uncertain,
      replyTasks: total.replyTasks + result.replyTasks,
    }),
    { inspected: 0, stored: 0, discarded: 0, uncertain: 0, replyTasks: 0 },
  );
}

async function hydratePromotedGmailMessages(accessToken: string) {
  const sourceItems = await createConvexClient().query(
    api.sourceItems.gmailNeedingBodyHydration,
    { limit: 25 },
  );
  const messages = await mapConcurrent(sourceItems, 10, (sourceItem) =>
    fetchGmailMessage(accessToken, sourceItem.providerId),
  );

  await mapConcurrent(messages, 10, async (message) => {
    await createConvexClient().mutation(api.sourceItems.upsert, {
      provider: "gmail",
      providerId: message.id,
      sourceUrl: `https://mail.google.com/mail/u/0/#all/${message.threadId}`,
      title: header(message, "Subject") ?? "(No subject)",
      body: normalizedBody(message),
      summary: decodeHtmlEntities(message.snippet),
      occurredAt: message.internalDate
        ? Number.parseInt(message.internalDate, 10)
        : undefined,
      relevance: "relevant",
      relevanceConfidence: 1,
      relevanceReasons: ["Promoted during manual review."],
      metadata: {
        from: header(message, "From"),
        to: header(message, "To"),
        date: header(message, "Date"),
        threadId: message.threadId,
        labelIds: message.labelIds,
        needsBodyHydration: false,
      },
    });
  });

  return messages.length;
}

async function syncGmailBackfill(accessToken: string, pageSize: number) {
  const { integrationSecret } = getGoogleEnv();
  const state = await createConvexClient().query(api.googleSync.getState, {
    integrationSecret,
  });
  const search = new URLSearchParams({
    maxResults: String(pageSize),
    includeSpamTrash: "true",
  });

  if (state?.gmailPageToken) {
    search.set("pageToken", state.gmailPageToken);
  }

  const list = await fetchJson<GmailList>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${search}`,
    accessToken,
  );
  const messages = await mapConcurrent(
    list.messages ?? [],
    20,
    ({ id }) => fetchGmailMessage(accessToken, id),
  );

  const ignoredSenders = await getIgnoredSenders();
  const processing = summarizeGmailProcessing(
    await mapConcurrent(messages, 10, (message) => processGmailMessage(message, ignoredSenders)),
  );
  await createConvexClient().mutation(api.googleSync.updateState, {
    integrationSecret,
    gmailBackfillComplete: !list.nextPageToken,
    gmailPageToken: list.nextPageToken ?? null,
    gmailHistoryId: state?.gmailHistoryId ?? messages[0]?.historyId,
  });

  return {
    ...processing,
    phase: list.nextPageToken ? "backfill" : "backfill_complete",
    complete: !list.nextPageToken,
  };
}

async function syncGmailIncremental(accessToken: string, historyId: string) {
  const { integrationSecret } = getGoogleEnv();
  let pageToken: string | undefined;
  let latestHistoryId = historyId;
  const messageIds = new Set<string>();

  do {
    const search = new URLSearchParams({ startHistoryId: historyId });
    if (pageToken) {
      search.set("pageToken", pageToken);
    }

    const response = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/history?${search}`,
      { headers: { authorization: `Bearer ${accessToken}` } },
    );

    if (response.status === 404) {
      await createConvexClient().mutation(api.googleSync.updateState, {
        integrationSecret,
        gmailBackfillComplete: false,
        gmailPageToken: null,
      });
      return await syncGmailBackfill(accessToken, 100);
    }

    if (!response.ok) {
      throw new Error(`Google API request failed with ${response.status}.`);
    }

    const page = (await response.json()) as GmailHistory;
    for (const record of page.history ?? []) {
      for (const added of record.messagesAdded ?? []) {
        messageIds.add(added.message.id);
      }
    }
    latestHistoryId = page.historyId ?? latestHistoryId;
    pageToken = page.nextPageToken;
  } while (pageToken);

  const messages = await mapConcurrent(
    [...messageIds],
    20,
    (id) => fetchGmailMessage(accessToken, id),
  );
  const ignoredSenders = await getIgnoredSenders();
  const processing = summarizeGmailProcessing(
    await mapConcurrent(messages, 10, (message) => processGmailMessage(message, ignoredSenders)),
  );
  await createConvexClient().mutation(api.googleSync.updateState, {
    integrationSecret,
    gmailHistoryId: latestHistoryId,
  });

  return { ...processing, phase: "incremental", complete: true };
}

async function getIgnoredSenders() {
  const rules = await createConvexClient().query(api.learnedRules.listActive, {});
  return new Set(
    rules
      .filter((rule) => rule.kind === "sender_filter" && rule.action?.discardRoutineMail)
      .map((rule) => String(rule.condition?.sender ?? "").toLowerCase())
      .filter(Boolean),
  );
}

async function syncGmail(accessToken: string, pageSize: number) {
  const { integrationSecret } = getGoogleEnv();
  const state = await createConvexClient().query(api.googleSync.getState, {
    integrationSecret,
  });

  const hydrated = await hydratePromotedGmailMessages(accessToken);
  const result =
    !state?.gmailBackfillComplete || !state.gmailHistoryId
      ? await syncGmailBackfill(accessToken, pageSize)
      : await syncGmailIncremental(accessToken, state.gmailHistoryId);

  return { ...result, hydrated };
}

async function discoverCalendars(accessToken: string) {
  const { integrationSecret } = getGoogleEnv();
  let pageToken: string | undefined;
  let imported = 0;

  do {
    const search = new URLSearchParams({
      maxResults: "250",
      minAccessRole: "reader",
    });
    if (pageToken) {
      search.set("pageToken", pageToken);
    }
    const page = await fetchJson<CalendarList>(
      `https://www.googleapis.com/calendar/v3/users/me/calendarList?${search}`,
      accessToken,
    );

    for (const calendar of page.items ?? []) {
      await createConvexClient().mutation(api.googleSync.upsertCalendar, {
        integrationSecret,
        calendarId: calendar.id,
        title: calendar.summary ?? "(Untitled calendar)",
        accessRole: calendar.accessRole,
        primary: calendar.primary,
        selected: calendar.selected,
      });
      imported += 1;
    }

    pageToken = page.nextPageToken;
  } while (pageToken);

  await createConvexClient().mutation(api.googleSync.updateState, {
    integrationSecret,
    calendarDiscoveryComplete: true,
    calendarListPageToken: null,
  });

  return imported;
}

async function syncCalendarEventsPage(
  accessToken: string,
  calendar: {
    calendarId: string;
    title: string;
    eventsBackfillComplete: boolean;
    eventsPageToken?: string;
    syncToken?: string;
  },
  pageSize: number,
) {
  const { integrationSecret } = getGoogleEnv();
  const search = new URLSearchParams({
    maxResults: String(pageSize),
    showDeleted: "true",
  });
  if (calendar.eventsPageToken) {
    search.set("pageToken", calendar.eventsPageToken);
  } else if (calendar.eventsBackfillComplete && calendar.syncToken) {
    search.set("syncToken", calendar.syncToken);
  }
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.calendarId)}/events?${search}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
  } catch (error) {
    throw new Error(
      `Google Calendar network request failed for ${calendar.calendarId}: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
  }

  if (response.status === 410) {
    await createConvexClient().mutation(api.googleSync.updateCalendarProgress, {
      integrationSecret,
      calendarId: calendar.calendarId,
      eventsBackfillComplete: false,
      eventsPageToken: null,
      syncToken: null,
    });
    return await syncCalendarEventsPage(
      accessToken,
      {
        ...calendar,
        eventsBackfillComplete: false,
        eventsPageToken: undefined,
        syncToken: undefined,
      },
      pageSize,
    );
  }

  if (!response.ok) {
    throw new Error(`Google API request failed with ${response.status}.`);
  }

  const events = (await response.json()) as CalendarEvents;

  for (const event of events.items ?? []) {
    const start = event.start?.dateTime ?? event.start?.date;
    const occurredAt = start ? Date.parse(start) : undefined;
    const recurringEventId = event.recurringEventId
      ? await createConvexClient().mutation(api.recurringEvents.upsert, {
          providerId: event.recurringEventId,
          calendarId: calendar.calendarId,
          title: event.summary ?? "(Untitled event)",
          recurrenceRules: event.recurrence,
          occurredAt,
        })
      : undefined;
    await createConvexClient().mutation(api.sourceItems.upsert, {
      provider: "google_calendar",
      providerId: `${calendar.calendarId}:${event.id}`,
      sourceUrl: event.htmlLink,
      title: event.summary ?? "(Untitled event)",
      body: event.description,
      occurredAt,
      recurringEventId,
      metadata: {
        calendarId: calendar.calendarId,
        calendarTitle: calendar.title,
        status: event.status,
        start: event.start,
        end: event.end,
        attendees: event.attendees,
        location: event.location,
      },
    });
  }

  await createConvexClient().mutation(api.googleSync.updateCalendarProgress, {
    integrationSecret,
    calendarId: calendar.calendarId,
    eventsBackfillComplete:
      calendar.eventsBackfillComplete || !events.nextPageToken,
    eventsPageToken: events.nextPageToken ?? null,
    syncToken: events.nextSyncToken ?? calendar.syncToken,
  });

  return events.items?.length ?? 0;
}

async function syncCalendars(
  accessToken: string,
  connection: GoogleConnection,
  pageSize: number,
  maxPages: number,
) {
  if (!connection.scopes.includes(calendarListScope)) {
    return {
      imported: 0,
      discoveredCalendars: 0,
      complete: false,
      reconnectRequired: true,
    };
  }

  const { integrationSecret } = getGoogleEnv();
  const state = await createConvexClient().query(api.googleSync.getState, {
    integrationSecret,
  });
  const discoveredCalendars = state?.calendarDiscoveryComplete
    ? 0
    : await discoverCalendars(accessToken);
  const calendars = await createConvexClient().query(
    api.googleSync.listCalendars,
    { integrationSecret },
  );
  let imported = 0;
  let pages = 0;

  const pendingBackfill = calendars.filter(
    (calendar) => !calendar.eventsBackfillComplete || calendar.eventsPageToken,
  );
  const calendarsToSync = pendingBackfill.length ? pendingBackfill : calendars;

  for (const calendar of calendarsToSync) {
    if (pages >= maxPages) break;
    imported += await syncCalendarEventsPage(accessToken, calendar, pageSize);
    pages += 1;
  }

  return {
    imported,
    discoveredCalendars,
    complete: pendingBackfill.length === 0,
    reconnectRequired: false,
  };
}

export async function syncGoogleSources({
  gmailPageSize = 100,
  calendarPageSize = 100,
  maxCalendarPages = 5,
}: {
  gmailPageSize?: number;
  calendarPageSize?: number;
  maxCalendarPages?: number;
}) {
  const connection = await getGoogleConnection();
  const accessToken = await refreshAccessToken(connection);
  const [gmail, calendar] = await Promise.all([
    syncGmail(accessToken, gmailPageSize),
    syncCalendars(
      accessToken,
      connection,
      calendarPageSize,
      maxCalendarPages,
    ),
  ]);

  return { gmail, calendar };
}

function encodeMimeMessage({
  to, subject, body, cc,
}: { to: string; subject: string; body: string; cc?: string }) {
  const headers = [
    `To: ${to}`,
    ...(cc ? [`Cc: ${cc}`] : []),
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
  ];
  return Buffer.from(`${headers.join("\r\n")}\r\n\r\n${body}`, "utf8")
    .toString("base64url");
}

export async function createGmailDraft({
  to, cc, subject, body,
}: { to: string; cc?: string; subject: string; body: string }) {
  const connection = await getGoogleConnection();
  if (!connection.scopes.includes(gmailComposeScope)) {
    return { reconnectRequired: true };
  }
  const accessToken = await refreshAccessToken(connection);
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/drafts", {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ message: { raw: encodeMimeMessage({ to, cc, subject, body }) } }),
  });
  if (!response.ok) throw new Error(`Gmail draft creation failed with ${response.status}.`);
  const draft = await response.json() as { id: string; message?: { id?: string; threadId?: string } };
  return { reconnectRequired: false, draftId: draft.id, messageId: draft.message?.id, threadId: draft.message?.threadId };
}
