import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const API_PATH = '/api/workbench-data';
const NETWORK_INFO_PATH = '/api/network-info';
const MAX_POMO_LOGS = 500;
const MAX_AI_MESSAGES = 50;
const MAX_AI_AUDIT = 100;

const LAN_ENABLED =
  process.env.ATELIER_LAN === '1' ||
  process.argv.includes('--host=0.0.0.0') ||
  process.argv.some((arg, i, arr) => arg === '--host' && (arr[i + 1] === '0.0.0.0' || arr[i + 1] === 'true'));

interface Identifiable {
  id: string;
  [key: string]: unknown;
}

interface DiskStoreDoc {
  schemaVersion: number;
  rev: number;
  tasks: Identifiable[];
  events: Identifiable[];
  pomo?: Record<string, unknown>;
  pomoLogs: Identifiable[];
  memo: string;
  aiMessages: Identifiable[];
  aiAudit: Identifiable[];
  settings?: Record<string, unknown>;
  [key: string]: unknown;
}

function isLoopbackHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

function isPrivateLanHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h.endsWith('.local')) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function isPermittedHostname(hostname: string): boolean {
  return isLoopbackHostname(hostname) || (LAN_ENABLED && isPrivateLanHostname(hostname));
}

function getLanUrls(port: number): string[] {
  const nets = os.networkInterfaces();
  const urls: string[] = [];
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal && isPrivateLanHostname(info.address)) {
        urls.push(`http://${info.address}:${port}`);
      }
    }
  }
  return Array.from(new Set(urls));
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // Direct local clients like curl omit Origin
  try {
    const parsed = new URL(origin);
    return isPermittedHostname(parsed.hostname);
  } catch {
    return false;
  }
}

function isAllowedHost(host: string | undefined): boolean {
  if (!host) return true;
  try {
    const parsed = new URL(`http://${host}`);
    return isPermittedHostname(parsed.hostname);
  } catch {
    return false;
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown, extraHeaders?: Record<string, string>) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  }
  res.end(body);
}

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Upsert items by `id`, keeping any disk items absent from `incoming`,
 * and explicitly deleting any IDs listed in `removeIds`.
 */
function mergeEntities(
  existing: Identifiable[],
  incoming: unknown,
  removeIds: unknown,
  prependNew: boolean,
): Identifiable[] {
  const removeSet = new Set<string>(
    Array.isArray(removeIds) ? removeIds.filter((x): x is string => typeof x === 'string') : [],
  );

  const byId = new Map<string, Identifiable>();
  const existingOrder: string[] = [];

  for (const item of existing) {
    if (!isPlainObject(item) || typeof item.id !== 'string') continue;
    if (removeSet.has(item.id)) continue;
    byId.set(item.id, item as Identifiable);
    existingOrder.push(item.id);
  }

  const newIds: string[] = [];
  if (Array.isArray(incoming)) {
    for (const raw of incoming) {
      if (!isPlainObject(raw) || typeof raw.id !== 'string') continue;
      if (removeSet.has(raw.id)) continue;
      if (!byId.has(raw.id)) newIds.push(raw.id);
      byId.set(raw.id, raw as Identifiable);
    }
  }

  const orderedIds = prependNew ? [...newIds, ...existingOrder] : [...existingOrder, ...newIds];
  return orderedIds.map((id) => byId.get(id)!).filter(Boolean);
}

/**
 * Append/upsert log entries by `id` while preserving a fixed cap.
 */
function mergeCappedLog(
  existing: Identifiable[],
  incoming: unknown,
  cap: number,
  newestFirst: boolean,
): Identifiable[] {
  const byId = new Map<string, Identifiable>();
  const existingOrder: string[] = [];

  for (const item of existing) {
    if (!isPlainObject(item) || typeof item.id !== 'string') continue;
    byId.set(item.id, item as Identifiable);
    existingOrder.push(item.id);
  }

  const addedIds: string[] = [];
  if (Array.isArray(incoming)) {
    for (const raw of incoming) {
      if (!isPlainObject(raw) || typeof raw.id !== 'string') continue;
      if (!byId.has(raw.id)) addedIds.push(raw.id);
      byId.set(raw.id, raw as Identifiable);
    }
  }

  const orderedIds = newestFirst ? [...addedIds, ...existingOrder] : [...existingOrder, ...addedIds];
  const merged = orderedIds.map((id) => byId.get(id)!).filter(Boolean);
  return newestFirst ? merged.slice(0, cap) : merged.slice(-cap);
}

