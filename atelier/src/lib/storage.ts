import type { WorkbenchData, WorkbenchSettings } from '@/types';
import { createIdlePomodoro, dayKey, offsetDayKey } from '@/lib/pomodoro';
import { newId } from '@/lib/uuid';

const STORAGE_KEY_V2 = 'workbench.atelier.v2';
const LEGACY_KEY_V1 = 'workbench.v1';
const API_URL = '/api/workbench-data';
const SAVE_DEBOUNCE_MS = 350;

export interface SaveOptions {
  removeTaskIds?: string[];
  removeEventIds?: string[];
  clearAiMessages?: boolean;
}

export interface LoadResult {
  data: WorkbenchData;
  rev: number;
  migrated: boolean;
}

let lastKnownRev = 0;
let lastLocalEditAt = 0;
let inflightLoad: Promise<LoadResult> | null = null;
let saveTimer: number | null = null;
let pendingData: WorkbenchData | null = null;
let pendingRemoveTaskIds = new Set<string>();
let pendingRemoveEventIds = new Set<string>();
let pendingClearAiMessages = false;
let pendingResolvers: Array<(res: { ok: boolean; rev?: number }) => void> = [];
let inflightPut = false;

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
  return saveTimer !== null || inflightPut;
}

export function defaultSettings(): WorkbenchSettings {
  const browserZh = typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '');
  return {
    lang: browserZh ? 'zh' : 'en',
    theme: 'dark',
    palette: 'claude',
    companion: 'claude',
    sanctuaryScene: 'claude-desk',
    ollamaUrl: 'http://127.0.0.1:11434',
    aiModel: 'huihui_ai/qwen3-vl-abliterated:8b-instruct',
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
      trackIndex: 0,
      volume: 55,
      syncWithFocus: false,
      shuffle: false,
    },
  };
}

