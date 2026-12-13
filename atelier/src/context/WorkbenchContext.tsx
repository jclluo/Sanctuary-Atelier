import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AIActionProposal,
  AIMessage,
  AmbientLevels,
  AmbientSoundId,
  AppMode,
  CalEvent,
  CompanionId,
  EventColor,
  Expression,
  Palette,
  Priority,
  SanctuaryScene,
  Surface,
  Task,
  TaskStatus,
  WorkbenchData,
  WorkbenchSettings,
} from '@/types';
import {
  advancePomodoroPhase,
  AMBIENT_SOUNDS,
  computeFocusStats,
  createIdlePomodoro,
  dayKey,
  DEFAULT_AMBIENT_LEVELS,
  getRemainingMs,
  musicIndex,
  MUSIC_TRACKS,
  playCompletionChime,
  PRESETS,
  sendDesktopNotification,
} from '@/lib/pomodoro';
import { parseICSImport } from '@/lib/ics';
import { pingOllama, saveServerAiApiKey, sendAIMessage, testAIConnection } from '@/lib/ai';
import { setClockCadence, syncClockNow } from '@/lib/clock';
import { areSceneAssetsReady, preloadSceneAssets, warmCompanionAssets } from '@/lib/sceneAssets';
import { newId } from '@/lib/uuid';
import {
  createSeedData,
  flushPendingSave,
  getLastKnownRev,
  getLastLocalEditAt,
  getSaveState,
  hasPendingSave,
  load as loadFromDisk,
  loadWorkbenchData,
  pollWorkbenchData,
  retrySaveNow,
  saveWorkbenchData,
  setLastKnownRev,
  subscribeSaveState,
  validateImportedBackup,
  type SaveState,
} from '@/lib/storage';

export interface ToastItem {
  id: string;
  text: string;
  tone: 'info' | 'ok' | 'warn';
}

export interface SceneTransitionState {
  active: boolean;
  loading: boolean;
  targetPalette: Palette;
}

interface WorkbenchContextValue {
  data: WorkbenchData;
  mode: AppMode;
  setMode: (m: AppMode) => void;
  surface: Surface;
  setSurface: (s: Surface) => void;
  aiOpen: boolean;
  setAiOpen: React.Dispatch<React.SetStateAction<boolean>>;
  cmdOpen: boolean;
  setCmdOpen: React.Dispatch<React.SetStateAction<boolean>>;
  settingsOpen: boolean;
  setSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  zenOpen: boolean;
  setZenOpen: React.Dispatch<React.SetStateAction<boolean>>;
  sceneTransition: SceneTransitionState | null;

  // Companion mood
  expression: Expression;
  triggerExpression: (expr: Expression, durationMs?: number) => void;

  // Pomodoro derived
  focusStats: ReturnType<typeof computeFocusStats>;
  startOrResumePomo: () => void;
  pausePomo: () => void;
  resetPomo: () => void;
  skipPomoPhase: () => void;
  bindPomoTask: (taskId: string) => void;
  applyPomoPreset: (preset: '25' | '50' | '15' | '90') => void;
  applyCustomPomo: (focusMin: number, shortMin: number, longMin?: number) => void;
  focusTaskNow: (taskId: string, minutes?: number) => void;

  // Tasks
  addTask: (input: {
    title: string;
    parentId?: string | null;
    due?: string;
    priority?: Priority;
    notes?: string;
  }) => Task | null;
  updateTask: (id: string, patch: Partial<Pick<Task, 'title' | 'notes' | 'due' | 'priority' | 'status' | 'parentId'>>) => void;
  toggleTaskDone: (id: string) => void;
  deleteTask: (id: string) => void;
  reorderTask: (dragId: string, targetId: string) => void;

  // Events
  addEvent: (input: {
    title: string;
    date: string;
    time?: string;
    endTime?: string;
    allDay?: boolean;
    location?: string;
    notes?: string;
    color?: EventColor;
  }) => CalEvent | null;
  updateEvent: (id: string, patch: Partial<Omit<CalEvent, 'id'>>) => void;
  deleteEvent: (id: string) => void;
  moveEventToDate: (id: string, newDate: string) => void;
  importICSString: (text: string, fileName?: string) => void;

  // Memo
  setMemo: (val: string) => void;

  // AI
  aiBusy: boolean;
  ollamaOnline: boolean;
  ollamaModels: string[];
  aiApiKeyConfigured: boolean;
  saveAiApiKey: (key: string) => Promise<{ ok: boolean; configured: boolean; error?: string }>;
  testAI: (draftApiKey?: string) => Promise<{ online: boolean; models?: string[]; error?: string }>;
  sendChat: (text: string) => Promise<void>;
  applyAction: (messageId: string, actionId: string) => void;
  dismissAction: (messageId: string, actionId: string) => void;
  undoAction: (messageId: string, actionId: string) => void;
  clearChat: () => void;

  // Persistence status
  saveState: SaveState;
  retrySave: () => void;

  // Music (persistent across modes)
  musicPlaying: boolean;
  musicTime: number;
  musicDuration: number;
  musicSeek: (sec: number) => void;
  musicToggle: () => void;
  musicStep: (delta: number) => void;
  musicSelect: (index: number) => void;
  musicSetVolume: (vol: number) => void;
  musicSetSyncFocus: (on: boolean) => void;
  musicSetShuffle: (on: boolean) => void;
  musicLevels: number[];
  ambientSetLevel: (id: AmbientSoundId, level: number) => void;
  ambientApplyPreset: (levels: Partial<AmbientLevels>) => void;
  ambientClearAll: () => void;
  ambientActiveCount: number;

  // Settings & Data
  updateSettings: (patch: Partial<WorkbenchSettings>) => void;
  setCompanion: (c: CompanionId) => void;
  setSanctuaryScene: (s: SanctuaryScene) => void;
  exportBackupJson: () => void;
  importBackupJson: (raw: string) => boolean;
  loadDemoData: () => void;
  clearWorkspaceData: () => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (text: string, tone?: 'info' | 'ok' | 'warn') => void;
}

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);

