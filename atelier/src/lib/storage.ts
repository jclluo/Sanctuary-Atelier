import type { WorkbenchData, WorkbenchSettings } from '@/types';
import { createIdlePomodoro, dayKey, DEFAULT_AMBIENT_LEVELS, offsetDayKey } from '@/lib/pomodoro';
import { newId } from '@/lib/uuid';

const STORAGE_KEY_V2 = 'nocturne.atelier.v2';
const LEGACY_KEY_V1 = 'nocturne.v1';
const API_URL = '/api/workbench-data';
const SAVE_DEBOUNCE_MS = 350;
const RETRY_BASE_MS = 1500;
const RETRY_MAX_MS = 30000;

export type SaveStatus = 'saved' | 'saving' | 'retrying' | 'error' | 'corrupt';

export interface SaveState {
  status: SaveStatus;
  retryCount: number;
  error?: string;
  quarantineFile?: string;
  lastSavedAt?: number;
}

export interface SaveOptions {
  removeTaskIds?: string[];
  removeEventIds?: string[];
  clearAiMessages?: boolean;
}

export interface LoadResult {
  data: WorkbenchData;
  rev: number;
  migrated: boolean;
  aiApiKeyConfigured: boolean;
  corrupt?: boolean;
  error?: string;
}

let lastKnownRev = 0;
let lastLocalEditAt = 0;
let inflightLoad: Promise<LoadResult> | null = null;
let saveTimer: number | null = null;
let retryTimer: number | null = null;
let retryCount = 0;
let pendingData: WorkbenchData | null = null;
let pendingRemoveTaskIds = new Set<string>();
let pendingRemoveEventIds = new Set<string>();
let pendingClearAiMessages = false;
let pendingResolvers: Array<(res: { ok: boolean; rev?: number; corrupt?: boolean; error?: string }) => void> = [];
let inflightPut = false;
let saveState: SaveState = { status: 'saved', retryCount: 0 };
const saveStateListeners = new Set<(state: SaveState) => void>();

function setSaveState(next: SaveState): void {
  saveState = next;
  for (const listener of saveStateListeners) {
    listener(next);
  }
}

export function getSaveState(): SaveState {
  return saveState;
}

export function subscribeSaveState(listener: (state: SaveState) => void): () => void {
  saveStateListeners.add(listener);
  return () => {
    saveStateListeners.delete(listener);
  };
}

export function getLastKnownRev(): number {
  return lastKnownRev;
}

export function setLastKnownRev(rev: number): void {
  lastKnownRev = rev;
}

export function getLastLocalEditAt(): number {
  return lastLocalEditAt;
}

export function hasPendingSave(): boolean {
  return saveTimer !== null || retryTimer !== null || inflightPut || pendingData !== null;
}

export function defaultSettings(): WorkbenchSettings {
  const browserZh = typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '');
  return {
    lang: browserZh ? 'zh' : 'en',
    theme: 'dark',
    palette: 'whale',
    companion: 'deepseek',
    sanctuaryScene: 'whale-bedroom',
    aiProvider: 'ollama',
    ollamaUrl: 'http://127.0.0.1:11434',
    aiModel: '',
    aiApiBaseUrl: 'https://api.openai.com/v1',
    aiApiKey: '',
    aiApiModel: 'gpt-4o-mini',
    aiAutoApply: false,
    preset: '25',
    focusSec: 1500,
    shortSec: 300,
    longSec: 900,
    rounds: 4,
    longEvery: 4,
    notificationsEnabled: false,
    soundEnabled: true,
    focusLock: false,
    autoRoamEnabled: true,
    autoRoamMinMinutes: 5,
    autoRoamMaxMinutes: 10,
    music: {
      trackIndex: 1,
      volume: 55,
      syncWithFocus: false,
      shuffle: false,
      ambient: { ...DEFAULT_AMBIENT_LEVELS },
    },
  };
}