export function createSeedData(baseSettings?: Partial<WorkbenchSettings>): WorkbenchData {
  const now = Date.now();
  const settings = { ...defaultSettings(), ...baseSettings };
  const tk = dayKey();
  const root1 = newId();
  const root2 = newId();

  return {
    schemaVersion: 2,
    tasks: [
      {
        id: root1,
        parentId: null,
        title: 'Finalize Workbench AI tool-confirmation protocol',
        notes: 'Ensure every write action renders a reviewable diff card with undo support.',
        status: 'doing',
        priority: 3,
        due: tk,
        sortOrder: 1000,
        createdAt: now - 3600_000 * 5,
        updatedAt: now - 1800_000,
        completedAt: null,
        version: 2,
      },
      {
        id: newId(),
        parentId: root1,
        title: 'Define Zod schemas for add_task & add_event',
        notes: '',
        status: 'done',
        priority: 2,
        due: tk,
        sortOrder: 1000,
        createdAt: now - 3600_000 * 4,
        updatedAt: now - 2400_000,
        completedAt: now - 2400_000,
        version: 1,
      },
      {
        id: newId(),
        parentId: root1,
        title: 'Verify append-only ai_actions audit log',
        notes: '',
        status: 'todo',
        priority: 2,
        due: tk,
        sortOrder: 2000,
        createdAt: now - 3600_000 * 3,
        updatedAt: now - 3600_000 * 3,
        completedAt: null,
        version: 1,
      },
      {
        id: root2,
        parentId: null,
        title: 'Draft weekly review reflection template',
        notes: 'Capture completed focus minutes, shipped slices, and next week focus.',
        status: 'todo',
        priority: 2,
        due: offsetDayKey(1),
        sortOrder: 2000,
        createdAt: now - 3600_000 * 8,
        updatedAt: now - 3600_000 * 8,
        completedAt: null,
        version: 1,
      },
      {
        id: newId(),
        parentId: null,
        title: 'Audit relay triage latency thresholds',
        notes: 'Check P95 response times between qwen3-vl and deepseek-v4.',
        status: 'todo',
        priority: 3,
        due: offsetDayKey(-1),
        sortOrder: 3000,
        createdAt: now - 86400_000 * 2,
        updatedAt: now - 86400_000,
        completedAt: null,
        version: 1,
      },
      {
        id: newId(),
        parentId: null,
        title: 'Polish DeepSeek Abyss Library ambient shaders',
        notes: 'Bioluminescent jellyfish bloom + underwater light caustics.',
        status: 'todo',
        priority: 1,
        due: offsetDayKey(2),
        sortOrder: 4000,
        createdAt: now - 86400_000,
        updatedAt: now - 86400_000,
        completedAt: null,
        version: 1,
      },
      {
        id: newId(),
        parentId: null,
        title: 'Verify Postgres RLS policies across all 6 tables',
        notes: 'Confirmed with schema_test.sql on PGlite.',
        status: 'done',
        priority: 1,
        due: offsetDayKey(-1),
        sortOrder: 5000,
        createdAt: now - 86400_000 * 3,
        updatedAt: now - 86400_000,
        completedAt: now - 86400_000,
        version: 1,
      },
    ],
    events: [
      {
        id: newId(),
        title: 'Design Critique & Atelier Polish',
        notes: 'Review typography, contrast ratios, and Sanctuary transition.',
        date: tk,
        time: '10:30',
        endTime: '11:30',
        allDay: false,
        location: 'Main Study',
        color: 'brass',
        src: 'manual',
        createdAt: now,
        version: 1,
      },
      {
        id: newId(),
        title: 'Weekly Architecture Sync',
        notes: 'Review Phase 1 milestones and local PGlite roadmap.',
        date: tk,
        time: '15:30',
        endTime: '16:15',
        allDay: false,
        location: 'Library Desk',
        color: 'vermilion',
        src: 'manual',
        createdAt: now,
        version: 1,
      },
      {
        id: newId(),
        title: 'Deep Focus Block — Ship Calendar Week View',
        notes: '',
        date: offsetDayKey(1),
        time: '09:30',
        endTime: '11:30',
        allDay: false,
        location: '',
        color: 'sage',
        src: 'manual',
        createdAt: now,
        version: 1,
      },
      {
        id: newId(),
        title: 'Evening Walk & Reset',
        notes: '',
        date: offsetDayKey(1),
        time: '18:30',
        endTime: '19:30',
        allDay: false,
        location: 'Waterfront',
        color: 'abyss',
        src: 'manual',
        createdAt: now,
        version: 1,
      },
      {
        id: newId(),
        title: 'Release Readiness Check',
        notes: '',
        date: offsetDayKey(3),
        time: '11:00',
        endTime: '12:00',
        allDay: false,
        location: '',
        color: 'brass',
        src: 'manual',
        createdAt: now,
        version: 1,
      },
    ],
    pomo: createIdlePomodoro('focus', settings.focusSec, root1, 1),
    pomoLogs: [
      { id: newId(), day: offsetDayKey(-5), minutes: 50, taskId: '', taskTitle: 'Schema architecture', completedAt: now - 86400_000 * 5 },
      { id: newId(), day: offsetDayKey(-4), minutes: 75, taskId: '', taskTitle: 'Lofi synthesizer', completedAt: now - 86400_000 * 4 },
      { id: newId(), day: offsetDayKey(-3), minutes: 50, taskId: '', taskTitle: 'WebGL sprite shader', completedAt: now - 86400_000 * 3 },
      { id: newId(), day: offsetDayKey(-2), minutes: 100, taskId: '', taskTitle: 'Reading room iris', completedAt: now - 86400_000 * 2 },
      { id: newId(), day: offsetDayKey(-1), minutes: 75, taskId: '', taskTitle: 'RLS policy verification', completedAt: now - 86400_000 },
      { id: newId(), day: tk, minutes: 25, taskId: root1, taskTitle: 'Finalize Workbench AI tool-confirmation protocol', completedAt: now - 7200_000 },
      { id: newId(), day: tk, minutes: 25, taskId: root1, taskTitle: 'Define Zod schemas for add_task & add_event', completedAt: now - 3600_000 },
    ],
    memo: `# Atelier Notes\n\n- Keep the desk serene: one active focus target at a time.\n- Press Ctrl+K / ⌘K anytime to jump across surfaces or toggle Sanctuary.\n- Drop any .ics file directly onto the Calendar canvas to import events.\n`,
    aiMessages: [
      {
        id: newId(),
        role: 'assistant',
        companion: settings.companion,
        text:
          settings.lang === 'zh'
            ? '烛火正暖，手账已摊开。今天有一项逾期任务「Audit relay triage latency thresholds」和两个日程安排，建议先专注处理高优先级项。'
            : 'The ledger is open. You have 1 overdue triage item ("Audit relay triage latency thresholds") and 2 sessions on your calendar today. Ready when you are.',
        createdAt: now - 120_000,
      },
    ],
    aiAudit: [],
    settings,
  };
}

function mirrorToLocalStorage(data: WorkbenchData): void {
  try {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(data));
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
      },
    },
  };
}