function emptyDoc(): DiskStoreDoc {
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

function workbenchDiskStorePlugin(): Plugin {
  const dataDir = path.resolve(__dirname, 'data');
  const dataFile = path.join(dataDir, 'workbench.json');
  const tmpFile = path.join(dataDir, 'workbench.json.tmp');
  const bakFile = path.join(dataDir, 'workbench.json.bak');

  let lastSeenRev = 0;
  let lastSeenRaw: string | null = null;

  function loadDiskSnapshot(): { exists: boolean; raw: string; parsed: DiskStoreDoc | null; error?: string } {
    if (!fs.existsSync(dataFile)) {
      return { exists: false, raw: '', parsed: null };
    }
    const raw = fs.readFileSync(dataFile, 'utf8');
    if (!raw.trim()) {
      return { exists: false, raw: '', parsed: null };
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!isPlainObject(parsed)) {
        return { exists: true, raw, parsed: null, error: 'workbench.json root must be a JSON object' };
      }
      return { exists: true, raw, parsed: parsed as DiskStoreDoc };
    } catch (err) {
      return { exists: true, raw, parsed: null, error: err instanceof Error ? err.message : String(err) };
    }
  }

  return {
    name: 'workbench-disk-store',
    configureServer(server) {
      fs.mkdirSync(dataDir, { recursive: true });
      const initial = loadDiskSnapshot();
      if (initial.exists && initial.parsed) {
        const rev = typeof initial.parsed.rev === 'number' && Number.isFinite(initial.parsed.rev) ? initial.parsed.rev : 1;
        lastSeenRev = rev;
        lastSeenRaw = initial.raw;
      }
      console.log(`[workbench-data] canonical store: ${dataFile}`);

      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        if (pathname === NETWORK_INFO_PATH) {
          if (!isAllowedHost(req.headers.host) || !isAllowedOrigin(req.headers.origin)) {
            sendJson(res, 403, { ok: false, error: 'Origin not allowed' });
            return;
          }
          const addr = server.httpServer?.address();
          const port = typeof addr === 'object' && addr ? addr.port : 5173;
          sendJson(res, 200, {
            lanEnabled: LAN_ENABLED,
            port,
            urls: getLanUrls(port),
          });
          return;
        }
        if (pathname !== API_PATH) {
          next();
          return;
        }

        if (!isAllowedHost(req.headers.host) || !isAllowedOrigin(req.headers.origin)) {
          sendJson(res, 403, {
            ok: false,
            error: LAN_ENABLED
              ? 'Only localhost or private LAN origins are allowed'
              : 'Only localhost / 127.0.0.1 origin is allowed (enable LAN access to connect from other devices)',
          });
          return;
        }

        const method = (req.method ?? 'GET').toUpperCase();
        if (method !== 'GET' && method !== 'PUT') {
          sendJson(res, 405, { ok: false, error: 'Only GET and PUT are allowed' }, { Allow: 'GET, PUT' });
          return;
        }

        if (method === 'GET') {
          const snap = loadDiskSnapshot();
          if (!snap.exists) {
            sendJson(res, 200, { rev: 0, empty: true });
            return;
          }
          if (!snap.parsed) {
            sendJson(res, 500, { ok: false, error: `Failed to parse workbench.json: ${snap.error}` });
            return;
          }

          const diskRev = typeof snap.parsed.rev === 'number' && Number.isFinite(snap.parsed.rev) ? snap.parsed.rev : 0;
          let effectiveRev: number;
          if (lastSeenRaw !== null && snap.raw !== lastSeenRaw) {
            // File was modified externally on disk; bump effective rev so polling picks it up.
            effectiveRev = Math.max(diskRev, lastSeenRev + 1);
          } else {
            effectiveRev = Math.max(diskRev, lastSeenRev);
          }
          lastSeenRaw = snap.raw;
          lastSeenRev = effectiveRev;

          sendJson(res, 200, { ...snap.parsed, rev: effectiveRev });
          return;
        }

        // PUT /api/workbench-data
        let rawBody = '';
        try {
          rawBody = await readRequestBody(req);
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Failed to read request body' });
          return;
        }

        let body: Record<string, unknown>;
        try {
          const parsedBody = JSON.parse(rawBody) as unknown;
          if (!isPlainObject(parsedBody)) {
            sendJson(res, 400, { ok: false, error: 'Request body must be a JSON object' });
            return;
          }
          body = parsedBody;
        } catch (err) {
          sendJson(res, 400, {
            ok: false,
            error: `Malformed JSON: ${err instanceof Error ? err.message : String(err)}`,
          });
          return;
        }

        const snap = loadDiskSnapshot();
        const current: DiskStoreDoc = snap.exists && snap.parsed ? snap.parsed : emptyDoc();

        const existingTasks = Array.isArray(current.tasks) ? (current.tasks as Identifiable[]) : [];
        const existingEvents = Array.isArray(current.events) ? (current.events as Identifiable[]) : [];
        const existingPomoLogs = Array.isArray(current.pomoLogs) ? (current.pomoLogs as Identifiable[]) : [];
        const existingAiMessages = Array.isArray(current.aiMessages) ? (current.aiMessages as Identifiable[]) : [];
        const existingAiAudit = Array.isArray(current.aiAudit) ? (current.aiAudit as Identifiable[]) : [];

        const mergedTasks =
          'tasks' in body || 'removeTaskIds' in body
            ? mergeEntities(existingTasks, body.tasks, body.removeTaskIds, true)
            : existingTasks;

        const mergedEvents =
          'events' in body || 'removeEventIds' in body
            ? mergeEntities(existingEvents, body.events, body.removeEventIds, false)
            : existingEvents;

        const mergedMemo =
          'memo' in body && typeof body.memo === 'string'
            ? body.memo
            : typeof current.memo === 'string'
              ? current.memo
              : '';

        const mergedPomo = isPlainObject(body.pomo)
          ? { ...(isPlainObject(current.pomo) ? current.pomo : {}), ...body.pomo }
          : current.pomo;

        let mergedSettings = current.settings;
        if (isPlainObject(body.settings)) {
          const curSettings = isPlainObject(current.settings) ? current.settings : {};
          const curMusic = isPlainObject(curSettings.music) ? curSettings.music : {};
          const nextSettings: Record<string, unknown> = { ...curSettings, ...body.settings };
          if (isPlainObject(body.settings.music)) {
            nextSettings.music = { ...curMusic, ...body.settings.music };
          }
          mergedSettings = nextSettings;
        }

        const mergedPomoLogs = Array.isArray(body.pomoLogs)
          ? mergeCappedLog(existingPomoLogs, body.pomoLogs, MAX_POMO_LOGS, true)
          : existingPomoLogs;

        const mergedAiMessages =
          body.clearAiMessages === true
            ? []
            : Array.isArray(body.aiMessages)
              ? mergeCappedLog(existingAiMessages, body.aiMessages, MAX_AI_MESSAGES, false)
              : existingAiMessages;

        const mergedAiAudit = Array.isArray(body.aiAudit)
          ? mergeCappedLog(existingAiAudit, body.aiAudit, MAX_AI_AUDIT, true)
          : existingAiAudit;

        const diskRev = typeof current.rev === 'number' && Number.isFinite(current.rev) ? current.rev : 0;
        const nextRev = Math.max(diskRev, lastSeenRev) + 1;

        const nextDoc: DiskStoreDoc = {
          schemaVersion: 2,
          rev: nextRev,
          tasks: mergedTasks,
          events: mergedEvents,
          ...(mergedPomo ? { pomo: mergedPomo } : {}),
          pomoLogs: mergedPomoLogs,
          memo: mergedMemo,
          aiMessages: mergedAiMessages,
          aiAudit: mergedAiAudit,
          ...(mergedSettings ? { settings: mergedSettings } : {}),
        };

        try {
          fs.mkdirSync(dataDir, { recursive: true });
          if (fs.existsSync(dataFile)) {
            fs.copyFileSync(dataFile, bakFile);
          }
          const serialized = `${JSON.stringify(nextDoc, null, 2)}\n`;
          fs.writeFileSync(tmpFile, serialized, 'utf8');
          fs.renameSync(tmpFile, dataFile);
          lastSeenRev = nextRev;
          lastSeenRaw = serialized;
          sendJson(res, 200, { ok: true, rev: nextRev });
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: `Failed to write workbench.json: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), workbenchDiskStorePlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: LAN_ENABLED ? '0.0.0.0' : '127.0.0.1',
    port: 5173,
    strictPort: false,
    allowedHosts: LAN_ENABLED ? true : undefined,
    watch: {
      ignored: ['**/data/**'],
    },
  },
});
