import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const API_PATH = '/api/workbench-data';
const NETWORK_INFO_PATH = '/api/network-info';
const AI_PROXY_PATH = '/api/ai-proxy';
const AI_SECRETS_PATH = '/api/ai-secrets';
const MAX_POMO_LOGS = 500;
const MAX_AI_MESSAGES = 50;
const MAX_AI_AUDIT = 100;
const MAX_REQUEST_BODY_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DAILY_BACKUPS = 14;

const BUILTIN_AI_BASE_URLS = [
  'https://api.openai.com/v1',
  'https://api.deepseek.com/v1',
  'https://openrouter.ai/api/v1',
  'https://api.anthropic.com/v1',
  'https://generativelanguage.googleapis.com/v1beta',
];

const SESSION_TOKEN = crypto.randomBytes(24).toString('hex');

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

function isBlockedUpstreamHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (isLoopbackHostname(h) || isPrivateLanHostname(h)) return true;
  if (h === '0.0.0.0' || h === '::' || h.endsWith('.internal') || h.endsWith('.localhost')) return true;
  if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a === 0 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }
  return false;
}

function matchesAllowedBaseUrl(target: URL, allowedBases: string[]): boolean {
  if (target.username || target.password) return false;
  if (target.protocol !== 'https:' && target.protocol !== 'http:') return false;
  if (isBlockedUpstreamHost(target.hostname)) return false;

  for (const rawBase of allowedBases) {
    const trimmed = rawBase.trim();
    if (!trimmed) continue;
    let base: URL;
    try {
      base = new URL(trimmed);
    } catch {
      continue;
    }
    if (base.protocol !== 'https:' && base.protocol !== 'http:') continue;
    if (isBlockedUpstreamHost(base.hostname)) continue;
    if (target.origin !== base.origin) continue;
    const basePath = base.pathname.replace(/\/+$/, '');
    const targetPath = target.pathname;
    if (targetPath === basePath || targetPath.startsWith(`${basePath}/`)) {
      return true;
    }
  }
  return false;
}

function formatLocalDayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatSafeTimestamp(d = new Date()): string {
  return d.toISOString().replace(/[:.]/g, '-');
}