export function createSeedData(baseSettings?: Partial<WorkbenchSettings>): WorkbenchData {
  const now = Date.now();
  const settings = { ...defaultSettings(), ...baseSettings };
  const tk = dayKey();
  const zh = settings.lang === 'zh';
  const tasks: WorkbenchData['tasks'] = [
    'Sketch the new room layout',
    'Review motion studies',
    'Organize reference board',
    'Mix ambient sound loops',
    'Collect color studies',
  ].map((title, i) => ({
    id: newId(),
    parentId: null,
    due: tk,
    sortOrder: (i + 1) * 1000,
    title: zh
      ? ['画新房间的布局草图', '回顾动态习作', '整理灵感板', '混制环境音循环', '收集色彩习作'][i]
      : title,
    status: i === 4 ? 'done' : i === 0 ? 'doing' : 'todo',
    priority: ([3, 2, 1, 1, 0] as const)[i],
    notes: '',
    createdAt: now,
    updatedAt: now,
    completedAt: i === 4 ? now : null,
    version: 1,
  }));
  const events: WorkbenchData['events'] = [
    ['Studio check-in', '工作室晨会', '09:30', '10:00'],
    ['Design review', '设计评审', '13:00', '14:00'],
    ['Sound design session', '音效设计', '16:30', '17:30'],
    ['Weekly planning', '下周计划', '11:00', '12:00'],
  ].map(([title, cn, time, endTime], i) => ({
    id: newId(),
    title: zh ? cn : title,
    time,
    endTime,
    date: i === 3 ? offsetDayKey(1) : tk,
    allDay: false,
    notes: '',
    location: '',
    color: (['brass', 'abyss', 'vermilion', 'sage'] as const)[i],
    src: 'manual',
    createdAt: now,
    version: 1,
  }));
  return {
    schemaVersion: 2,
    tasks,
    events,
    pomo: createIdlePomodoro('focus', settings.focusSec, tasks[0].id, 1),
    pomoLogs: [25, 50, 25, 75, 50, 25, 25].map((minutes, i) => ({
      id: newId(),
      day: offsetDayKey(Math.min(0, i - 5)),
      minutes,
      taskId: tasks[4].id,
      taskTitle: tasks[4].title,
      completedAt: new Date(offsetDayKey(Math.min(0, i - 5)) + 'T00:00').getTime(),
    })),
    memo: zh
      ? '# 灵感手记\n\n水下的光影、书房的暖意。'
      : '# Studio notes\n\nTry a softer swell for the Tide Room. Layer the sound of turning pages under the library track.',
    aiMessages: [],
    aiAudit: [],
    settings,
  };
}

function stripApiKeyForStorage(data: WorkbenchData): WorkbenchData {
  if (!data.settings.aiApiKey) return data;
  return {
    ...data,
    settings: { ...data.settings, aiApiKey: '' },
  };
}

function mirrorToLocalStorage(data: WorkbenchData): void {
  try {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(stripApiKeyForStorage(data)));
  } catch {
    // Best-effort offline cache; swallow quota or privacy-mode errors.
  }
}

function normalizeParsed(parsed: Partial<WorkbenchData>): WorkbenchData | null {
  if (!parsed || typeof parsed !== 'object') return null;
  if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.events)) return null;
  const def = defaultSettings();
  return {
    schemaVersion: 2,
    ...(typeof parsed.rev === 'number' ? { rev: parsed.rev } : {}),
    tasks: parsed.tasks,
    events: parsed.events,
    pomo: parsed.pomo ?? createIdlePomodoro('focus', def.focusSec, '', 1),
    pomoLogs: Array.isArray(parsed.pomoLogs) ? parsed.pomoLogs : [],
    memo: typeof parsed.memo === 'string' ? parsed.memo : '',
    aiMessages: Array.isArray(parsed.aiMessages) ? parsed.aiMessages : [],
    aiAudit: Array.isArray(parsed.aiAudit) ? parsed.aiAudit : [],
    settings: {
      ...def,
      ...(parsed.settings ?? {}),
      palette:
        parsed.settings?.sanctuaryScene === 'whale-bedroom'
          ? 'whale'
          : parsed.settings?.sanctuaryScene
            ? 'claude'
            : (parsed.settings?.palette ?? def.palette),
      music: {
        ...def.music,
        ...(parsed.settings?.music ?? {}),
        ambient: {
          ...def.music.ambient,
          ...(parsed.settings?.music?.ambient ?? {}),
        },
      },
    },
  };
}

