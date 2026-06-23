#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

set -a
. ./.env.local
set +a

curl --fail --silent --show-error \
  --request POST \
  "${SKIPPY_MCP_URL:-http://localhost:3001/api/mcp}" \
  --header "Authorization: Bearer ${SKIPPY_MCP_BEARER_TOKEN}" \
  --header "content-type: application/json" \
  --header "accept: application/json, text/event-stream" \
  --data '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "sync_google_sources",
      "arguments": {
        "gmailPageSize": 100,
        "calendarPageSize": 100,
        "maxCalendarPages": 5
      }
    }
  }'