function readLegacyV1FromLocalStorage(): WorkbenchData | null {
  try {
    const rawV1 = localStorage.getItem(LEGACY_KEY_V1);
    if (!rawV1) return null;
    const v1 = JSON.parse(rawV1) as {
      tasks?: Array<{ id?: string; title?: string; done?: boolean; due?: string; priority?: number; createdAt?: number }>;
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
        priority: (Math.min(3, Math.max(0, t.priority ?? 0)) as 0 | 1 | 2 | 3),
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

async function putToDisk(
  data: WorkbenchData,
  opts?: SaveOptions,
): Promise<{ ok: boolean; rev?: number }> {
  const payload: Record<string, unknown> = {
    schemaVersion: 2,
    tasks: data.tasks,
    events: data.events,
    pomo: data.pomo,
    pomoLogs: data.pomoLogs,
    memo: data.memo,
    aiMessages: data.aiMessages,
    aiAudit: data.aiAudit,
    settings: data.settings,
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
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as { ok?: boolean; rev?: number };
    if (typeof json.rev === 'number') {
      lastKnownRev = json.rev;
    }
    return { ok: Boolean(json.ok), rev: json.rev };
  } catch {
    return { ok: false };
  } finally {
    inflightPut = false;
  }
}

/**
 * Canonical load: GET /api/workbench-data.
 * If missing/empty on disk -> seed from existing localStorage['workbench.atelier.v2']
 * (validated via validateImportedBackup), or legacy v1, or defaults, and immediately PUT
 * it once to disk. Deduplicates concurrent calls (React StrictMode safe).
 */
export function load(): Promise<LoadResult> {
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async (): Promise<LoadResult> => {
    try {
      const res = await fetch(API_URL, { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as Partial<WorkbenchData> & { empty?: boolean; rev?: number };
        if (!json.empty) {
          const normalized = normalizeParsed(json);
          if (normalized) {
            const rev = typeof json.rev === 'number' ? json.rev : 1;
            normalized.rev = rev;
            lastKnownRev = rev;
            mirrorToLocalStorage(normalized);
            return { data: normalized, rev, migrated: false };
          }
        }

        // File missing or empty -> seed from localStorage['workbench.atelier.v2'] (or legacy / defaults)
        let seeded: WorkbenchData | null = null;
        try {
          const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
          if (rawV2) seeded = validateImportedBackup(rawV2);
        } catch {
          // ignore localStorage read failure
        }
        if (!seeded) seeded = readLegacyV1FromLocalStorage() ?? createSeedData();

        const putRes = await putToDisk(seeded);
        const rev = putRes.rev ?? 1;
        seeded.rev = rev;
        lastKnownRev = rev;
        mirrorToLocalStorage(seeded);
        return { data: seeded, rev, migrated: true };
      }
    } catch {
      // Dev-server API unavailable (e.g. static preview/offline) -> fall back to localStorage cache
    }

    const fallback = loadWorkbenchData();
    return { data: fallback, rev: lastKnownRev, migrated: false };
  })().finally(() => {
    inflightLoad = null;
  });

  return inflightLoad;
}

/**
 * Poll GET /api/workbench-data without triggering any migration writes.
 */
export async function pollWorkbenchData(): Promise<{ data: WorkbenchData; rev: number } | null> {
  try {
    const res = await fetch(API_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = (await res.json()) as Partial<WorkbenchData> & { empty?: boolean; rev?: number };
    if (json.empty) return null;
    const normalized = normalizeParsed(json);
    if (!normalized) return null;
    const rev = typeof json.rev === 'number' ? json.rev : 0;
    normalized.rev = rev;
    return { data: normalized, rev };
  } catch {
    return null;
  }
}

/**
 * Debounced (>= 300ms) PUT /api/workbench-data + best-effort localStorage mirror.
 */
export function save(
  data: WorkbenchData,
  opts?: SaveOptions,
): Promise<{ ok: boolean; rev?: number }> {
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

  return new Promise((resolve) => {
    pendingResolvers.push(resolve);
    if (saveTimer !== null) window.clearTimeout(saveTimer);

    saveTimer = window.setTimeout(() => {
      saveTimer = null;
      const toSend = pendingData;
      const removeTaskIds = Array.from(pendingRemoveTaskIds);
      const removeEventIds = Array.from(pendingRemoveEventIds);
      const clearAiMessages = pendingClearAiMessages;
      const resolvers = pendingResolvers;

      pendingData = null;
      pendingRemoveTaskIds = new Set();
      pendingRemoveEventIds = new Set();
      pendingClearAiMessages = false;
      pendingResolvers = [];

      if (!toSend) {
        for (const r of resolvers) r({ ok: true, rev: lastKnownRev });
        return;
      }

      void putToDisk(toSend, {
        removeTaskIds: removeTaskIds.length ? removeTaskIds : undefined,
        removeEventIds: removeEventIds.length ? removeEventIds : undefined,
        clearAiMessages: clearAiMessages || undefined,
      }).then((result) => {
        if (result.ok && typeof result.rev === 'number') {
          mirrorToLocalStorage({ ...toSend, rev: result.rev });
        }
        for (const r of resolvers) r(result);
      });
    }, SAVE_DEBOUNCE_MS);
  });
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