function readLegacyV1FromLocalStorage(): WorkbenchData | null {
  try {
    const rawV1 = localStorage.getItem(LEGACY_KEY_V1);
    if (!rawV1) return null;
    const v1 = JSON.parse(rawV1) as {
      tasks?: Array<{
        id?: string;
        title?: string;
        done?: boolean;
        due?: string;
        priority?: number;
        createdAt?: number;
      }>;
      events?: Array<{ id?: string; title?: string; date?: string; time?: string; uid?: string }>;
      memo?: string;
    };
    const seed = createSeedData();
    if (Array.isArray(v1.tasks) && v1.tasks.length > 0) {
      seed.tasks = v1.tasks.map((t, idx) => ({
        id: t.id || newId(),
        parentId: null,
        title: t.title || 'Untitled',
        notes: '',
        status: t.done ? 'done' : 'todo',
        priority: Math.min(3, Math.max(0, t.priority ?? 0)) as 0 | 1 | 2 | 3,
        due: t.due || '',
        sortOrder: (idx + 1) * 1000,
        createdAt: t.createdAt || Date.now(),
        updatedAt: Date.now(),
        completedAt: t.done ? Date.now() : null,
        version: 1,
      }));
    }
    if (Array.isArray(v1.events) && v1.events.length > 0) {
      seed.events = v1.events.map((e) => ({
        id: e.id || newId(),
        title: e.title || 'Event',
        notes: '',
        date: e.date || dayKey(),
        time: e.time || '',
        endTime: '',
        allDay: !e.time,
        location: '',
        color: 'brass',
        uid: e.uid,
        src: 'manual',
        createdAt: Date.now(),
        version: 1,
      }));
    }
    if (typeof v1.memo === 'string' && v1.memo.trim()) {
      seed.memo = v1.memo;
    }
    return seed;
  } catch {
    return null;
  }
}

/**
 * Synchronous read from localStorage cache (used only for immediate initial render
 * before async `load()` hydrates from canonical `data/workbench.json`).
 */
export function loadWorkbenchData(): WorkbenchData {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const validated = validateImportedBackup(rawV2);
      if (validated) return validated;
    }
    const v1 = readLegacyV1FromLocalStorage();
    if (v1) return v1;
  } catch (err) {
    console.warn('Failed to read localStorage cache:', err);
  }
  return createSeedData();
}

interface PutResult {
  ok: boolean;
  rev?: number;
  status?: number;
  corrupt?: boolean;
  quarantineFile?: string;
  error?: string;
}

async function putToDisk(data: WorkbenchData, opts?: SaveOptions): Promise<PutResult> {
  const sanitized = stripApiKeyForStorage(data);
  const payload: Record<string, unknown> = {
    schemaVersion: 2,
    tasks: sanitized.tasks,
    events: sanitized.events,
    pomo: sanitized.pomo,
    pomoLogs: sanitized.pomoLogs,
    memo: sanitized.memo,
    aiMessages: sanitized.aiMessages,
    aiAudit: sanitized.aiAudit,
    settings: sanitized.settings,
  };
  if (opts?.removeTaskIds && opts.removeTaskIds.length > 0) {
    payload.removeTaskIds = opts.removeTaskIds;
  }
  if (opts?.removeEventIds && opts.removeEventIds.length > 0) {
    payload.removeEventIds = opts.removeEventIds;
  }
  if (opts?.clearAiMessages) {
    payload.clearAiMessages = true;
  }

  inflightPut = true;
  try {
    const res = await fetch(API_URL, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    let json: {
      ok?: boolean;
      rev?: number;
      corrupt?: boolean;
      quarantineFile?: string;
      error?: string;
    } | null = null;
    try {
      json = (await res.json()) as {
        ok?: boolean;
        rev?: number;
        corrupt?: boolean;
        quarantineFile?: string;
        error?: string;
      };
    } catch {
      json = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        corrupt: res.status === 409 || Boolean(json?.corrupt),
        quarantineFile: json?.quarantineFile,
        error: json?.error || `HTTP ${res.status}`,
      };
    }
    if (typeof json?.rev === 'number') {
      lastKnownRev = json.rev;
    }
    return {
      ok: Boolean(json?.ok),
      rev: json?.rev,
      status: res.status,
      error: json?.error,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error',
    };
  } finally {
    inflightPut = false;
  }
}

/**
 * Canonical load: GET /api/workbench-data.
 * If missing/empty on disk -> seed from existing localStorage['nocturne.atelier.v2']
 * (validated via validateImportedBackup), or legacy v1, or defaults, and immediately PUT
 * it once to disk. Deduplicates concurrent calls (React StrictMode safe).
 */
