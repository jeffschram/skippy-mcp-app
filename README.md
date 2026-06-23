# skippy-mcp-app
Skippy as an MCP and webapp

## Local Development

This is a pnpm monorepo with:

- `apps/web`: Next.js dashboard
- `apps/mcp`: standalone Next.js MCP server exposing `/api/mcp`
- `convex`: Convex schema and backend functions
- `packages/core`: shared TypeScript types
- `packages/mcp`: MCP handler, auth helper, and tool definitions

Install dependencies:

```bash
pnpm install
```

Run the web app:

```bash
pnpm dev
```

Run the MCP server:

```bash
pnpm dev:mcp
```

Run both app servers:

```bash
pnpm dev:all
```

Run Convex locally:

```bash
pnpm convex:dev
```

Run checks:

```bash
pnpm typecheck
pnpm build
```

## Environment

The MCP route supports bearer-token auth with:

```bash
SKIPPY_MCP_BEARER_TOKEN=replace-me
```

When the token is unset, MCP requests are allowed in local development only. Production requires a token.

Local defaults:

```txt
Web app:    http://localhost:3000
MCP server: http://localhost:3001/api/mcp
```

Google OAuth uses:

```bash
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/google/callback
GOOGLE_CONNECTION_SECRET=
```

Create a Google Cloud OAuth web client, enable the Gmail API and Google Calendar API, add yourself as a test user, and add this local redirect URI:

```txt
http://localhost:3000/api/google/callback
```

Generate `GOOGLE_CONNECTION_SECRET` locally and set the same value on the Convex dev deployment:

```bash
openssl rand -hex 32
pnpm exec convex env set GOOGLE_CONNECTION_SECRET replace-me
```

The web app only handles the browser OAuth callback. Gmail and Calendar reads run through the MCP tool:

```txt
sync_google_sources
```

The dashboard reads imported `sourceItems` from Convex and never reads Google APIs directly.
Gmail draft creation is available through MCP only after reconnecting Google
with the `gmail.compose` scope. Skippy can create drafts for review, but has no
tool that sends email.

Harness connectors can also read sources and save structured outcomes through
Skippy MCP. This is the preferred portable path for Codex, Claude Code, and
future connectors such as iMessage:

```bash
pnpm connector:prompt
```

Use the printed prompt in a harness that has source connectors and Skippy MCP
enabled. The harness reads sources, discards clear noise, and calls
`save_source_triage_result` for relevant or uncertain context.

Run a manual MCP sync from this repo:

```bash
pnpm sync:google
```

Override the MCP URL when needed:

```bash
SKIPPY_MCP_URL=http://localhost:3000/api/mcp pnpm sync:google
```

Import writing samples after adding Markdown files under
`writing-samples/professional` or `writing-samples/personal`:

```bash
pnpm import:writing-samples
```

Preview recent local iMessages without importing them:

```bash
pnpm preview:imessages
```

The sync is comprehensive and resumable. Initial runs page through all Gmail
messages, including spam and trash, discover every readable Google Calendar,
and page through each calendar's events. Re-run the command until backfill is
complete. Later runs use Gmail history IDs and Calendar sync tokens to import
changes incrementally.

The hourly sync automation is intentionally paused while the initial relevance
classifier is calibrated. Gmail sync now discards clear noise before Convex
storage, sends uncertain messages to the dashboard review queue, and stores
full normalized bodies for relevant messages. Use the dashboard cleanup panel
to remove legacy Gmail rows or reset Gmail triage data before a clean backfill.

If an existing Google connection predates calendar discovery support, click
`Connect Google` once more in the dashboard to grant the additional read-only
calendar-list scope.

Register the local MCP endpoint with Codex:

```bash
codex mcp add skippy \
  --url http://localhost:3001/api/mcp \
  --bearer-token-env-var SKIPPY_MCP_BEARER_TOKEN
```

Restart Codex after registration so new conversations can load the `skippy` MCP tools. The local MCP server must be running for the local endpoint:

```bash
pnpm dev:mcp
```

`apps/web/app/api/mcp` remains as a temporary compatibility route during local development, but deployments should treat `apps/web` and `apps/mcp` as separate apps.

## Frontend Styling

The dashboard uses plain CSS in `apps/web/app/globals.css`. Tailwind is intentionally not installed or configured.

## Docs

- [Dev spec](docs/DEV_SPEC.md)
- [Connector ingestion run](docs/CONNECTOR_INGESTION_RUN.md)
