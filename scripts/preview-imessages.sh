#!/usr/bin/env bash
set -euo pipefail

DB_PATH="${1:-$HOME/Library/Messages/chat.db}"
LIMIT="${2:-25}"

if [[ ! -r "$DB_PATH" ]]; then
  echo "Messages database is not readable at: $DB_PATH" >&2
  echo "Grant Full Disk Access to your terminal/Codex app or pass a readable chat.db copy." >&2
  exit 1
fi

sqlite3 -json "$DB_PATH" "
select
  message.ROWID as messageId,
  datetime(message.date / 1000000000 + strftime('%s', '2001-01-01'), 'unixepoch') as sentAt,
  handle.id as sender,
  message.is_from_me as isFromMe,
  message.text as text
from message
left join handle on handle.ROWID = message.handle_id
where message.text is not null
order by message.date desc
limit ${LIMIT};
"