export function load(): Promise<LoadResult> {
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async (): Promise<LoadResult> => {
    try {
      const res = await fetch(API_URL, { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as Partial<WorkbenchData> & {
          empty?: boolean;
          rev?: number;
          aiApiKeyConfigured?: boolean;
        };
        const aiApiKeyConfigured = Boolean(json.aiApiKeyConfigured);
        if (!json.empty) {
          const normalized = normalizeParsed(json);
          if (normalized) {
            normalized.settings.aiApiKey = '';
            const rev = typeof json.rev === 'number' ? json.rev : 1;
            normalized.rev = rev;
            lastKnownRev = rev;
            mirrorToLocalStorage(normalized);
            setSaveState({ status: 'saved', retryCount: 0, lastSavedAt: Date.now() });
            return { data: normalized, rev, migrated: false, aiApiKeyConfigured };
          }
        }

        // File missing or empty -> seed from localStorage['nocturne.atelier.v2'] (or legacy / defaults)
        let seeded: WorkbenchData | null = null;
        try {
          const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
          if (rawV2) seeded = validateImportedBackup(rawV2);
        } catch {
          // ignore localStorage read failure
        }
        if (!seeded) seeded = readLegacyV1FromLocalStorage() ?? createSeedData();
        seeded.settings.aiApiKey = '';

        const putRes = await putToDisk(seeded);
        if (!putRes.ok) {
          setSaveState({
            status: putRes.corrupt ? 'corrupt' : 'error',
            retryCount: 0,
            error: putRes.error,
            quarantineFile: putRes.quarantineFile,
          });
        } else {
          setSaveState({ status: 'saved', retryCount: 0, lastSavedAt: Date.now() });
        }
        const rev = putRes.rev ?? 1;
        seeded.rev = rev;
        lastKnownRev = rev;
        mirrorToLocalStorage(seeded);
        return { data: seeded, rev, migrated: true, aiApiKeyConfigured };
      }

      // Check for corrupt disk store reported by server (409 or 500 with corrupt flag)
      try {
        const errJson = (await res.json()) as { corrupt?: boolean; quarantineFile?: string; error?: string };
        if (errJson?.corrupt || res.status === 409) {
          setSaveState({
            status: 'corrupt',
            retryCount: 0,
            error: errJson.error || 'workbench.json is corrupt',
            quarantineFile: errJson.quarantineFile,
          });
          const fallback = loadWorkbenchData();
          return {
            data: fallback,
            rev: lastKnownRev,
            migrated: false,
            aiApiKeyConfigured: false,
            corrupt: true,
            error: errJson.error,
          };
        }
      } catch {
        // ignore non-JSON error body
      }
    } catch {
      // Dev-server API unavailable (e.g. static preview/offline) -> fall back to localStorage cache
    }

    const fallback = loadWorkbenchData();
    return { data: fallback, rev: lastKnownRev, migrated: false, aiApiKeyConfigured: false };
  })().finally(() => {
    inflightLoad = null;
  });

  return inflightLoad;
}

/**
 * Poll GET /api/workbench-data without triggering any migration writes.
 */