export function WorkbenchProvider({ children }: { children: React.ReactNode }) {
  const [data, setDataRaw] = useState<WorkbenchData>(() => loadWorkbenchData());
  const [mode, setMode] = useState<AppMode>('atelier');
  const [surface, setSurface] = useState<Surface>('overview');
  const [aiOpen, setAiOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [zenOpen, setZenOpen] = useState<boolean>(false);

  const [expression, setExpression] = useState<Expression>('normal');
  const exprTimerRef = useRef<number>(0);

  const [today, setToday] = useState<string>(() => dayKey());
  const [sceneTransition, setSceneTransition] = useState<SceneTransitionState | null>(null);
  const switchSeqRef = useRef<number>(0);
  const veilFadeTimerRef = useRef<number>(0);
  const [aiBusy, setAiBusy] = useState<boolean>(false);
  const [ollamaOnline, setOllamaOnline] = useState<boolean>(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [aiApiKeyConfigured, setAiApiKeyConfigured] = useState<boolean>(false);
  const [saveState, setSaveState] = useState<SaveState>(() => getSaveState());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Music player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const shuffleBagRef = useRef<number[]>([]);
  const shuffleHistoryRef = useRef<number[]>([]);
  const ambientAudiosRef = useRef<Partial<Record<AmbientSoundId, HTMLAudioElement>>>({});
  const [musicPlaying, setMusicPlaying] = useState<boolean>(false);
  const [musicLevels, setMusicLevels] = useState<number[]>([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);

  const dataRef = useRef(data);
  dataRef.current = data;
  const aiApiKeyConfiguredRef = useRef(aiApiKeyConfigured);
  aiApiKeyConfiguredRef.current = aiApiKeyConfigured;

  const hydratedRef = useRef(false);
  const localDirtyVersionRef = useRef(0);
  const lastPersistedDirtyVersionRef = useRef(0);
  const pendingRemovesRef = useRef<{ tasks: string[]; events: string[]; clearAiMessages: boolean }>({
    tasks: [],
    events: [],
    clearAiMessages: false,
  });

  // Local state mutations always mark state dirty; remote hydration/polling call setDataRaw directly.
  const setData = useCallback((updater: React.SetStateAction<WorkbenchData>) => {
    if (typeof updater === 'function') {
      setDataRaw((prev) => {
        const next = updater(prev);
        if (Object.is(next, prev)) return prev;
        localDirtyVersionRef.current += 1;
        return next;
      });
    } else {
      localDirtyVersionRef.current += 1;
      setDataRaw(updater);
    }
  }, []);

  useEffect(() => {
    return subscribeSaveState((next) => {
      setSaveState(next);
    });
  }, []);

  const retrySave = useCallback(() => {
    retrySaveNow();
  }, []);

  const pushToast = useCallback((text: string, tone: 'info' | 'ok' | 'warn' = 'info') => {
    const id = newId();
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const triggerExpression = useCallback((expr: Expression, durationMs = 2600) => {
    window.clearTimeout(exprTimerRef.current);
    setExpression(expr);
    if (expr !== 'normal') {
      exprTimerRef.current = window.setTimeout(() => setExpression('normal'), durationMs);
    }
  }, []);

  // Hydrate canonical store from data/workbench.json on mount
  useEffect(() => {
    let active = true;
    void loadFromDisk().then((res) => {
      if (!active) return;
      hydratedRef.current = true;
      setAiApiKeyConfigured(res.aiApiKeyConfigured);
      if (localDirtyVersionRef.current === 0) {
        setDataRaw(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist dirty local edits to disk (debounced >= 300ms) + best-effort localStorage mirror
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (localDirtyVersionRef.current === lastPersistedDirtyVersionRef.current) return;
    lastPersistedDirtyVersionRef.current = localDirtyVersionRef.current;
    const pending = pendingRemovesRef.current;
    const opts =
      pending.tasks.length || pending.events.length || pending.clearAiMessages
        ? {
            removeTaskIds: pending.tasks.length ? [...pending.tasks] : undefined,
            removeEventIds: pending.events.length ? [...pending.events] : undefined,
            clearAiMessages: pending.clearAiMessages || undefined,
          }
        : undefined;
    pendingRemovesRef.current = { tasks: [], events: [], clearAiMessages: false };
    saveWorkbenchData(data, opts);
  }, [data]);

  // Poll data/workbench.json every 3 s in dev so external edits appear automatically
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let cancelled = false;

    const isModalFieldFocused = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return false;
      return Boolean(el.closest('[role="dialog"], [data-modal="true"]'));
    };

    const poll = async () => {
      if (cancelled || !hydratedRef.current) return;
      if (hasPendingSave() || Date.now() - getLastLocalEditAt() < 2000) return;
      if (isModalFieldFocused()) return;

      const remote = await pollWorkbenchData();
      if (cancelled || !remote) return;
      if (hasPendingSave() || Date.now() - getLastLocalEditAt() < 2000) return;
      if (isModalFieldFocused()) return;

      setAiApiKeyConfigured(remote.aiApiKeyConfigured);
      if (remote.rev !== getLastKnownRev()) {
        setLastKnownRev(remote.rev);
        setDataRaw((prev) => {
          if (prev.pomo.status === 'running') {
            return {
              ...prev,
              rev: remote.rev,
              tasks: remote.data.tasks,
              events: remote.data.events,
              memo: remote.data.memo,
              settings: remote.data.settings,
            };
          }
          return { ...remote.data, rev: remote.rev };
        });
      }
    };

    const id = window.setInterval(() => {
      void poll();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const paletteTransitionTimerRef = useRef<number>(0);
  const prevPaletteRef = useRef<Palette | null>(null);
  const prevThemeRef = useRef<WorkbenchSettings['theme'] | null>(null);

  // Apply theme, room-driven palette, and deliberate room-threshold transitions to <html>
  const activePalette: Palette =
    data.settings.sanctuaryScene === 'whale-bedroom' ? 'whale' : 'claude';

  useEffect(() => {
    const root = document.documentElement;
    const prevPalette = prevPaletteRef.current;
    const prevTheme = prevThemeRef.current;
    const paletteChanged = prevPalette !== null && prevPalette !== activePalette;
    const themeChanged = prevTheme !== null && prevTheme !== data.settings.theme;

    if (paletteChanged || themeChanged) {
      window.clearTimeout(paletteTransitionTimerRef.current);
      root.classList.remove('palette-transitioning', 'theme-transitioning');
      delete root.dataset.paletteShift;

      // Force reflow so rapid consecutive room switches restart the threshold glide cleanly
      void root.offsetWidth;

      if (paletteChanged) {
        root.classList.add('palette-transitioning');
        root.dataset.paletteShift = activePalette;
        paletteTransitionTimerRef.current = window.setTimeout(() => {
          root.classList.remove('palette-transitioning');
          delete root.dataset.paletteShift;
        }, 950);
      } else {
        root.classList.add('theme-transitioning');
        paletteTransitionTimerRef.current = window.setTimeout(() => {
          root.classList.remove('theme-transitioning');
        }, 460);
      }
    }

    root.dataset.theme = data.settings.theme;
    root.dataset.palette = activePalette;
    root.lang = data.settings.lang;

    // Sync PWA / iPadOS top chrome theme-color to --bg-elevated so it blends seamlessly with the header
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      const bgHex =
        activePalette === 'whale'
          ? data.settings.theme === 'dark'
            ? '#091320'
            : '#f5f9fc'
          : data.settings.theme === 'dark'
            ? '#111013'
            : '#faf8f4';
      themeColorMeta.setAttribute('content', bgHex);
    }

    prevPaletteRef.current = activePalette;
    prevThemeRef.current = data.settings.theme;
  }, [activePalette, data.settings.theme, data.settings.lang]);

  useEffect(() => {
    return () => window.clearTimeout(paletteTransitionTimerRef.current);
  }, []);

  // Ping local Ollama or reflect configured remote API status
  useEffect(() => {
    if (data.settings.aiProvider !== 'ollama') {
      const ready = Boolean(aiApiKeyConfigured && data.settings.aiApiBaseUrl.trim());
      setOllamaOnline(ready);
      return;
    }
    let active = true;
    void pingOllama(data.settings.ollamaUrl).then((res) => {
      if (!active) return;
      setOllamaOnline(res.online);
      setOllamaModels(res.models);
      if (res.online && res.models.length > 0 && !dataRef.current.settings.aiModel.trim()) {
        setData((prev) =>
          prev.settings.aiModel.trim()
            ? prev
            : { ...prev, settings: { ...prev.settings, aiModel: res.models[0] } },
        );
      }
    });
    return () => {
      active = false;
    };
  }, [data.settings.aiProvider, data.settings.ollamaUrl, data.settings.aiApiBaseUrl, aiApiKeyConfigured]);

  const saveAiApiKey = useCallback(async (key: string) => {
    const res = await saveServerAiApiKey(key);
    if (res.ok) {
      setAiApiKeyConfigured(res.configured);
    }
    return res;
  }, []);

  const testAI = useCallback(async (draftApiKey?: string) => {
    // Ensure any freshly edited custom Base URL is persisted so the proxy allowlist sees it.
    await flushPendingSave();
    const s = dataRef.current.settings;
    const res = await testAIConnection({
      provider: s.aiProvider,
      ollamaUrl: s.ollamaUrl,
      apiBaseUrl: s.aiApiBaseUrl,
      apiKey: draftApiKey ?? '',
      apiKeyConfigured: aiApiKeyConfiguredRef.current,
      apiModel: s.aiApiModel,
    });
    setOllamaOnline(res.online);
    if (s.aiProvider === 'ollama' && res.models) {
      setOllamaModels(res.models);
    }
    return res;
  }, []);

  // Global keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+Shift+S) — suppressed during active Focus Lock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const cur = dataRef.current;
      const focusLocked =
        cur.settings.focusLock &&
        cur.pomo.phase === 'focus' &&
        (cur.pomo.status === 'running' || cur.pomo.status === 'paused');
      if (focusLocked) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setMode((m) => (m === 'atelier' ? 'sanctuary' : 'atelier'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Pomodoro tick & completion check (INV-2: derived from timestamps)
  const completePomodoro = useCallback(() => {
    const cur = dataRef.current;
    const p = cur.pomo;
    const wasFocus = p.phase === 'focus';
    const task = cur.tasks.find((item) => item.id === p.taskId);
    const { next, completedCycle } = advancePomodoroPhase(p, cur.settings, Date.now());
    const mins = Math.max(1, Math.round(p.plannedSec / 60));

    if (cur.settings.soundEnabled) playCompletionChime();
    if (cur.settings.notificationsEnabled) {
      sendDesktopNotification(
        wasFocus ? 'Focus round complete' : 'Break finished',
        wasFocus
          ? `${mins} min logged${task ? ` · ${task.title}` : ''}. Time for a break.`
          : 'Ready for the next focus round.',
      );
    }

    if (wasFocus) {
      triggerExpression('smiling', 4000);
      pushToast(
        cur.settings.lang === 'zh'
          ? `完成第 ${p.round} 轮专注（${mins} 分钟），自动进入休息`
          : `Round ${p.round} focus complete (${mins}m). Starting break.`,
        'ok',
      );
    } else {
      pushToast(
        cur.settings.lang === 'zh' ? '休息结束，准备好开始下一轮专注！' : 'Break complete — ready for next round!',
        'info',
      );
    }

    setData((prev) => {
      const nextLogs = wasFocus
        ? [
            {
              id: newId(),
              day: dayKey(),
              minutes: mins,
              taskId: p.taskId,
              taskTitle: task?.title ?? '',
              completedAt: Date.now(),
            },
            ...prev.pomoLogs,
          ]
        : prev.pomoLogs;

      const sysMsg: AIMessage = {
        id: newId(),
        role: 'sys',
        text: wasFocus
          ? prev.settings.lang === 'zh'
            ? `完成第 ${p.round} 轮专注 · ${mins} 分钟${task ? ` · ${task.title}` : ''}`
            : `Completed Round ${p.round} · ${mins}m${task ? ` · ${task.title}` : ''}`
          : completedCycle
            ? prev.settings.lang === 'zh'
              ? `全部 ${prev.settings.rounds} 轮已完成！`
              : `Full ${prev.settings.rounds}-round cycle complete!`
            : prev.settings.lang === 'zh'
              ? '休息结束，可开始下一轮专注。'
              : 'Break ended — ready for the next round.',
        createdAt: Date.now(),
      };

      return {
        ...prev,
        pomo: next,
        pomoLogs: nextLogs,
        aiMessages: [...prev.aiMessages.slice(-49), sysMsg],
      };
    });
  }, [pushToast, triggerExpression]);

  // Schedule exact end-time timeout + visibilitychange check for background-tab completion accuracy
  useEffect(() => {
    const p = data.pomo;
    setClockCadence(p.status === 'running');
    if (p.status !== 'running') return;

    let completed = false;
    const checkCompletion = () => {
      if (completed) return;
      const curPomo = dataRef.current.pomo;
      if (curPomo.status !== 'running') return;
      if (getRemainingMs(curPomo, Date.now()) <= 0) {
        completed = true;
        syncClockNow();
        completePomodoro();
      }
    };

    const remaining = getRemainingMs(p, Date.now());
    if (remaining <= 0) {
      checkCompletion();
      return;
    }

    const timeoutId = window.setTimeout(checkCompletion, remaining + 25);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClockNow();
        checkCompletion();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [data.pomo, completePomodoro]);

  // Roll `today` forward at local midnight (and on tab resume) without polling every 250ms
  useEffect(() => {
    let timerId = 0;
    const scheduleMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      const delay = Math.max(1000, nextMidnight.getTime() - now.getTime());
      timerId = window.setTimeout(() => {
        setToday(dayKey());
        scheduleMidnight();
      }, delay);
    };
    scheduleMidnight();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const curDay = dayKey();
        setToday((prev) => (prev === curDay ? prev : curDay));
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Warm the alternate companion's room assets during browser idle time
  useEffect(() => {
    return warmCompanionAssets(data.settings.sanctuaryScene);
  }, [data.settings.sanctuaryScene]);

  useEffect(() => {
    return () => window.clearTimeout(veilFadeTimerRef.current);
  }, []);

  const focusStats = useMemo(() => computeFocusStats(data.pomoLogs), [data.pomoLogs, today]);

  const drawNextShuffledIndex = useCallback((currentIdx: number): number => {
    const total = MUSIC_TRACKS.length;
    if (total <= 1) return 0;
    let bag = shuffleBagRef.current.filter((i) => i >= 0 && i < total && i !== currentIdx);
    if (bag.length === 0) {
      bag = Array.from({ length: total }, (_, i) => i).filter((i) => i !== currentIdx);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    const next = bag.pop()!;
    shuffleBagRef.current = bag;
    return next;
  }, []);

  // Persistent Audio Element for Lofi Music Deck
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.crossOrigin = 'anonymous';
    audioRef.current = audio;

    const onEnded = () => {
      const currentIdx = musicIndex(dataRef.current.settings.music.trackIndex);
      const isShuffle = Boolean(dataRef.current.settings.music.shuffle);
      let nextIdx: number;
      if (isShuffle) {
        shuffleHistoryRef.current = [...shuffleHistoryRef.current.slice(-39), currentIdx];
        nextIdx = drawNextShuffledIndex(currentIdx);
      } else {
        nextIdx = (currentIdx + 1) % MUSIC_TRACKS.length;
      }
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, music: { ...prev.settings.music, trackIndex: MUSIC_TRACKS[nextIdx].slot } },
      }));
      audio.src = `/assets/music/${MUSIC_TRACKS[nextIdx].id}.m4a`;
      void audio.play().catch(() => undefined);
    };
    const onPlay = () => setMusicPlaying(true);
    const onPause = () => setMusicPlaying(false);

    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.pause();
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, [drawNextShuffledIndex]);

  const ensureAudioAnalyser = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || analyserRef.current) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const src = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      analyserRef.current = analyser;
      freqRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      audio.addEventListener('play', () => {
        if (ctx.state === 'suspended') void ctx.resume();
      });
    } catch {
      // Fallback visualizer animation will run
    }
  }, []);

  // Equalizer animation loop when playing
  useEffect(() => {
    if (!musicPlaying) {
      setMusicLevels([0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08]);
      return;
    }
    let raf = 0;
    let lastTick = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - lastTick < 55) return;
      lastTick = t;
      const analyser = analyserRef.current;
      const freq = freqRef.current;
      const next: number[] = [];
      if (analyser && freq) {
        analyser.getByteFrequencyData(freq);
        const bins = [1, 2, 4, 6, 9, 13, 18, 25];
        for (let i = 0; i < 8; i++) {
          const val = (freq[bins[i]] ?? 0) / 255;
          next.push(Math.max(0.1, Math.min(1, Math.pow(val, 1.35))));
        }
      } else {
        for (let i = 0; i < 8; i++) {
          const v = 0.35 + 0.32 * Math.sin(t / 190 + i * 1.1) + 0.18 * Math.cos(t / 110 + i * 0.6);
          next.push(Math.max(0.12, Math.min(0.95, v)));
        }
      }
      setMusicLevels(next);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [musicPlaying]);

  // Sync music volume
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = Math.pow(data.settings.music.volume / 100, 1.5) * 0.9;
  }, [data.settings.music.volume]);

  // Auto-sync music with Pomodoro focus if enabled
  useEffect(() => {
    if (!data.settings.music.syncWithFocus) return;
    const audio = audioRef.current;
    if (!audio) return;
    const focusing = data.pomo.status === 'running' && data.pomo.phase === 'focus';
    if (focusing && audio.paused) {
      const tr = MUSIC_TRACKS[musicIndex(data.settings.music.trackIndex)];
      if (!audio.src || !audio.src.includes(tr.id)) {
        audio.src = `/assets/music/${tr.id}.m4a`;
      }
      ensureAudioAnalyser();
      void audio.play().catch(() => undefined);
    } else if (!focusing && !audio.paused) {
      audio.pause();
    }
  }, [data.pomo.status, data.pomo.phase, data.settings.music.syncWithFocus, data.settings.music.trackIndex, ensureAudioAnalyser]);

  const playTrackIndex = useCallback(
    (index: number) => {
      const safe = ((index % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
      shuffleBagRef.current = shuffleBagRef.current.filter((i) => i !== safe);
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, music: { ...prev.settings.music, trackIndex: MUSIC_TRACKS[safe].slot } },
      }));
      const audio = audioRef.current;
      if (!audio) return;
      ensureAudioAnalyser();
      audio.src = `/assets/music/${MUSIC_TRACKS[safe].id}.m4a`;
      void audio.play().catch(() => undefined);
    },
    [ensureAudioAnalyser],
  );

  const musicSelect = useCallback(
    (index: number) => {
      const currentIdx = musicIndex(dataRef.current.settings.music.trackIndex);
      const safe = ((index % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
      if (safe !== currentIdx) {
        shuffleHistoryRef.current = [...shuffleHistoryRef.current.slice(-39), currentIdx];
      }
      playTrackIndex(safe);
    },
    [playTrackIndex],
  );

  const musicToggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      const tr = MUSIC_TRACKS[musicIndex(dataRef.current.settings.music.trackIndex)];
      if (!audio.src || !audio.src.includes(tr.id)) {
        audio.src = `/assets/music/${tr.id}.m4a`;
      }
      ensureAudioAnalyser();
      void audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
  }, [ensureAudioAnalyser]);

  const musicStep = useCallback(
    (delta: number) => {
      const currentIdx = musicIndex(dataRef.current.settings.music.trackIndex);
      const isShuffle = Boolean(dataRef.current.settings.music.shuffle);
      if (isShuffle && MUSIC_TRACKS.length > 1) {
        if (delta < 0) {
          const hist = shuffleHistoryRef.current;
          while (hist.length > 0) {
            const prevIdx = hist.pop()!;
            if (prevIdx !== currentIdx && prevIdx >= 0 && prevIdx < MUSIC_TRACKS.length) {
              playTrackIndex(prevIdx);
              return;
            }
          }
          playTrackIndex(drawNextShuffledIndex(currentIdx));
          return;
        }
        shuffleHistoryRef.current = [...shuffleHistoryRef.current.slice(-39), currentIdx];
        playTrackIndex(drawNextShuffledIndex(currentIdx));
        return;
      }
      playTrackIndex(currentIdx + delta);
    },
    [drawNextShuffledIndex, playTrackIndex],
  );

  const musicSetVolume = useCallback((vol: number) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, music: { ...prev.settings.music, volume: Math.max(0, Math.min(100, vol)) } },
    }));
  }, []);

  const musicSetSyncFocus = useCallback((on: boolean) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, music: { ...prev.settings.music, syncWithFocus: on } },
    }));
  }, []);

  const musicSetShuffle = useCallback((on: boolean) => {
    if (on) {
      shuffleBagRef.current = [];
    }
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, music: { ...prev.settings.music, shuffle: on } },
    }));
  }, []);

  // Multi-layer persistent ambient soundscape engine
  const syncAmbientAudios = useCallback((levels: AmbientLevels) => {
    const map = ambientAudiosRef.current;
    for (const def of AMBIENT_SOUNDS) {
      const val = Math.max(0, Math.min(100, Math.round(levels[def.id] ?? 0)));
      if (val > 0) {
        let el = map[def.id];
        if (!el) {
          el = new Audio(`/assets/ambient/field/${def.id}.m4a`);
          el.loop = true;
          el.preload = 'auto';
          map[def.id] = el;
        }
        el.volume = Math.pow(val / 100, 1.45) * 0.9;
        if (el.paused) {
          void el.play().catch(() => undefined);
        }
      } else {
        const el = map[def.id];
        if (el && !el.paused) {
          el.pause();
        }
      }
    }
  }, []);

  useEffect(() => {
    const levels = data.settings.music.ambient ?? DEFAULT_AMBIENT_LEVELS;
    syncAmbientAudios(levels);
  }, [data.settings.music.ambient, syncAmbientAudios]);

  // If saved ambient layers were blocked by browser autoplay on initial page load, resume on first user interaction
  useEffect(() => {
    const unlock = () => {
      const levels = dataRef.current.settings.music.ambient ?? DEFAULT_AMBIENT_LEVELS;
      const anyActive = AMBIENT_SOUNDS.some((d) => (levels[d.id] ?? 0) > 0);
      if (anyActive) syncAmbientAudios(levels);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [syncAmbientAudios]);

  useEffect(() => {
    const map = ambientAudiosRef.current;
    return () => {
      for (const el of Object.values(map)) {
        if (el) el.pause();
      }
    };
  }, []);

  const ambientSetLevel = useCallback(
    (id: AmbientSoundId, level: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(level)));
      const nextAmbient: AmbientLevels = {
        ...DEFAULT_AMBIENT_LEVELS,
        ...(dataRef.current.settings.music.ambient ?? {}),
        [id]: clamped,
      };
      syncAmbientAudios(nextAmbient);
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          music: {
            ...prev.settings.music,
            ambient: {
              ...DEFAULT_AMBIENT_LEVELS,
              ...(prev.settings.music.ambient ?? {}),
              [id]: clamped,
            },
          },
        },
      }));
    },
    [syncAmbientAudios],
  );

  const ambientApplyPreset = useCallback(
    (preset: Partial<AmbientLevels>) => {
      const nextAmbient: AmbientLevels = { ...DEFAULT_AMBIENT_LEVELS };
      for (const def of AMBIENT_SOUNDS) {
        const raw = preset[def.id];
        if (typeof raw === 'number') {
          nextAmbient[def.id] = Math.max(0, Math.min(100, Math.round(raw)));
        }
      }
      syncAmbientAudios(nextAmbient);
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          music: { ...prev.settings.music, ambient: nextAmbient },
        },
      }));
    },
    [syncAmbientAudios],
  );

  const ambientClearAll = useCallback(() => {
    const cleared: AmbientLevels = { ...DEFAULT_AMBIENT_LEVELS };
    syncAmbientAudios(cleared);
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        music: { ...prev.settings.music, ambient: cleared },
      },
    }));
  }, [syncAmbientAudios]);

  const ambientActiveCount = useMemo(() => {
    const levels = data.settings.music.ambient ?? DEFAULT_AMBIENT_LEVELS;
    return AMBIENT_SOUNDS.filter((d) => (levels[d.id] ?? 0) > 0).length;
  }, [data.settings.music.ambient]);

  // Pomodoro actions
  const startOrResumePomo = useCallback(() => {
    const now = Date.now();
    setData((prev) => {
      const p = prev.pomo;
      if (p.status === 'idle') {
        return {
          ...prev,
          pomo: { ...p, status: 'running', startedAt: now, pausedAt: 0, accruedPauseMs: 0 },
        };
      }
      if (p.status === 'paused') {
        return {
          ...prev,
          pomo: {
            ...p,
            status: 'running',
            accruedPauseMs: p.accruedPauseMs + Math.max(0, now - p.pausedAt),
            pausedAt: 0,
          },
        };
      }
      return prev;
    });
    syncClockNow(now);
  }, []);

  const pausePomo = useCallback(() => {
    const now = Date.now();
    setData((prev) => {
      if (prev.pomo.status !== 'running') return prev;
      return { ...prev, pomo: { ...prev.pomo, status: 'paused', pausedAt: now } };
    });
    syncClockNow(now);
  }, []);

  const resetPomo = useCallback(() => {
    setData((prev) => ({
      ...prev,
      pomo: createIdlePomodoro('focus', prev.settings.focusSec, prev.pomo.taskId, 1),
    }));
  }, []);

  const skipPomoPhase = useCallback(() => {
    setData((prev) => {
      const { next } = advancePomodoroPhase(prev.pomo, prev.settings, Date.now());
      return { ...prev, pomo: next };
    });
  }, []);

  const bindPomoTask = useCallback((taskId: string) => {
    setData((prev) => ({ ...prev, pomo: { ...prev.pomo, taskId } }));
  }, []);

  const applyPomoPreset = useCallback((preset: '25' | '50' | '15' | '90') => {
    const cfg = PRESETS[preset];
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        preset,
        focusSec: cfg.focusSec,
        shortSec: cfg.shortSec,
        longSec: cfg.longSec,
        rounds: cfg.rounds,
        longEvery: cfg.longEvery,
      },
      pomo: createIdlePomodoro('focus', cfg.focusSec, prev.pomo.taskId, 1),
    }));
  }, []);

  const applyCustomPomo = useCallback(
    (focusMin: number, shortMin: number, longMin?: number) => {
      const fMin = Math.max(1, Math.min(180, Math.round(focusMin) || 25));
      const sMin = Math.max(1, Math.min(60, Math.round(shortMin) || 5));
      const lMin = Math.max(1, Math.min(90, Math.round(longMin ?? Math.min(60, sMin * 3)) || 15));
      const focusSec = fMin * 60;
      const shortSec = sMin * 60;
      const longSec = lMin * 60;

      setData((prev) => {
        const nextPomo =
          prev.pomo.status === 'idle'
            ? createIdlePomodoro(
                prev.pomo.phase,
                prev.pomo.phase === 'focus'
                  ? focusSec
                  : prev.pomo.phase === 'short_break'
                    ? shortSec
                    : longSec,
                prev.pomo.taskId,
                prev.pomo.round,
              )
            : prev.pomo;

        return {
          ...prev,
          settings: {
            ...prev.settings,
            preset: 'custom',
            focusSec,
            shortSec,
            longSec,
          },
          pomo: nextPomo,
        };
      });

      const isZh = dataRef.current.settings.lang === 'zh';
      pushToast(
        isZh
          ? `已设置自定义番茄：专注 ${fMin} 分 / 休息 ${sMin} 分`
          : `Custom timer set: ${fMin}m focus / ${sMin}m break`,
        'ok',
      );
    },
    [pushToast],
  );

  const focusTaskNow = useCallback(
    (taskId: string, minutes?: number) => {
      const now = Date.now();
      setData((prev) => ({
        ...prev,
        pomo: {
          status: 'running',
          phase: 'focus',
          plannedSec: minutes ? minutes * 60 : prev.settings.focusSec,
          startedAt: now,
          pausedAt: 0,
          accruedPauseMs: 0,
          taskId,
          round: prev.pomo.round || 1,
        },
      }));
      syncClockNow(now);
      triggerExpression('smiling', 2000);
    },
    [triggerExpression],
  );

  // Tasks CRUD
  const addTask = useCallback(
    (input: { title: string; parentId?: string | null; due?: string; priority?: Priority; notes?: string }): Task | null => {
      const title = input.title.trim();
      if (!title) return null;
      const now = Date.now();
      const siblings = dataRef.current.tasks.filter((t) => t.parentId === (input.parentId ?? null));
      const minOrder = siblings.reduce((min, t) => Math.min(min, t.sortOrder), 1000);
      const task: Task = {
        id: newId(),
        parentId: input.parentId ?? null,
        title,
        notes: input.notes ?? '',
        status: 'todo',
        priority: input.priority ?? 0,
        due: input.due ?? '',
        sortOrder: siblings.length ? minOrder - 1000 : 1000,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
        version: 1,
      };
      setData((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
      return task;
    },
    [],
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Pick<Task, 'title' | 'notes' | 'due' | 'priority' | 'status' | 'parentId'>>) => {
      const now = Date.now();
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t;
          const nextStatus: TaskStatus = patch.status ?? t.status;
          return {
            ...t,
            ...patch,
            completedAt: nextStatus === 'done' ? t.completedAt ?? now : null,
            updatedAt: now,
            version: t.version + 1,
          };
        }),
      }));
    },
    [],
  );

  const toggleTaskDone = useCallback(
    (id: string) => {
      const now = Date.now();
      const target = dataRef.current.tasks.find((t) => t.id === id);
      const becomingDone = target && target.status !== 'done';
      if (becomingDone) triggerExpression('smiling', 2200);
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t;
          const nextDone = t.status !== 'done';
          return {
            ...t,
            status: nextDone ? 'done' : 'todo',
            completedAt: nextDone ? now : null,
            updatedAt: now,
            version: t.version + 1,
          };
        }),
      }));
    },
    [triggerExpression],
  );

  const deleteTask = useCallback((id: string) => {
    setData((prev) => {
      // Remove task and any nested descendants
      const toRemove = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const t of prev.tasks) {
          if (t.parentId && toRemove.has(t.parentId) && !toRemove.has(t.id)) {
            toRemove.add(t.id);
            changed = true;
          }
        }
      }
      pendingRemovesRef.current.tasks.push(...toRemove);
      return {
        ...prev,
        tasks: prev.tasks.filter((t) => !toRemove.has(t.id)),
      };
    });
  }, []);

  const reorderTask = useCallback((dragId: string, targetId: string) => {
    if (dragId === targetId) return;
    setData((prev) => {
      const dragTask = prev.tasks.find((t) => t.id === dragId);
      const targetTask = prev.tasks.find((t) => t.id === targetId);
      if (!dragTask || !targetTask || dragTask.parentId !== targetTask.parentId) return prev;
      const siblings = prev.tasks
        .filter((t) => t.parentId === targetTask.parentId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const targetIdx = siblings.findIndex((t) => t.id === targetId);
      const dragIdx = siblings.findIndex((t) => t.id === dragId);
      if (targetIdx < 0 || dragIdx < 0) return prev;

      let newOrder: number;
      if (dragIdx > targetIdx) {
        const before = siblings[targetIdx - 1];
        newOrder = before ? (before.sortOrder + targetTask.sortOrder) / 2 : targetTask.sortOrder - 1000;
      } else {
        const after = siblings[targetIdx + 1];
        newOrder = after ? (targetTask.sortOrder + after.sortOrder) / 2 : targetTask.sortOrder + 1000;
      }

      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === dragId ? { ...t, sortOrder: newOrder, updatedAt: Date.now(), version: t.version + 1 } : t,
        ),
      };
    });
  }, []);

  // Events CRUD
  const addEvent = useCallback(
    (input: {
      title: string;
      date: string;
      time?: string;
      endTime?: string;
      allDay?: boolean;
      location?: string;
      notes?: string;
      color?: EventColor;
    }): CalEvent | null => {
      const title = input.title.trim();
      if (!title) return null;
      const ev: CalEvent = {
        id: newId(),
        title,
        notes: input.notes ?? '',
        date: input.date,
        time: input.allDay ? '' : input.time ?? '',
        endTime: input.allDay ? '' : input.endTime ?? '',
        allDay: Boolean(input.allDay || !input.time),
        location: input.location ?? '',
        color: input.color ?? 'brass',
        src: 'manual',
        createdAt: Date.now(),
        version: 1,
      };
      setData((prev) => ({ ...prev, events: [...prev.events, ev] }));
      return ev;
    },
    [],
  );

  const updateEvent = useCallback((id: string, patch: Partial<Omit<CalEvent, 'id'>>) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, ...patch, version: e.version + 1 } : e)),
    }));
  }, []);

  const deleteEvent = useCallback((id: string) => {
    pendingRemovesRef.current.events.push(id);
    setData((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
  }, []);

  const moveEventToDate = useCallback(
    (id: string, newDate: string) => {
      setData((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === id ? { ...e, date: newDate, version: e.version + 1 } : e)),
      }));
      pushToast(
        dataRef.current.settings.lang === 'zh' ? `日程已移动至 ${newDate}` : `Event rescheduled to ${newDate}`,
        'ok',
      );
    },
    [pushToast],
  );

  const importICSString = useCallback(
    (text: string, fileName = 'calendar.ics') => {
      const res = parseICSImport(text, dataRef.current.events);
      if (res.total === 0) {
        pushToast(`No VEVENT entries found in ${fileName}`, 'warn');
        return;
      }
      if (res.newEvents.length > 0) {
        setData((prev) => ({ ...prev, events: [...prev.events, ...res.newEvents] }));
        triggerExpression('smiling', 2000);
      }
      const isZh = dataRef.current.settings.lang === 'zh';
      const summary = isZh
        ? `${fileName}：导入 ${res.added} 条 · 重复跳过 ${res.duplicates}${res.recurring ? ` · ${res.recurring} 条循环事件仅取首次` : ''}`
        : `${fileName}: imported ${res.added} · ${res.duplicates} skipped${res.recurring ? ` · ${res.recurring} recurring (first occurrence)` : ''}`;
      pushToast(summary, res.added > 0 ? 'ok' : 'info');
    },
    [pushToast, triggerExpression],
  );

  // Memo
  const setMemo = useCallback((val: string) => {
    setData((prev) => ({ ...prev, memo: val }));
  }, []);

  // Execute an AI Action Proposal (INV-7: audited in aiAudit + undoable)
  const executeProposal = useCallback(
    (proposal: AIActionProposal): AIActionProposal => {
      const cur = dataRef.current;
      const matchTask = (q?: string) => {
        const needle = (q ?? '').toLowerCase().trim();
        if (!needle) return undefined;
        const open = cur.tasks.filter((t) => t.status !== 'done' && t.status !== 'archived');
        return (
          open.find((t) => t.title.toLowerCase().includes(needle)) ||
          open.find((t) => needle.includes(t.title.toLowerCase()))
        );
      };

      if (proposal.op === 'add_task') {
        const created = addTask({
          title: proposal.args.title || 'New task',
          due: proposal.args.due || '',
          priority: (Math.min(3, Math.max(0, proposal.args.priority ?? 0)) as Priority),
        });
        if (!created) return { ...proposal, status: 'failed', error: 'Empty title' };
        return { ...proposal, status: 'applied', appliedEntityId: created.id };
      }

      if (proposal.op === 'complete_task') {
        const matched = matchTask(proposal.args.match);
        if (!matched) return { ...proposal, status: 'failed', error: `No open task matching "${proposal.args.match}"` };
        toggleTaskDone(matched.id);
        return { ...proposal, status: 'applied', appliedEntityId: matched.id, previousTaskSnapshot: matched };
      }

      if (proposal.op === 'delete_task') {
        const matched = matchTask(proposal.args.match);
        if (!matched) return { ...proposal, status: 'failed', error: `No task matching "${proposal.args.match}"` };
        deleteTask(matched.id);
        return { ...proposal, status: 'applied', appliedEntityId: matched.id, previousTaskSnapshot: matched };
      }

      if (proposal.op === 'add_event') {
        const created = addEvent({
          title: proposal.args.title || 'Event',
          date: proposal.args.date || dayKey(),
          time: proposal.args.time || '',
          allDay: !proposal.args.time,
          color: 'brass',
        });
        if (!created) return { ...proposal, status: 'failed', error: 'Empty event title' };
        return { ...proposal, status: 'applied', appliedEntityId: created.id };
      }

      if (proposal.op === 'start_pomodoro') {
        const mins = Math.max(1, Math.min(180, Number(proposal.args.minutes) || 25));
        const matched = proposal.args.match ? matchTask(proposal.args.match) : undefined;
        focusTaskNow(matched?.id ?? '', mins);
        return { ...proposal, status: 'applied', appliedEntityId: matched?.id };
      }

      return { ...proposal, status: 'failed', error: 'Unknown action' };
    },
    [addEvent, addTask, deleteTask, focusTaskNow, toggleTaskDone],
  );

  const applyAction = useCallback(
    (messageId: string, actionId: string) => {
      const msg = dataRef.current.aiMessages.find((m) => m.id === messageId);
      const act = msg?.actions?.find((a) => a.id === actionId);
      if (!act || act.status !== 'pending') return;
      const result = executeProposal(act);
      if (result.status === 'applied') triggerExpression('smiling', 2000);
      setData((prev) => ({
        ...prev,
        aiMessages: prev.aiMessages.map((m) =>
          m.id !== messageId
            ? m
            : { ...m, actions: m.actions?.map((a) => (a.id === actionId ? result : a)) },
        ),
        aiAudit: [result, ...prev.aiAudit].slice(0, 100),
      }));
    },
    [executeProposal, triggerExpression],
  );

  const dismissAction = useCallback((messageId: string, actionId: string) => {
    setData((prev) => ({
      ...prev,
      aiMessages: prev.aiMessages.map((m) =>
        m.id !== messageId
          ? m
          : {
              ...m,
              actions: m.actions?.map((a) => (a.id === actionId ? { ...a, status: 'dismissed' } : a)),
            },
      ),
    }));
  }, []);

  const undoAction = useCallback(
    (messageId: string, actionId: string) => {
      const msg = dataRef.current.aiMessages.find((m) => m.id === messageId);
      const act = msg?.actions?.find((a) => a.id === actionId);
      if (!act || act.status !== 'applied') return;

      if (act.op === 'add_task' && act.appliedEntityId) {
        deleteTask(act.appliedEntityId);
      } else if (act.op === 'add_event' && act.appliedEntityId) {
        deleteEvent(act.appliedEntityId);
      } else if (act.op === 'complete_task' && act.appliedEntityId) {
        updateTask(act.appliedEntityId, { status: act.previousTaskSnapshot?.status ?? 'todo' });
      } else if (act.op === 'delete_task' && act.previousTaskSnapshot) {
        const snap = act.previousTaskSnapshot;
        setData((prev) => ({ ...prev, tasks: [snap, ...prev.tasks] }));
      } else if (act.op === 'start_pomodoro') {
        resetPomo();
      }

      const reverted: AIActionProposal = { ...act, status: 'reverted' };
      setData((prev) => ({
        ...prev,
        aiMessages: prev.aiMessages.map((m) =>
          m.id !== messageId
            ? m
            : { ...m, actions: m.actions?.map((a) => (a.id === actionId ? reverted : a)) },
        ),
        aiAudit: [reverted, ...prev.aiAudit].slice(0, 100),
      }));
    },
    [deleteEvent, deleteTask, resetPomo, updateTask],
  );

  const sendChat = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || aiBusy) return;
      const cur = dataRef.current;
      const userMsg: AIMessage = {
        id: newId(),
        role: 'user',
        text: clean,
        createdAt: Date.now(),
      };
      setData((prev) => ({ ...prev, aiMessages: [...prev.aiMessages.slice(-49), userMsg] }));
      setAiBusy(true);

      const stats = computeFocusStats(cur.pomoLogs);
      const res = await sendAIMessage({
        userText: clean,
        history: cur.aiMessages,
        tasks: cur.tasks,
        events: cur.events,
        pomo: cur.pomo,
        todayMinutes: stats.todayMinutes,
        todaySessions: stats.todaySessions,
        companion: cur.settings.companion,
        provider: cur.settings.aiProvider,
        ollamaUrl: cur.settings.ollamaUrl,
        model: cur.settings.aiModel,
        apiBaseUrl: cur.settings.aiApiBaseUrl,
        apiKey: '',
        apiKeyConfigured: aiApiKeyConfiguredRef.current,
        apiModel: cur.settings.aiApiModel,
        lang: cur.settings.lang,
      });

      setOllamaOnline(res.viaBackend);
      let finalActions = res.actions;
      const auditAdds: AIActionProposal[] = [];

      if (cur.settings.aiAutoApply && finalActions.length > 0) {
        finalActions = finalActions.map((a) => {
          const applied = executeProposal(a);
          auditAdds.push(applied);
          return applied;
        });
      }

      const assistantMsg: AIMessage = {
        id: newId(),
        role: 'assistant',
        companion: cur.settings.companion,
        text: res.reply,
        actions: finalActions.length > 0 ? finalActions : undefined,
        createdAt: Date.now(),
      };

      setData((prev) => ({
        ...prev,
        aiMessages: [...prev.aiMessages.slice(-49), assistantMsg],
        aiAudit: auditAdds.length > 0 ? [...auditAdds, ...prev.aiAudit].slice(0, 100) : prev.aiAudit,
      }));
      setAiBusy(false);
      triggerExpression(finalActions.length > 0 ? 'smiling' : 'normal', 2500);
    },
    [aiBusy, executeProposal, triggerExpression],
  );

  const clearChat = useCallback(() => {
    pendingRemovesRef.current.clearAiMessages = true;
    setData((prev) => ({ ...prev, aiMessages: [] }));
  }, []);

  const applySettingsPatch = useCallback((patch: Partial<WorkbenchSettings>) => {
    setData((prev) => {
      let nextScene = patch.sanctuaryScene ?? prev.settings.sanctuaryScene;
      let nextPalette: Palette = nextScene === 'whale-bedroom' ? 'whale' : 'claude';
      let nextCompanion: CompanionId = patch.companion ?? prev.settings.companion;

      if (patch.palette !== undefined && patch.sanctuaryScene === undefined) {
        nextPalette = patch.palette;
        if (patch.palette === 'whale' && nextScene !== 'whale-bedroom') {
          nextScene = 'whale-bedroom';
        } else if (patch.palette === 'claude' && nextScene === 'whale-bedroom') {
          nextScene = 'claude-desk';
        }
        if (patch.companion === undefined) {
          nextCompanion = nextPalette === 'whale' ? 'deepseek' : 'claude';
        }
      } else if (patch.sanctuaryScene !== undefined && patch.companion === undefined) {
        nextCompanion = nextScene === 'whale-bedroom' ? 'deepseek' : 'claude';
      }

      return {
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
          aiApiKey: '',
          companion: nextCompanion,
          sanctuaryScene: nextScene,
          palette: nextPalette,
          music: patch.music ? { ...prev.settings.music, ...patch.music } : prev.settings.music,
        },
      };
    });
  }, []);

  const transitionToSceneWithPreload = useCallback(
    (targetScene: SanctuaryScene, patch: Partial<WorkbenchSettings>, afterSwitch?: () => void) => {
      const curScene = dataRef.current.settings.sanctuaryScene;
      const curPalette: Palette = curScene === 'whale-bedroom' ? 'whale' : 'claude';
      const targetPalette: Palette = targetScene === 'whale-bedroom' ? 'whale' : 'claude';
      const crossingCompanion = curPalette !== targetPalette;

      if (!crossingCompanion) {
        applySettingsPatch(patch);
        afterSwitch?.();
        return;
      }

      const seq = ++switchSeqRef.current;
      window.clearTimeout(veilFadeTimerRef.current);
      const alreadyReady = areSceneAssetsReady(targetScene);
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      setSceneTransition({ active: true, loading: !alreadyReady, targetPalette });

      const minVeilMs = reduced ? 0 : alreadyReady ? 140 : 240;
      const startedAt = performance.now();

      void preloadSceneAssets(targetScene).then(() => {
        if (switchSeqRef.current !== seq) return;
        const elapsed = performance.now() - startedAt;
        const waitMs = Math.max(0, minVeilMs - elapsed);
        window.setTimeout(() => {
          if (switchSeqRef.current !== seq) return;
          applySettingsPatch(patch);
          afterSwitch?.();
          requestAnimationFrame(() => {
            if (switchSeqRef.current !== seq) return;
            setSceneTransition((prev) => (prev ? { ...prev, active: false, loading: false } : null));
            veilFadeTimerRef.current = window.setTimeout(() => {
              if (switchSeqRef.current === seq) setSceneTransition(null);
            }, 360);
          });
        }, waitMs);
      });
    },
    [applySettingsPatch],
  );

  // Settings & Data Management
  const updateSettings = useCallback(
    (patch: Partial<WorkbenchSettings>) => {
      const cur = dataRef.current.settings;
      let nextScene = patch.sanctuaryScene ?? cur.sanctuaryScene;
      if (patch.palette !== undefined && patch.sanctuaryScene === undefined) {
        if (patch.palette === 'whale' && nextScene !== 'whale-bedroom') nextScene = 'whale-bedroom';
        else if (patch.palette === 'claude' && nextScene === 'whale-bedroom') nextScene = 'claude-desk';
      }
      const curPalette: Palette = cur.sanctuaryScene === 'whale-bedroom' ? 'whale' : 'claude';
      const nextPalette: Palette = nextScene === 'whale-bedroom' ? 'whale' : 'claude';
      if (curPalette !== nextPalette) {
        transitionToSceneWithPreload(nextScene, patch);
        return;
      }
      applySettingsPatch(patch);
    },
    [applySettingsPatch, transitionToSceneWithPreload],
  );

  const setCompanion = useCallback(
    (c: CompanionId) => {
      const curScene = dataRef.current.settings.sanctuaryScene;
      const nextScene: SanctuaryScene =
        c === 'deepseek'
          ? 'whale-bedroom'
          : curScene === 'claude-reading'
            ? 'claude-reading'
            : 'claude-desk';
      transitionToSceneWithPreload(
        nextScene,
        {
          companion: c,
          sanctuaryScene: nextScene,
          palette: c === 'deepseek' ? 'whale' : 'claude',
        },
        () => triggerExpression('smiling', 1800),
      );
    },
    [transitionToSceneWithPreload, triggerExpression],
  );

  const setSanctuaryScene = useCallback(
    (s: SanctuaryScene) => {
      transitionToSceneWithPreload(s, {
        sanctuaryScene: s,
        palette: s === 'whale-bedroom' ? 'whale' : 'claude',
        companion: s === 'whale-bedroom' ? 'deepseek' : 'claude',
      });
    },
    [transitionToSceneWithPreload],
  );

  const exportBackupJson = useCallback(() => {
    // Strip API key from exported backup files so secrets are never leaked accidentally.
    const sanitized: WorkbenchData = {
      ...dataRef.current,
      settings: {
        ...dataRef.current.settings,
        aiApiKey: '',
      },
    };
    const blob = new Blob([JSON.stringify(sanitized, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `workbench-backup-${dayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(
      dataRef.current.settings.lang === 'zh' ? '已导出 JSON 备份文件' : 'Exported JSON backup',
      'ok',
    );
  }, [pushToast]);

  const importBackupJson = useCallback(
    (raw: string): boolean => {
      const validated = validateImportedBackup(raw);
      if (!validated) {
        pushToast(
          dataRef.current.settings.lang === 'zh' ? '无效的备份 JSON 文件' : 'Invalid backup JSON file',
          'warn',
        );
        return false;
      }
      const nextTaskIds = new Set(validated.tasks.map((t) => t.id));
      const nextEventIds = new Set(validated.events.map((e) => e.id));
      pendingRemovesRef.current.tasks.push(
        ...dataRef.current.tasks.filter((t) => !nextTaskIds.has(t.id)).map((t) => t.id),
      );
      pendingRemovesRef.current.events.push(
        ...dataRef.current.events.filter((e) => !nextEventIds.has(e.id)).map((e) => e.id),
      );
      setData(validated);
      pushToast(
        dataRef.current.settings.lang === 'zh' ? '已恢复工作台备份数据' : 'Restored workspace backup',
        'ok',
      );
      return true;
    },
    [pushToast],
  );

  const loadDemoData = useCallback(() => {
    const seeded = createSeedData(dataRef.current.settings);
    pendingRemovesRef.current.tasks.push(...dataRef.current.tasks.map((t) => t.id));
    pendingRemovesRef.current.events.push(...dataRef.current.events.map((e) => e.id));
    setData(seeded);
    pushToast(
      dataRef.current.settings.lang === 'zh' ? '已载入示例工作区数据' : 'Demo workspace data loaded',
      'ok',
    );
  }, [pushToast]);

  const clearWorkspaceData = useCallback(() => {
    const s = dataRef.current.settings;
    pendingRemovesRef.current.tasks.push(...dataRef.current.tasks.map((t) => t.id));
    pendingRemovesRef.current.events.push(...dataRef.current.events.map((e) => e.id));
    pendingRemovesRef.current.clearAiMessages = true;
    setData({
      schemaVersion: 2,
      tasks: [],
      events: [],
      pomo: createIdlePomodoro('focus', s.focusSec, '', 1),
      pomoLogs: [],
      memo: '',
      aiMessages: [],
      aiAudit: [],
      settings: s,
    });
    pushToast(s.lang === 'zh' ? '已清空工作区' : 'Workspace cleared', 'info');
  }, [pushToast]);

  const value: WorkbenchContextValue = {
    data,
    mode,
    setMode,
    surface,
    setSurface,
    aiOpen,
    setAiOpen,
    cmdOpen,
    setCmdOpen,
    settingsOpen,
    setSettingsOpen,
    zenOpen,
    setZenOpen,
    sceneTransition,
    expression,
    triggerExpression,
    focusStats,
    startOrResumePomo,
    pausePomo,
    resetPomo,
    skipPomoPhase,
    bindPomoTask,
    applyPomoPreset,
    applyCustomPomo,
    focusTaskNow,
    addTask,
    updateTask,
    toggleTaskDone,
    deleteTask,
    reorderTask,
    addEvent,
    updateEvent,
    deleteEvent,
    moveEventToDate,
    importICSString,
    setMemo,
    aiBusy,
    ollamaOnline,
    ollamaModels,
    aiApiKeyConfigured,
    saveAiApiKey,
    testAI,
    sendChat,
    applyAction,
    dismissAction,
    undoAction,
    clearChat,
    saveState,
    retrySave,
    musicPlaying,
    musicTime: audioRef.current?.currentTime || 0,
    musicDuration: audioRef.current?.duration || 0,
    musicSeek: (sec) => {
      const audio = audioRef.current;
      if (!audio) return;
      if (!audio.src) audio.src = '/assets/music/' + MUSIC_TRACKS[musicIndex(data.settings.music.trackIndex)].id + '.m4a';
      audio.currentTime = sec;
    },
    musicToggle,
    musicStep,
    musicSelect,
    musicSetVolume,
    musicSetSyncFocus,
    musicSetShuffle,
    musicLevels,
    ambientSetLevel,
    ambientApplyPreset,
    ambientClearAll,
    ambientActiveCount,
    updateSettings,
    setCompanion,
    setSanctuaryScene,
    exportBackupJson,
    importBackupJson,
    loadDemoData,
    clearWorkspaceData,
    toasts,
    pushToast,
  };

  return <WorkbenchContext.Provider value={value}>{children}</WorkbenchContext.Provider>;
}

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) throw new Error('useWorkbench must be used inside WorkbenchProvider');
  return ctx;
}
