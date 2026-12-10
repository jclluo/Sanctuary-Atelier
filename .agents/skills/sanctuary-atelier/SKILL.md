---
name: sanctuary-atelier
description: >-
  Manage tasks, calendar events, and archival memo entries in Sanctuary Atelier
  (both live via the local Vite HTTP API and offline via atomic writes to
  atelier/data/workbench.json). Use when the user asks an AI agent to list,
  add, schedule, update, reschedule, complete, or delete tasks or calendar
  events in Sanctuary Atelier.
---

# Sanctuary Atelier — Tasks & Calendar Skill

This skill teaches AI coding agents how to read and modify **Sanctuary Atelier** data safely — adding/updating/completing tasks, creating/rescheduling/deleting calendar events, and updating the archival memo — with automatic live UI sync when the app is running and atomic file fallback when it is closed.

## 1. Preferred Method: Bundled Zero-Dependency CLI

Use the bundled Node.js script (Node 18+, zero npm dependencies):

```bash
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs <command> [flags]
```

> If you installed this skill globally (for example under `~/.agents/skills/sanctuary-atelier/` or `~/.claude/skills/sanctuary-atelier/`), set `ATELIER_DATA_FILE=/path/to/sanctuary-atelier/atelier/data/workbench.json` (or pass `--file <path>`) for offline fallback, and optionally `ATELIER_URL=http://127.0.0.1:5173` (or `--url <url>`) if running on a custom port.

### How Transport Works Automatically

1. **Live API first**: Tries `GET` / `PUT http://127.0.0.1:5173/api/workbench-data`. Because Vite serves partial entity-level merges and bumps `rev`, changes appear in open browser tabs (and the Sanctuary wall mirror / HUD) within seconds.
2. **Offline atomic fallback**: If the local server is not running, reads `atelier/data/workbench.json`, saves a backup to `workbench.json.bak`, merges only the targeted entities by `id`, increments `rev`, and atomically replaces `workbench.json` via a `.tmp` file.

---

## 2. Task Commands

```bash
# List tasks (optional filters: --status todo|doing|done|archived, --due YYYY-MM-DD, --json)
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs list-tasks
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs list-tasks --status todo --json

# Add a task
# priority: 0 (none), 1 (low), 2 (medium), 3 (high)
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-task \
  --title "Review lecture slides" \
  --due 2026-12-12 \
  --priority 2 \
  --notes "Focus on Chapters 4-6"

# Update an existing task by ID (or unique title substring via --match)
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs update-task \
  --id "<task-id>" \
  --status doing \
  --priority 3 \
  --due 2026-12-11

# Mark a task done (sets status="done" and completedAt timestamp)
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs complete-task --id "<task-id>"
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs complete-task --match "Review lecture"

# Delete a task (ask user confirmation before deleting multiple items)
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs delete-task --id "<task-id>"
```

## 3. Calendar Event Commands

```bash
# List calendar events (optional date range --from / --to in YYYY-MM-DD)
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs list-events
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs list-events --from 2026-12-09 --to 2026-12-16 --json

# Add a timed event
# color: brass | vermilion | sage | abyss
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-event \
  --title "Design Review" \
  --date 2026-12-10 \
  --time 15:00 \
  --end-time 16:00 \
  --location "Room 204" \
  --color brass \
  --notes "Bring architecture notes"

# Add an all-day event (omit --time or pass --all-day)
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs add-event \
  --title "Paper Submission Deadline" \
  --date 2026-12-15 \
  --all-day \
  --color vermilion

# Reschedule or edit an event by ID (or --match)
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs update-event \
  --id "<event-id>" \
  --date 2026-12-11 \
  --time 14:30 \
  --end-time 15:30

# Delete an event
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs delete-event --id "<event-id>"
```

## 4. Archival Memo Commands

```bash
# Read current memo
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs get-memo

# Append or replace memo
node .agents/skills/sanctuary-atelier/scripts/atelier-cli.mjs set-memo --append --text "- Follow up on benchmark numbers"
```

---

## 5. Direct HTTP API & Schema Reference

If calling the local server directly without the CLI (`http://127.0.0.1:5173/api/workbench-data`):

- **`GET /api/workbench-data`** returns the full `WorkbenchData` JSON document (or `{ "rev": 0, "empty": true }` before first save).
- **`PUT /api/workbench-data`** performs **partial entity-level merges** by `id` — you do **not** need to resend untouched entities:
  - `tasks`: array of `Task` objects to upsert (new IDs are prepended; existing IDs are replaced in place).
  - `removeTaskIds`: array of task `id` strings to delete.
  - `events`: array of `CalEvent` objects to upsert (new IDs are appended; existing IDs are replaced in place).
  - `removeEventIds`: array of event `id` strings to delete.
  - `memo`: string replacing the archival memo.

### `Task` Object Schema (`atelier/src/types.ts`)

```json
{
  "id": "uuid-v4-string",
  "parentId": null,
  "title": "Finalize project README",
  "notes": "",
  "status": "todo",
  "priority": 2,
  "due": "2026-12-10",
  "sortOrder": 1000,
  "createdAt": 1765240000000,
  "updatedAt": 1765240000000,
  "completedAt": null,
  "version": 1
}
```

- `status`: `"todo" | "doing" | "done" | "archived"`
- `priority`: `0` (none) | `1` (low) | `2` (medium) | `3` (high)
- `due`: `"YYYY-MM-DD"` or `""`

### `CalEvent` Object Schema (`atelier/src/types.ts`)

```json
{
  "id": "uuid-v4-string",
  "title": "Team Sync",
  "notes": "",
  "date": "2026-12-10",
  "time": "15:00",
  "endTime": "16:00",
  "allDay": false,
  "location": "",
  "color": "brass",
  "src": "ai",
  "createdAt": 1765240000000,
  "version": 1
}
```

- `date`: `"YYYY-MM-DD"` (required)
- `time` / `endTime`: `"HH:MM"` 24-hour format, or `""` when `allDay: true`
- `color`: `"brass" | "vermilion" | "sage" | "abyss"`
- `src`: `"manual" | "ics" | "ai"`

## 6. Safety Rules for Agents

1. **Read before modifying**: Run `list-tasks` or `list-events` first to avoid duplicate entries and to confirm exact IDs before updating or deleting.
2. **Never overwrite `workbench.json` wholesale**: Always use `atelier-cli.mjs` or `PUT /api/workbench-data` partial payloads so Pomodoro logs, settings, and unrelated items remain intact.
3. **Confirm destructive bulk actions**: Ask the user before deleting multiple tasks/events or clearing the memo.
4. **Validate date/time strings**: Always pass ISO local dates (`YYYY-MM-DD`) and 24-hour times (`HH:MM`).
