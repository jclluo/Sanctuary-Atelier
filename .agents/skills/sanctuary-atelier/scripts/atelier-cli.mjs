#!/usr/bin/env node
/**
 * Zero-dependency CLI for managing Sanctuary Atelier tasks, calendar events, and memo.
 * Prefers the live Vite API (http://127.0.0.1:5173/api/workbench-data) for instant UI sync,
 * and falls back to atomic read/merge/write on atelier/data/workbench.json when offline.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATA_FILE = path.resolve(__dirname, '../../../../atelier/data/workbench.json');
const DEFAULT_URL = process.env.ATELIER_URL || 'http://127.0.0.1:5173';
const API_PATH = '/api/workbench-data';

const VALID_STATUSES = new Set(['todo', 'doing', 'done', 'archived']);
const VALID_COLORS = new Set(['brass', 'vermilion', 'sage', 'abyss']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function die(msg) {
  process.stderr.write(`Error: ${msg}\n`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const cmd = args[0] || 'help';
  const flags = {};
  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq !== -1) {
      flags[a.slice(2, eq)] = a.slice(eq + 1);
    } else {
      const key = a.slice(2);
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return { cmd, flags };
}

function validateDate(value, label, allowEmpty = false) {
  if (value === '' && allowEmpty) return '';
  if (typeof value !== 'string' || !DATE_RE.test(value)) {
    die(`${label} must be in YYYY-MM-DD format (got "${value}")`);
  }
  return value;
}

function validateTime(value, label, allowEmpty = true) {
  if (value === '' && allowEmpty) return '';
  if (typeof value !== 'string' || !TIME_RE.test(value)) {
    die(`${label} must be in 24-hour HH:MM format (got "${value}")`);
  }
  return value;
}

function validatePriority(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 3) {
    die(`priority must be an integer between 0 and 3 (got "${value}")`);
  }
  return n;
}

function resolveDataFile(flags) {
  return path.resolve(
    typeof flags.file === 'string'
      ? flags.file
      : process.env.ATELIER_DATA_FILE || DEFAULT_DATA_FILE,
  );
}

function resolveBaseUrl(flags) {
  const raw = typeof flags.url === 'string' ? flags.url : DEFAULT_URL;
  return raw.replace(/\/+$/, '');
}

function emptyDoc() {
  return {
    schemaVersion: 2,
    rev: 0,
    tasks: [],
    events: [],
    pomoLogs: [],
    memo: '',
    aiMessages: [],
    aiAudit: [],
  };
}

function readDiskDoc(dataFile) {
  if (!fs.existsSync(dataFile)) return emptyDoc();
  const raw = fs.readFileSync(dataFile, 'utf8').trim();
  if (!raw) return emptyDoc();
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    die(`Malformed workbench.json at ${dataFile}`);
  }
  return {
    ...emptyDoc(),
    ...parsed,
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    events: Array.isArray(parsed.events) ? parsed.events : [],
    pomoLogs: Array.isArray(parsed.pomoLogs) ? parsed.pomoLogs : [],
    aiMessages: Array.isArray(parsed.aiMessages) ? parsed.aiMessages : [],
    aiAudit: Array.isArray(parsed.aiAudit) ? parsed.aiAudit : [],
    memo: typeof parsed.memo === 'string' ? parsed.memo : '',
  };
}

function mergeEntities(existing, incoming, removeIds, prependNew) {
  const removeSet = new Set(Array.isArray(removeIds) ? removeIds : []);
  const byId = new Map();
  const order = [];
  for (const item of existing) {
    if (!item || typeof item.id !== 'string' || removeSet.has(item.id)) continue;
    byId.set(item.id, item);
    order.push(item.id);
  }
  const newIds = [];
  if (Array.isArray(incoming)) {
    for (const item of incoming) {
      if (!item || typeof item.id !== 'string' || removeSet.has(item.id)) continue;
      if (!byId.has(item.id)) newIds.push(item.id);
      byId.set(item.id, item);
    }
  }
  const finalOrder = prependNew ? [...newIds, ...order] : [...order, ...newIds];
  return finalOrder.map((id) => byId.get(id)).filter(Boolean);
}

function writeDiskPatch(dataFile, patch) {
  const current = readDiskDoc(dataFile);
  const nextDoc = {
    ...current,
    schemaVersion: 2,
    rev: (typeof current.rev === 'number' && Number.isFinite(current.rev) ? current.rev : 0) + 1,
    tasks:
      'tasks' in patch || 'removeTaskIds' in patch
        ? mergeEntities(current.tasks, patch.tasks, patch.removeTaskIds, true)
        : current.tasks,
    events:
      'events' in patch || 'removeEventIds' in patch
        ? mergeEntities(current.events, patch.events, patch.removeEventIds, false)
        : current.events,
    memo: typeof patch.memo === 'string' ? patch.memo : current.memo,
  };

  const dir = path.dirname(dataFile);
  fs.mkdirSync(dir, { recursive: true });
  const bakFile = `${dataFile}.bak`;
  const tmpFile = `${dataFile}.tmp`;
  if (fs.existsSync(dataFile)) {
    fs.copyFileSync(dataFile, bakFile);
  }
  fs.writeFileSync(tmpFile, `${JSON.stringify(nextDoc, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpFile, dataFile);
  return { ok: true, rev: nextDoc.rev, mode: 'disk', path: dataFile };
}

async function fetchSnapshot(flags) {
  const dataFile = resolveDataFile(flags);
  if (!flags.offline) {
    const baseUrl = resolveBaseUrl(flags);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(`${baseUrl}${API_PATH}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = await res.json();
        const doc = json && json.empty ? emptyDoc() : { ...emptyDoc(), ...json };
        return { doc, mode: 'http', baseUrl, dataFile };
      }
    } catch {
      // Server not running — fall back to disk
    }
  }
  return { doc: readDiskDoc(dataFile), mode: 'disk', baseUrl: resolveBaseUrl(flags), dataFile };
}

async function applyPatch(ctx, patch) {
  if (ctx.mode === 'http') {
    const res = await fetch(`${ctx.baseUrl}${API_PATH}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const text = await res.text();
      die(`HTTP PUT failed (${res.status}): ${text}`);
    }
    const json = await res.json();
    return { ...json, mode: 'http', url: `${ctx.baseUrl}${API_PATH}` };
  }
  return writeDiskPatch(ctx.dataFile, patch);
}

function findSingleTarget(items, flags, kind) {
  if (typeof flags.id === 'string' && flags.id.trim()) {
    const found = items.find((x) => x.id === flags.id.trim());
    if (!found) die(`No ${kind} found with id "${flags.id}"`);
    return found;
  }
  if (typeof flags.match === 'string' && flags.match.trim()) {
    const needle = flags.match.trim().toLowerCase();
    const matches = items.filter((x) => String(x.title || '').toLowerCase().includes(needle));
    if (matches.length === 0) die(`No ${kind} matched "${flags.match}"`);
    if (matches.length > 1) {
      const list = matches.map((m) => `  - ${m.id}: ${m.title}`).join('\n');
      die(`Multiple ${kind}s matched "${flags.match}". Specify --id instead:\n${list}`);
    }
    return matches[0];
  }
  die(`Provide --id <id> or --match <title-substring> to identify the ${kind}`);
}

function printOut(data, asJson, humanLines) {
  if (asJson) {
    process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
  } else {
    process.stdout.write(`${humanLines.join('\n')}\n`);
  }
}

function showHelp() {
  process.stdout.write(`Sanctuary Atelier CLI — Tasks, Calendar & Memo

Usage:
  node atelier-cli.mjs <command> [options]

Commands:
  list-tasks     [--status todo|doing|done|archived] [--due YYYY-MM-DD] [--json]
  add-task       --title "..." [--due YYYY-MM-DD] [--priority 0..3] [--status todo|doing] [--notes "..."] [--parent-id <id>]
  update-task    (--id <id> | --match "...") [--title ...] [--status ...] [--priority 0..3] [--due YYYY-MM-DD|""] [--notes ...]
  complete-task  (--id <id> | --match "...")
  delete-task    (--id <id> | --match "...")

  list-events    [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--json]
  add-event      --title "..." --date YYYY-MM-DD [--time HH:MM] [--end-time HH:MM] [--all-day] [--location "..."] [--notes "..."] [--color brass|vermilion|sage|abyss]
  update-event   (--id <id> | --match "...") [--title ...] [--date YYYY-MM-DD] [--time HH:MM|""] [--end-time HH:MM|""] [--all-day] [--location ...] [--notes ...] [--color ...]
  delete-event   (--id <id> | --match "...")

  get-memo       [--json]
  set-memo       --text "..." [--append]

Global options:
  --url <http://127.0.0.1:5173>   Override running Atelier URL (or env ATELIER_URL)
  --file <path/to/workbench.json> Override offline disk file (or env ATELIER_DATA_FILE)
  --offline                       Skip HTTP check and write directly to disk
  --json                          Output structured JSON
`);
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv);
  const asJson = Boolean(flags.json);

  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    showHelp();
    return;
  }

  const ctx = await fetchSnapshot(flags);
  const { doc } = ctx;

  if (cmd === 'list-tasks') {
    let items = [...doc.tasks];
    if (typeof flags.status === 'string') {
      if (!VALID_STATUSES.has(flags.status)) die(`Invalid status "${flags.status}"`);
      items = items.filter((t) => t.status === flags.status);
    }
    if (typeof flags.due === 'string') {
      validateDate(flags.due, 'due', false);
      items = items.filter((t) => t.due === flags.due);
    }
    items.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const lines =
      items.length === 0
        ? [`No tasks (${ctx.mode}).`]
        : items.map(
            (t) =>
              `[${t.status}] (P${t.priority ?? 0}${t.due ? ` · due ${t.due}` : ''}) ${t.title}  [id: ${t.id}]`,
          );
    printOut({ mode: ctx.mode, count: items.length, tasks: items }, asJson, lines);
    return;
  }

  if (cmd === 'add-task') {
    if (typeof flags.title !== 'string' || !flags.title.trim()) {
      die('--title is required');
    }
    const status = typeof flags.status === 'string' ? flags.status : 'todo';
    if (!VALID_STATUSES.has(status)) die(`Invalid status "${status}"`);
    const priority = flags.priority !== undefined ? validatePriority(flags.priority) : 0;
    const due = typeof flags.due === 'string' ? validateDate(flags.due, 'due', true) : '';
    const minSort = doc.tasks.reduce((m, t) => Math.min(m, Number(t.sortOrder ?? 1000)), 1000);
    const now = Date.now();
    const task = {
      id: crypto.randomUUID(),
      parentId: typeof flags['parent-id'] === 'string' ? flags['parent-id'] : null,
      title: flags.title.trim(),
      notes: typeof flags.notes === 'string' ? flags.notes : '',
      status,
      priority,
      due,
      sortOrder: minSort - 1000,
      createdAt: now,
      updatedAt: now,
      completedAt: status === 'done' ? now : null,
      version: 1,
    };
    const res = await applyPatch(ctx, { tasks: [task] });
    printOut(
      { ...res, task },
      asJson,
      [`Added task "${task.title}" (id: ${task.id}, rev: ${res.rev}, via ${res.mode})`],
    );
    return;
  }

  if (cmd === 'update-task' || cmd === 'complete-task') {
    const target = findSingleTarget(doc.tasks, flags, 'task');
    const now = Date.now();
    const next = { ...target, updatedAt: now, version: (Number(target.version) || 1) + 1 };

    if (cmd === 'complete-task') {
      next.status = 'done';
      next.completedAt = now;
    } else {
      if (typeof flags.title === 'string' && flags.title.trim()) next.title = flags.title.trim();
      if (typeof flags.notes === 'string') next.notes = flags.notes;
      if (typeof flags.status === 'string') {
        if (!VALID_STATUSES.has(flags.status)) die(`Invalid status "${flags.status}"`);
        next.status = flags.status;
        next.completedAt = flags.status === 'done' ? target.completedAt || now : null;
      }
      if (flags.priority !== undefined) next.priority = validatePriority(flags.priority);
      if (typeof flags.due === 'string') next.due = validateDate(flags.due, 'due', true);
    }

    const res = await applyPatch(ctx, { tasks: [next] });
    printOut(
      { ...res, task: next },
      asJson,
      [`Updated task "${next.title}" [${next.status}] (id: ${next.id}, rev: ${res.rev}, via ${res.mode})`],
    );
    return;
  }

  if (cmd === 'delete-task') {
    const target = findSingleTarget(doc.tasks, flags, 'task');
    const res = await applyPatch(ctx, { removeTaskIds: [target.id] });
    printOut(
      { ...res, deletedTaskId: target.id },
      asJson,
      [`Deleted task "${target.title}" (id: ${target.id}, rev: ${res.rev}, via ${res.mode})`],
    );
    return;
  }

  if (cmd === 'list-events') {
    let items = [...doc.events];
    if (typeof flags.from === 'string') {
      validateDate(flags.from, 'from', false);
      items = items.filter((e) => String(e.date || '') >= flags.from);
    }
    if (typeof flags.to === 'string') {
      validateDate(flags.to, 'to', false);
      items = items.filter((e) => String(e.date || '') <= flags.to);
    }
    items.sort((a, b) =>
      `${a.date || ''} ${a.time || '00:00'}`.localeCompare(`${b.date || ''} ${b.time || '00:00'}`),
    );
    const lines =
      items.length === 0
        ? [`No events (${ctx.mode}).`]
        : items.map((e) => {
            const when = e.allDay || !e.time ? `${e.date} (all-day)` : `${e.date} ${e.time}${e.endTime ? `-${e.endTime}` : ''}`;
            const loc = e.location ? ` @ ${e.location}` : '';
            return `${when} [${e.color || 'brass'}] ${e.title}${loc}  [id: ${e.id}]`;
          });
    printOut({ mode: ctx.mode, count: items.length, events: items }, asJson, lines);
    return;
  }

  if (cmd === 'add-event') {
    if (typeof flags.title !== 'string' || !flags.title.trim()) die('--title is required');
    if (typeof flags.date !== 'string') die('--date YYYY-MM-DD is required');
    const date = validateDate(flags.date, 'date', false);
    const allDayFlag = flags['all-day'] === true || flags['all-day'] === 'true';
    const time = allDayFlag ? '' : typeof flags.time === 'string' ? validateTime(flags.time, 'time', true) : '';
    const endTime = allDayFlag
      ? ''
      : typeof flags['end-time'] === 'string'
        ? validateTime(flags['end-time'], 'end-time', true)
        : '';
    const allDay = allDayFlag || time === '';
    const color = typeof flags.color === 'string' ? flags.color : 'brass';
    if (!VALID_COLORS.has(color)) die(`Invalid color "${color}" (use brass|vermilion|sage|abyss)`);

    const event = {
      id: crypto.randomUUID(),
      title: flags.title.trim(),
      notes: typeof flags.notes === 'string' ? flags.notes : '',
      date,
      time,
      endTime,
      allDay,
      location: typeof flags.location === 'string' ? flags.location : '',
      color,
      src: 'ai',
      createdAt: Date.now(),
      version: 1,
    };
    const res = await applyPatch(ctx, { events: [event] });
    printOut(
      { ...res, event },
      asJson,
      [`Added event "${event.title}" on ${event.date}${event.time ? ` ${event.time}` : ' (all-day)'} (id: ${event.id}, rev: ${res.rev}, via ${res.mode})`],
    );
    return;
  }

  if (cmd === 'update-event') {
    const target = findSingleTarget(doc.events, flags, 'event');
    const next = { ...target, version: (Number(target.version) || 1) + 1 };
    if (typeof flags.title === 'string' && flags.title.trim()) next.title = flags.title.trim();
    if (typeof flags.notes === 'string') next.notes = flags.notes;
    if (typeof flags.location === 'string') next.location = flags.location;
    if (typeof flags.date === 'string') next.date = validateDate(flags.date, 'date', false);
    if (flags['all-day'] === true || flags['all-day'] === 'true') {
      next.allDay = true;
      next.time = '';
      next.endTime = '';
    } else {
      if (typeof flags.time === 'string') {
        const oldTime = target.time;
        const oldEnd = target.endTime;
        next.time = validateTime(flags.time, 'time', true);
        next.allDay = next.time === '';
        if (next.allDay) {
          next.endTime = '';
        } else if (typeof flags['end-time'] !== 'string' && oldTime && oldEnd && TIME_RE.test(oldTime) && TIME_RE.test(oldEnd)) {
          const toMin = (hhmm) => {
            const [h, m] = hhmm.split(':').map(Number);
            return h * 60 + m;
          };
          const dur = toMin(oldEnd) - toMin(oldTime);
          if (dur > 0) {
            const newEndMin = Math.min(23 * 60 + 59, toMin(next.time) + dur);
            next.endTime = `${String(Math.floor(newEndMin / 60)).padStart(2, '0')}:${String(newEndMin % 60).padStart(2, '0')}`;
          }
        }
      }
      if (typeof flags['end-time'] === 'string') {
        next.endTime = validateTime(flags['end-time'], 'end-time', true);
      }
    }
    if (typeof flags.color === 'string') {
      if (!VALID_COLORS.has(flags.color)) die(`Invalid color "${flags.color}"`);
      next.color = flags.color;
    }
    const res = await applyPatch(ctx, { events: [next] });
    printOut(
      { ...res, event: next },
      asJson,
      [`Updated event "${next.title}" on ${next.date}${next.time ? ` ${next.time}` : ' (all-day)'} (id: ${next.id}, rev: ${res.rev}, via ${res.mode})`],
    );
    return;
  }

  if (cmd === 'delete-event') {
    const target = findSingleTarget(doc.events, flags, 'event');
    const res = await applyPatch(ctx, { removeEventIds: [target.id] });
    printOut(
      { ...res, deletedEventId: target.id },
      asJson,
      [`Deleted event "${target.title}" (id: ${target.id}, rev: ${res.rev}, via ${res.mode})`],
    );
    return;
  }

  if (cmd === 'get-memo') {
    printOut({ mode: ctx.mode, memo: doc.memo }, asJson, [doc.memo || '(empty memo)']);
    return;
  }

  if (cmd === 'set-memo') {
    if (typeof flags.text !== 'string') die('--text is required');
    const nextMemo = flags.append && doc.memo ? `${doc.memo}\n${flags.text}` : flags.text;
    const res = await applyPatch(ctx, { memo: nextMemo });
    printOut(
      { ...res, length: nextMemo.length },
      asJson,
      [`Updated memo (${nextMemo.length} chars, rev: ${res.rev}, via ${res.mode})`],
    );
    return;
  }

  die(`Unknown command "${cmd}". Run with --help to see available commands.`);
}

main().catch((err) => die(err instanceof Error ? err.message : String(err)));