class PayloadTooLargeError extends Error {
  constructor(limitBytes: number) {
    super(`Request body exceeds ${Math.round(limitBytes / (1024 * 1024))} MB limit`);
    this.name = 'PayloadTooLargeError';
  }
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

function readRequestBody(req: IncomingMessage, maxBytes = MAX_REQUEST_BODY_BYTES): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let rejected = false;
    req.on('data', (chunk: Buffer) => {
      if (rejected) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        rejected = true;
        req.pause();
        reject(new PayloadTooLargeError(maxBytes));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!rejected) resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', (err) => {
      if (!rejected) reject(err);
    });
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
  const dataDir = process.env.ATELIER_DATA_DIR
    ? path.resolve(process.env.ATELIER_DATA_DIR)
    : path.resolve(__dirname, 'data');
  const dataFile = path.join(dataDir, 'workbench.json');
  const tmpFile = path.join(dataDir, 'workbench.json.tmp');
  const backupsDir = path.join(dataDir, 'backups');
  const secretsFile = path.join(dataDir, 'secrets.json');
  const secretsTmpFile = path.join(dataDir, 'secrets.json.tmp');

  let lastSeenRev = 0;
  let lastSeenRaw: string | null = null;
  let quarantinedCorruptFile: string | null = null;

  function loadSecretsFromFile(): { aiApiKey: string } {
    try {
      if (!fs.existsSync(secretsFile)) return { aiApiKey: '' };
      const raw = fs.readFileSync(secretsFile, 'utf8');
      if (!raw.trim()) return { aiApiKey: '' };
      const parsed = JSON.parse(raw) as unknown;
      if (isPlainObject(parsed) && typeof parsed.aiApiKey === 'string') {
        return { aiApiKey: parsed.aiApiKey.trim() };
      }
    } catch {
      // ignore malformed secrets file and treat as unset
    }
    return { aiApiKey: '' };
  }

  function saveSecretsToFile(aiApiKey: string): void {
    fs.mkdirSync(dataDir, { recursive: true });
    const serialized = `${JSON.stringify({ aiApiKey: aiApiKey.trim() }, null, 2)}\n`;
    fs.writeFileSync(secretsTmpFile, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(secretsTmpFile, secretsFile);
  }

  function resolveServerAiApiKey(provider?: string): { key: string; source: 'file' | 'env' | 'none' } {
    const fileKey = loadSecretsFromFile().aiApiKey;
    if (fileKey) return { key: fileKey, source: 'file' };
    const envCandidates: string[] = [process.env.ATELIER_AI_API_KEY ?? ''];
    if (provider === 'anthropic') {
      envCandidates.push(process.env.ANTHROPIC_API_KEY ?? '');
    } else if (provider === 'gemini') {
      envCandidates.push(process.env.GEMINI_API_KEY ?? '', process.env.GOOGLE_API_KEY ?? '');
    } else if (provider === 'openai') {
      envCandidates.push(process.env.OPENAI_API_KEY ?? '', process.env.DEEPSEEK_API_KEY ?? '');
    } else {
      envCandidates.push(
        process.env.OPENAI_API_KEY ?? '',
        process.env.ANTHROPIC_API_KEY ?? '',
        process.env.GEMINI_API_KEY ?? '',
        process.env.DEEPSEEK_API_KEY ?? '',
      );
    }
    for (const candidate of envCandidates) {
      if (candidate.trim()) return { key: candidate.trim(), source: 'env' };
    }
    return { key: '', source: 'none' };
  }

  function sanitizeSettingsForClient(settings: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
    if (!isPlainObject(settings)) return settings;
    return { ...settings, aiApiKey: '' };
  }

  function migrateInlineApiKeyIfPresent(doc: DiskStoreDoc): boolean {
    if (!isPlainObject(doc.settings) || typeof doc.settings.aiApiKey !== 'string') return false;
    const inlineKey = doc.settings.aiApiKey.trim();
    if (!inlineKey) return false;
    if (!loadSecretsFromFile().aiApiKey) {
      try {
        saveSecretsToFile(inlineKey);
      } catch {
        // ignore migration write failure
      }
    }
    doc.settings = { ...doc.settings, aiApiKey: '' };
    return true;
  }

  function writeDailySnapshotIfNeeded(): void {
    if (!fs.existsSync(dataFile)) return;
    fs.mkdirSync(backupsDir, { recursive: true });
    const snapshotName = `workbench-${formatLocalDayKey()}.json`;
    const snapshotPath = path.join(backupsDir, snapshotName);
    if (!fs.existsSync(snapshotPath)) {
      fs.copyFileSync(dataFile, snapshotPath);
      const snapshots = fs
        .readdirSync(backupsDir)
        .filter((name) => /^workbench-\d{4}-\d{2}-\d{2}\.json$/.test(name))
        .sort()
        .reverse();
      for (const oldName of snapshots.slice(MAX_DAILY_BACKUPS)) {
        try {
          fs.unlinkSync(path.join(backupsDir, oldName));
        } catch {
          // ignore cleanup failure
        }
      }
    }
  }

  function hasValidLanToken(req: IncomingMessage): boolean {
    if (!LAN_ENABLED) return true;
    const header = req.headers['x-atelier-token'];
    const token = Array.isArray(header) ? header[0] : header;
    return typeof token === 'string' && token === SESSION_TOKEN;
  }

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
    transformIndexHtml(html) {
      const metaTag = `<meta name="atelier-session-token" content="${SESSION_TOKEN}" />`;
      return html.replace('</head>', `  ${metaTag}\n  </head>`);
    },
    configureServer(server) {
      fs.mkdirSync(dataDir, { recursive: true });
      const initial = loadDiskSnapshot();
      if (initial.exists && initial.parsed) {
        if (migrateInlineApiKeyIfPresent(initial.parsed)) {
          try {
            const migrated = `${JSON.stringify(initial.parsed, null, 2)}\n`;
            fs.writeFileSync(tmpFile, migrated, 'utf8');
            fs.renameSync(tmpFile, dataFile);
            lastSeenRaw = migrated;
          } catch {
            lastSeenRaw = initial.raw;
          }
        } else {
          lastSeenRaw = initial.raw;
        }
        const rev = typeof initial.parsed.rev === 'number' && Number.isFinite(initial.parsed.rev) ? initial.parsed.rev : 1;
        lastSeenRev = rev;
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
        if (pathname === AI_SECRETS_PATH) {
          if (!isAllowedHost(req.headers.host) || !isAllowedOrigin(req.headers.origin)) {
            sendJson(res, 403, { ok: false, error: 'Origin not allowed' });
            return;
          }
          const secMethod = (req.method ?? 'GET').toUpperCase();
          if (secMethod === 'GET') {
            const resolved = resolveServerAiApiKey();
            sendJson(res, 200, {
              ok: true,
              configured: Boolean(resolved.key),
              source: resolved.source,
            });
            return;
          }
          if (secMethod !== 'PUT') {
            sendJson(res, 405, { ok: false, error: 'Only GET and PUT are allowed' }, { Allow: 'GET, PUT' });
            return;
          }
          if (!hasValidLanToken(req)) {
            sendJson(res, 403, { ok: false, error: 'Missing or invalid session token' });
            return;
          }
          let payload: Record<string, unknown>;
          try {
            const raw = await readRequestBody(req);
            const parsed = JSON.parse(raw) as unknown;
            if (!isPlainObject(parsed)) {
              sendJson(res, 400, { ok: false, error: 'Request body must be a JSON object' });
              return;
            }
            payload = parsed;
          } catch (err) {
            if (err instanceof PayloadTooLargeError) {
              sendJson(res, 413, { ok: false, error: err.message });
              return;
            }
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Malformed JSON' });
            return;
          }
          if (typeof payload.aiApiKey !== 'string') {
            sendJson(res, 400, { ok: false, error: 'aiApiKey must be a string' });
            return;
          }
          try {
            saveSecretsToFile(payload.aiApiKey);
            const resolved = resolveServerAiApiKey();
            sendJson(res, 200, {
              ok: true,
              configured: Boolean(resolved.key),
              source: resolved.source,
            });
          } catch (err) {
            sendJson(res, 500, {
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to save API key',
            });
          }
          return;
        }
        if (pathname === AI_PROXY_PATH) {
          if (!isAllowedHost(req.headers.host) || !isAllowedOrigin(req.headers.origin)) {
            sendJson(res, 403, { ok: false, error: 'Origin not allowed' });
            return;
          }
          if ((req.method ?? 'POST').toUpperCase() !== 'POST') {
            sendJson(res, 405, { ok: false, error: 'Only POST is allowed' }, { Allow: 'POST' });
            return;
          }
          if (!hasValidLanToken(req)) {
            sendJson(res, 403, { ok: false, error: 'Missing or invalid session token' });
            return;
          }
          let proxyReq: {
            url?: string;
            method?: string;
            provider?: string;
            apiKey?: string;
            headers?: Record<string, string>;
            body?: unknown;
          };
          try {
            const raw = await readRequestBody(req);
            const parsed = JSON.parse(raw) as unknown;
            if (!isPlainObject(parsed)) {
              sendJson(res, 400, { ok: false, error: 'Invalid proxy payload' });
              return;
            }
            proxyReq = parsed as typeof proxyReq;
          } catch (err) {
            if (err instanceof PayloadTooLargeError) {
              sendJson(res, 413, { ok: false, error: err.message });
              return;
            }
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Malformed JSON' });
            return;
          }
          if (typeof proxyReq.url !== 'string') {
            sendJson(res, 400, { ok: false, error: 'Missing target url' });
            return;
          }
          let target: URL;
          try {
            target = new URL(proxyReq.url);
          } catch {
            sendJson(res, 400, { ok: false, error: 'Invalid target url' });
            return;
          }
          const diskSnap = loadDiskSnapshot();
          const configuredBaseUrl =
            diskSnap.parsed && isPlainObject(diskSnap.parsed.settings) && typeof diskSnap.parsed.settings.aiApiBaseUrl === 'string'
              ? diskSnap.parsed.settings.aiApiBaseUrl
              : '';
          const allowedBases = configuredBaseUrl
            ? [...BUILTIN_AI_BASE_URLS, configuredBaseUrl]
            : BUILTIN_AI_BASE_URLS;
          if (!matchesAllowedBaseUrl(target, allowedBases)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Target URL is not in the configured AI provider allowlist',
            });
            return;
          }
          const forwardMethod = (proxyReq.method ?? 'POST').toUpperCase();
          if (forwardMethod !== 'GET' && forwardMethod !== 'POST') {
            sendJson(res, 400, { ok: false, error: 'Only GET and POST upstream methods are allowed' });
            return;
          }
          const forwardHeaders: Record<string, string> = {};
          if (isPlainObject(proxyReq.headers)) {
            for (const [k, v] of Object.entries(proxyReq.headers)) {
              if (typeof v === 'string') forwardHeaders[k] = v;
            }
          }
          const provider = typeof proxyReq.provider === 'string' ? proxyReq.provider : undefined;
          const explicitKey = typeof proxyReq.apiKey === 'string' ? proxyReq.apiKey.trim() : '';
          const hasAuthHeader = Object.keys(forwardHeaders).some((k) => {
            const lower = k.toLowerCase();
            return lower === 'authorization' || lower === 'x-api-key' || lower === 'x-goog-api-key';
          });
          if (!hasAuthHeader) {
            const effectiveKey = explicitKey || resolveServerAiApiKey(provider).key;
            if (!effectiveKey) {
              sendJson(res, 400, { ok: false, error: 'AI API key is not configured on server' });
              return;
            }
            if (provider === 'anthropic') {
              forwardHeaders['x-api-key'] = effectiveKey;
              if (!Object.keys(forwardHeaders).some((k) => k.toLowerCase() === 'anthropic-version')) {
                forwardHeaders['anthropic-version'] = '2023-06-01';
              }
            } else if (provider === 'gemini') {
              forwardHeaders['x-goog-api-key'] = effectiveKey;
            } else {
              forwardHeaders['Authorization'] = `Bearer ${effectiveKey}`;
            }
          }
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 35000);
            const upstream = await fetch(target.toString(), {
              method: forwardMethod,
              headers: forwardHeaders,
              body:
                forwardMethod === 'POST' && proxyReq.body !== undefined
                  ? typeof proxyReq.body === 'string'
                    ? proxyReq.body
                    : JSON.stringify(proxyReq.body)
                  : undefined,
              signal: ctrl.signal,
            });
            clearTimeout(timer);
            const text = await upstream.text();
            res.statusCode = upstream.status;
            res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(text);
          } catch (err) {
            sendJson(res, 502, {
              ok: false,
              error: err instanceof Error ? err.message : 'Upstream request failed',
            });
          }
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
            if (quarantinedCorruptFile) {
              sendJson(res, 409, {
                ok: false,
                corrupt: true,
                quarantineFile: quarantinedCorruptFile,
                error: `workbench.json was quarantined to ${quarantinedCorruptFile}. Restore a backup before saving.`,
              });
              return;
            }
            sendJson(res, 200, {
              rev: 0,
              empty: true,
              aiApiKeyConfigured: Boolean(resolveServerAiApiKey().key),
            });
            return;
          }
          if (!snap.parsed) {
            sendJson(res, 500, {
              ok: false,
              corrupt: true,
              error: `Failed to parse workbench.json: ${snap.error}`,
            });
            return;
          }

          quarantinedCorruptFile = null;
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

          const provider =
            isPlainObject(snap.parsed.settings) && typeof snap.parsed.settings.aiProvider === 'string'
              ? snap.parsed.settings.aiProvider
              : undefined;
          const clientDoc: Record<string, unknown> = {
            ...snap.parsed,
            rev: effectiveRev,
            aiApiKeyConfigured: Boolean(resolveServerAiApiKey(provider).key),
          };
          if (isPlainObject(snap.parsed.settings)) {
            clientDoc.settings = sanitizeSettingsForClient(snap.parsed.settings);
          }
          sendJson(res, 200, clientDoc);
          return;
        }

        // PUT /api/workbench-data
        let rawBody = '';
        try {
          rawBody = await readRequestBody(req);
        } catch (err) {
          if (err instanceof PayloadTooLargeError) {
            sendJson(res, 413, { ok: false, error: err.message });
            return;
          }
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
        if (snap.exists && !snap.parsed) {
          const quarantineName = `workbench.corrupt-${formatSafeTimestamp()}.json`;
          const quarantinePath = path.join(dataDir, quarantineName);
          try {
            fs.renameSync(dataFile, quarantinePath);
            quarantinedCorruptFile = quarantineName;
          } catch {
            // Keep existing file in place if rename fails, still refuse write.
          }
          sendJson(res, 409, {
            ok: false,
            corrupt: true,
            quarantineFile: quarantinedCorruptFile ?? undefined,
            error: `Refused write: workbench.json is corrupt (${snap.error})${
              quarantinedCorruptFile ? ` and was moved to ${quarantinedCorruptFile}` : ''
            }. Backups were left untouched.`,
          });
          return;
        }
        if (!snap.exists && quarantinedCorruptFile && body.forceOverwrite !== true) {
          sendJson(res, 409, {
            ok: false,
            corrupt: true,
            quarantineFile: quarantinedCorruptFile,
            error: `Refused write: previous workbench.json was quarantined to ${quarantinedCorruptFile}. Restore a backup or explicitly overwrite.`,
          });
          return;
        }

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
          const incomingSettings: Record<string, unknown> = { ...body.settings };
          delete incomingSettings.aiApiKey;
          const nextSettings: Record<string, unknown> = { ...curSettings, ...incomingSettings, aiApiKey: '' };
          if (isPlainObject(body.settings.music)) {
            const curAmbient = isPlainObject(curMusic.ambient) ? curMusic.ambient : {};
            const mergedMusic: Record<string, unknown> = { ...curMusic, ...body.settings.music };
            if (isPlainObject(body.settings.music.ambient)) {
              mergedMusic.ambient = { ...curAmbient, ...body.settings.music.ambient };
            }
            nextSettings.music = mergedMusic;
          }
          mergedSettings = nextSettings;
        } else if (isPlainObject(mergedSettings)) {
          mergedSettings = { ...mergedSettings, aiApiKey: '' };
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
          if (snap.exists && snap.parsed) {
            writeDailySnapshotIfNeeded();
          }
          const serialized = `${JSON.stringify(nextDoc, null, 2)}\n`;
          fs.writeFileSync(tmpFile, serialized, 'utf8');
          fs.renameSync(tmpFile, dataFile);
          quarantinedCorruptFile = null;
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