export async function pollWorkbenchData(): Promise<{
  data: WorkbenchData;
  rev: number;
  aiApiKeyConfigured: boolean;
} | null> {
  try {
    const res = await fetch(API_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = (await res.json()) as Partial<WorkbenchData> & {
      empty?: boolean;
      rev?: number;
      aiApiKeyConfigured?: boolean;
    };
    if (json.empty) return null;
    const normalized = normalizeParsed(json);
    if (!normalized) return null;
    normalized.settings.aiApiKey = '';
    const rev = typeof json.rev === 'number' ? json.rev : 0;
    normalized.rev = rev;
    return { data: normalized, rev, aiApiKeyConfigured: Boolean(json.aiApiKeyConfigured) };
  } catch {
    return null;
  }
}

async function executeFlush(): Promise<void> {
  if (inflightPut) return;
  const toSend = pendingData;
  if (!toSend) {
    const resolvers = pendingResolvers;
    pendingResolvers = [];
    for (const r of resolvers) r({ ok: true, rev: lastKnownRev });
    return;
  }

  const removeTaskIds = Array.from(pendingRemoveTaskIds);
  const removeEventIds = Array.from(pendingRemoveEventIds);
  const clearAiMessages = pendingClearAiMessages;
  const resolvers = pendingResolvers;

  pendingData = null;
  pendingRemoveTaskIds = new Set();
  pendingRemoveEventIds = new Set();
  pendingClearAiMessages = false;
  pendingResolvers = [];

  setSaveState({
    status: retryCount > 0 ? 'retrying' : 'saving',
    retryCount,
    error: saveState.error,
    lastSavedAt: saveState.lastSavedAt,
  });

  const result = await putToDisk(toSend, {
    removeTaskIds: removeTaskIds.length ? removeTaskIds : undefined,
    removeEventIds: removeEventIds.length ? removeEventIds : undefined,
    clearAiMessages: clearAiMessages || undefined,
  });

  if (result.ok) {
    retryCount = 0;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (typeof result.rev === 'number') {
      mirrorToLocalStorage({ ...toSend, rev: result.rev });
    }
    for (const r of resolvers) r({ ok: true, rev: result.rev });
    if (pendingData !== null) {
      // More edits arrived while PUT was in flight; flush again immediately.
      void executeFlush();
    } else {
      setSaveState({ status: 'saved', retryCount: 0, lastSavedAt: Date.now() });
    }
    return;
  }

  // Requeue unsent data (preserve any newer pendingData) and all pending removal IDs so deletions are never dropped.
  if (pendingData === null) {
    pendingData = toSend;
  }
  for (const id of removeTaskIds) pendingRemoveTaskIds.add(id);
  for (const id of removeEventIds) pendingRemoveEventIds.add(id);
  if (clearAiMessages) pendingClearAiMessages = true;

  for (const r of resolvers) {
    r({ ok: false, corrupt: result.corrupt, error: result.error });
  }

  if (result.corrupt) {
    retryCount = 0;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    setSaveState({
      status: 'corrupt',
      retryCount: 0,
      error: result.error,
      quarantineFile: result.quarantineFile,
      lastSavedAt: saveState.lastSavedAt,
    });
    return;
  }

  retryCount += 1;
  const delayMs = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * Math.pow(2, retryCount - 1));
  setSaveState({
    status: 'retrying',
    retryCount,
    error: result.error,
    lastSavedAt: saveState.lastSavedAt,
  });

  if (retryTimer !== null) window.clearTimeout(retryTimer);
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
    void executeFlush();
  }, delayMs);
}

/**
 * Debounced (>= 300ms) PUT /api/workbench-data + best-effort localStorage mirror.
 * Failed saves preserve pending removal IDs and retry with exponential backoff.
 */
export function save(
  data: WorkbenchData,
  opts?: SaveOptions,
): Promise<{ ok: boolean; rev?: number; corrupt?: boolean; error?: string }> {
  lastLocalEditAt = Date.now();
  mirrorToLocalStorage(data);

  pendingData = data;
  if (opts?.removeTaskIds) {
    for (const id of opts.removeTaskIds) pendingRemoveTaskIds.add(id);
  }
  if (opts?.removeEventIds) {
    for (const id of opts.removeEventIds) pendingRemoveEventIds.add(id);
  }
  if (opts?.clearAiMessages) {
    pendingClearAiMessages = true;
  }

  if (saveState.status !== 'corrupt') {
    setSaveState({
      status: retryCount > 0 ? 'retrying' : 'saving',
      retryCount,
      error: saveState.error,
      lastSavedAt: saveState.lastSavedAt,
    });
  }

  return new Promise((resolve) => {
    pendingResolvers.push(resolve);
    if (saveTimer !== null) window.clearTimeout(saveTimer);
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }

    saveTimer = window.setTimeout(() => {
      saveTimer = null;
      void executeFlush();
    }, SAVE_DEBOUNCE_MS);
  });
}

export function retrySaveNow(): void {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (retryTimer !== null) {
    window.clearTimeout(retryTimer);
    retryTimer = null;
  }
  void executeFlush();
}

export async function flushPendingSave(): Promise<void> {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (retryTimer !== null) {
    window.clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (pendingData !== null) {
    await executeFlush();
  }
}

export function saveWorkbenchData(data: WorkbenchData, opts?: SaveOptions): void {
  void save(data, opts);
}

export function validateImportedBackup(raw: string): WorkbenchData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<WorkbenchData>;
    return normalizeParsed(parsed);
  } catch {
    return null;
  }
}
