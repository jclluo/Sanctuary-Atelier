import { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Flame,
  Lock,
  LockOpen,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  X,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { dayKey, formatMMSS, MUSIC_TRACKS, PRESETS } from '@/lib/pomodoro';
import { t } from '@/lib/i18n';

function SegmentedRing({
  fraction,
  isBreak,
  size = 280,
}: {
  fraction: number;
  isBreak: boolean;
  size?: number;
}) {
  const segments = 48;
  const litCount = Math.round(fraction * segments);
  const cx = size / 2;
  const cy = size / 2;
  const innerR = size * 0.39;
  const outerR = size * 0.46;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      {/* Outer hairline calibration circle */}
      <circle
        cx={cx}
        cy={cy}
        r={size * 0.485}
        fill="none"
        stroke="var(--border-subtle)"
        strokeWidth="0.8"
      />
      {/* Inner dashed chapter ring */}
      <circle
        cx={cx}
        cy={cy}
        r={size * 0.345}
        fill="none"
        stroke="var(--border-subtle)"
        strokeWidth="1"
        strokeDasharray="2 4"
      />
      {Array.from({ length: segments }).map((_, i) => {
        const a = (i / segments) * Math.PI * 2;
        const lit = i < litCount;
        const major = i % 4 === 0;
        const r0 = major ? innerR - 4.5 : innerR;
        return (
          <line
            key={i}
            x1={cx + Math.cos(a) * r0}
            y1={cy + Math.sin(a) * r0}
            x2={cx + Math.cos(a) * outerR}
            y2={cy + Math.sin(a) * outerR}
            stroke={
              lit
                ? isBreak
                  ? 'var(--accent-sage)'
                  : 'var(--accent-brass)'
                : 'var(--border-subtle)'
            }
            strokeWidth={major ? 4.2 : 2.8}
            strokeLinecap="round"
            style={
              lit
                ? {
                    filter: `drop-shadow(0 0 5px ${isBreak ? 'var(--sage-glow)' : 'var(--accent-glow)'})`,
                  }
                : undefined
            }
          />
        );
      })}
    </svg>
  );
}

export function PomodoroSurface() {
  const {
    data,
    remainingMs,
    focusStats,
    startOrResumePomo,
    pausePomo,
    resetPomo,
    skipPomoPhase,
    bindPomoTask,
    applyPomoPreset,
    applyCustomPomo,
    setZenOpen,
    updateSettings,
  } = useWorkbench();

  const [customFocus, setCustomFocus] = useState(() => String(Math.round(data.settings.focusSec / 60)));
  const [customShort, setCustomShort] = useState(() => String(Math.round(data.settings.shortSec / 60)));
  const [customLong, setCustomLong] = useState(() => String(Math.round(data.settings.longSec / 60)));

  useEffect(() => {
    setCustomFocus(String(Math.round(data.settings.focusSec / 60)));
    setCustomShort(String(Math.round(data.settings.shortSec / 60)));
    setCustomLong(String(Math.round(data.settings.longSec / 60)));
  }, [data.settings.focusSec, data.settings.shortSec, data.settings.longSec]);

  const commitCustom = () => {
    const f = Number(customFocus);
    const s = Number(customShort);
    const l = Number(customLong);
    applyCustomPomo(
      Number.isFinite(f) && f > 0 ? f : 25,
      Number.isFinite(s) && s > 0 ? s : 5,
      Number.isFinite(l) && l > 0 ? l : 15,
    );
  };

  const lang = data.settings.lang;
  const p = data.pomo;
  const frac = Math.max(0, Math.min(1, remainingMs / (p.plannedSec * 1000 || 1)));
  const isBreak = p.phase !== 'focus';
  const openTasks = data.tasks.filter((item) => item.status !== 'done' && item.status !== 'archived');
  const maxWeekMin = Math.max(25, ...focusStats.last7Days.map((d) => d.minutes));
  const tk = dayKey();

  const phaseText =
    p.status === 'paused'
      ? t(lang, 'statusPaused')
      : p.phase === 'focus'
        ? p.status === 'idle'
          ? t(lang, 'statusReady')
          : t(lang, 'phaseFocus')
        : p.phase === 'short_break'
          ? t(lang, 'phaseShort')
          : t(lang, 'phaseLong');

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl" style={{ color: 'var(--ink-primary)' }}>
            {t(lang, 'pomoHeading')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {t(lang, 'pomoSub')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => updateSettings({ focusLock: !data.settings.focusLock })}
            className="flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all hover:border-[var(--border-strong)] cursor-pointer"
            style={{
              background: data.settings.focusLock ? 'var(--accent-brass-soft)' : 'var(--bg-elevated)',
              borderColor: data.settings.focusLock ? 'var(--border-strong)' : 'var(--border-default)',
              color: data.settings.focusLock ? 'var(--accent-brass-bright)' : 'var(--ink-primary)',
            }}
            title={t(lang, 'focusLockSub')}
          >
            {data.settings.focusLock ? (
              <Lock className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
            ) : (
              <LockOpen className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
            )}
            <span>{t(lang, 'focusLockLabel')}</span>
            <span
              className="font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold"
              style={{
                background: data.settings.focusLock ? 'var(--accent-brass)' : 'var(--bg-subtle)',
                color: data.settings.focusLock ? 'var(--ink-on-accent)' : 'var(--ink-muted)',
              }}
            >
              {data.settings.focusLock ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            onClick={() => setZenOpen(true)}
            className="flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
          >
            <Maximize2 className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
            {t(lang, 'btnZen')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main Chronograph Dial (7 cols) */}
        <section
          className="atelier-card flex flex-col items-center justify-between rounded-2xl p-7 lg:col-span-7"
          style={{
            borderColor: p.status === 'running' ? 'var(--border-strong)' : 'var(--border-subtle)',
          }}
        >
          {/* Round progress capsules */}
          <div className="flex items-center gap-2">
            {Array.from({ length: data.settings.rounds }).map((_, i) => (
              <span
                key={i}
                className="h-1.5 w-7 rounded-full transition-all"
                style={{
                  background:
                    i + 1 < p.round
                      ? 'var(--accent-sage)'
                      : i + 1 === p.round
                        ? 'var(--accent-brass)'
                        : 'var(--bg-subtle)',
                  boxShadow: i + 1 === p.round ? '0 0 8px var(--accent-glow)' : 'none',
                }}
              />
            ))}
            <span className="ml-2 font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {t(lang, 'roundOf', { r: p.round, n: data.settings.rounds })}
            </span>
          </div>

          <div className="relative my-5 flex items-center justify-center">
            <SegmentedRing fraction={frac} isBreak={isBreak} size={276} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono-num text-5xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                {formatMMSS(remainingMs)}
              </span>
              <span
                className="mt-2.5 rounded-full border px-3 py-0.5 text-[10.5px] font-semibold tracking-[0.22em]"
                style={{
                  background: isBreak ? 'var(--accent-sage-soft)' : 'var(--accent-brass-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: isBreak ? 'var(--accent-sage)' : 'var(--accent-brass-bright)',
                }}
              >
                {phaseText}
              </span>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={p.status === 'running' ? pausePomo : startOrResumePomo}
              className={`flex min-w-[144px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer ${
                isBreak ? '' : 'atelier-btn-primary'
              }`}
              style={
                isBreak
                  ? {
                      background: 'var(--accent-sage)',
                      color: 'var(--ink-on-sage)',
                    }
                  : undefined
              }
            >
              {p.status === 'running' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>
                {p.status === 'running'
                  ? t(lang, 'btnPause')
                  : p.status === 'paused'
                    ? t(lang, 'btnResume')
                    : t(lang, 'btnStart')}
              </span>
            </button>

            <button
              onClick={resetPomo}
              className="flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-secondary)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t(lang, 'btnReset')}
            </button>

            <button
              onClick={skipPomoPhase}
              className="flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-secondary)' }}
            >
              <SkipForward className="h-3.5 w-3.5" />
              {t(lang, 'btnSkip')}
            </button>
          </div>

          {/* Binding + Presets */}
          <div className="mt-6 grid w-full grid-cols-1 gap-3 border-t pt-5 sm:grid-cols-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <label className="atelier-eyebrow mb-1.5 block" style={{ color: 'var(--ink-muted)' }}>
                {t(lang, 'boundTask')}
              </label>
              <select
                value={p.taskId}
                onChange={(e) => bindPomoTask(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-[var(--accent-brass)]"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--ink-primary)',
                }}
              >
                <option value="">{t(lang, 'noBoundTask')}</option>
                {openTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="atelier-eyebrow mb-1.5 block" style={{ color: 'var(--ink-muted)' }}>
                {t(lang, 'rhythmLabel')}
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['25', '50', '15', '90'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => applyPomoPreset(k)}
                    className="rounded-xl border py-2 font-mono-num text-xs font-semibold transition-all cursor-pointer"
                    style={{
                      background: data.settings.preset === k ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                      borderColor: data.settings.preset === k ? 'var(--border-strong)' : 'var(--border-subtle)',
                      color: data.settings.preset === k ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                    }}
                    title={lang === 'zh' ? PRESETS[k].labelZh : PRESETS[k].labelEn}
                  >
                    {k}m
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Focus / Break / Long Duration */}
            <div className="sm:col-span-2">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="atelier-eyebrow" style={{ color: 'var(--ink-muted)' }}>
                  {t(lang, 'customRhythmLabel')}
                </label>
                {data.settings.preset === 'custom' && (
                  <span
                    className="font-mono-num rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{ background: 'var(--accent-brass-soft)', color: 'var(--accent-brass-bright)' }}
                  >
                    {Math.round(data.settings.focusSec / 60)}m / {Math.round(data.settings.shortSec / 60)}m
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                <label
                  className="flex flex-col rounded-xl border px-2.5 py-1.5 focus-within:border-[var(--accent-brass)]"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    {t(lang, 'customFocusLabel')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    inputMode="numeric"
                    value={customFocus}
                    onChange={(e) => setCustomFocus(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && commitCustom()}
                    className="w-full bg-transparent font-mono-num text-sm font-semibold outline-none"
                    style={{ color: 'var(--ink-primary)' }}
                  />
                </label>
                <label
                  className="flex flex-col rounded-xl border px-2.5 py-1.5 focus-within:border-[var(--accent-brass)]"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    {t(lang, 'customBreakLabel')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    inputMode="numeric"
                    value={customShort}
                    onChange={(e) => setCustomShort(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && commitCustom()}
                    className="w-full bg-transparent font-mono-num text-sm font-semibold outline-none"
                    style={{ color: 'var(--ink-primary)' }}
                  />
                </label>
                <label
                  className="flex flex-col rounded-xl border px-2.5 py-1.5 focus-within:border-[var(--accent-brass)]"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    {t(lang, 'customLongLabel')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    inputMode="numeric"
                    value={customLong}
                    onChange={(e) => setCustomLong(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && commitCustom()}
                    className="w-full bg-transparent font-mono-num text-sm font-semibold outline-none"
                    style={{ color: 'var(--ink-primary)' }}
                  />
                </label>
                <button
                  type="button"
                  onClick={commitCustom}
                  className="atelier-btn-primary flex items-center justify-center rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {t(lang, 'customApply')}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Stats & Session Log (5 cols) */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <section className="atelier-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl" style={{ color: 'var(--ink-primary)' }}>
                {t(lang, 'weeklyFocus')}
              </h2>
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-num text-xs font-medium"
                style={{
                  background: 'var(--accent-brass-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-brass-bright)',
                }}
              >
                <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent-vermilion)' }} />
                {focusStats.streakDays} {t(lang, 'daysUnit')}
              </span>
            </div>

            <div className="mt-4 flex h-32 items-end justify-between gap-2">
              {focusStats.last7Days.map((d) => {
                const hPct = Math.max(8, Math.round((d.minutes / maxWeekMin) * 100));
                const isToday = d.day === tk;
                return (
                  <div key={d.day} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="font-mono-num text-[10px]" style={{ color: isToday ? 'var(--accent-brass)' : 'var(--ink-muted)' }}>
                      {d.minutes || ''}
                    </span>
                    <div className="flex h-20 w-full items-end justify-center">
                      <div
                        className="w-full max-w-7 rounded-t-lg transition-all"
                        style={{
                          height: `${hPct}%`,
                          background: isToday ? 'var(--btn-primary-bg, var(--accent-brass))' : 'var(--accent-brass-soft)',
                          boxShadow: isToday ? '0 0 12px var(--accent-glow)' : 'none',
                        }}
                      />
                    </div>
                    <span className="font-mono-num text-[10px] font-medium" style={{ color: isToday ? 'var(--accent-brass-bright)' : 'var(--ink-muted)' }}>
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="atelier-card flex-1 rounded-2xl p-5">
            <h2 className="font-display text-xl" style={{ color: 'var(--ink-primary)' }}>
              {t(lang, 'recentSessions')}
            </h2>
            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
              {data.pomoLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-center">
                  <span className="text-base opacity-40" style={{ color: 'var(--accent-brass)' }}>
                    ◌
                  </span>
                  <p className="font-display text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                    {t(lang, 'noSessionsYet')}
                  </p>
                </div>
              ) : (
                data.pomoLogs.slice(0, 12).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors hover:bg-[var(--bg-surface-hover)]"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium" style={{ color: 'var(--ink-primary)' }}>
                        {log.taskTitle || (lang === 'zh' ? '自由专注' : 'Free focus')}
                      </div>
                      <div className="font-mono-num text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                        {log.day}
                      </div>
                    </div>
                    <span
                      className="font-mono-num shrink-0 rounded-lg px-2 py-0.5 font-semibold"
                      style={{ background: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}
                    >
                      +{log.minutes}m
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

const HOLD_UNLOCK_MS = 2500;

export function ZenFocusOverlay() {
  const {
    data,
    remainingMs,
    zenOpen,
    setZenOpen,
    startOrResumePomo,
    pausePomo,
    resetPomo,
    updateSettings,
    musicPlaying,
    musicToggle,
    musicStep,
  } = useWorkbench();

  const p = data.pomo;
  const isFocusLocked =
    data.settings.focusLock &&
    p.phase === 'focus' &&
    (p.status === 'running' || p.status === 'paused');

  const visible = zenOpen || isFocusLocked;

  const [holdPct, setHoldPct] = useState(0);
  const [holding, setHolding] = useState(false);
  const holdRafRef = useRef<number>(0);
  const holdStartRef = useRef<number>(0);

  // Escape exits manual Zen mode, but NEVER bypasses active Focus Lock
  useEffect(() => {
    if (!visible || isFocusLocked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZenOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, isFocusLocked, setZenOpen]);

  // Keep iPad / desktop screen awake while in Zen or Focus Lock
  useEffect(() => {
    if (!visible || p.status !== 'running') return;
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      void nav.wakeLock
        .request('screen')
        .then((s) => {
          if (cancelled) {
            void s.release().catch(() => undefined);
          } else {
            sentinel = s;
          }
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
      if (sentinel) void sentinel.release().catch(() => undefined);
    };
  }, [visible, p.status]);

  // Reset hold progress whenever lock disengages
  useEffect(() => {
    if (!isFocusLocked) {
      cancelAnimationFrame(holdRafRef.current);
      setHolding(false);
      setHoldPct(0);
    }
  }, [isFocusLocked]);

  if (!visible) return null;

  const lang = data.settings.lang;
  const frac = Math.max(0, Math.min(1, remainingMs / (p.plannedSec * 1000 || 1)));
  const isBreak = p.phase !== 'focus';
  const boundTask = data.tasks.find((item) => item.id === p.taskId);
  const currentTrack = MUSIC_TRACKS[data.settings.music.trackIndex] ?? MUSIC_TRACKS[0];
  const isTouchDevice = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;

  const beginHoldUnlock = () => {
    cancelAnimationFrame(holdRafRef.current);
    setHolding(true);
    holdStartRef.current = performance.now();
    const step = (now: number) => {
      const pct = Math.min(1, (now - holdStartRef.current) / HOLD_UNLOCK_MS);
      setHoldPct(pct);
      if (pct >= 1) {
        setHolding(false);
        setHoldPct(0);
        pausePomo();
        updateSettings({ focusLock: false });
        setZenOpen(false);
        return;
      }
      holdRafRef.current = requestAnimationFrame(step);
    };
    holdRafRef.current = requestAnimationFrame(step);
  };

  const cancelHoldUnlock = () => {
    cancelAnimationFrame(holdRafRef.current);
    setHolding(false);
    setHoldPct(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 backdrop-blur-xl animate-fade-up select-none"
      style={{ background: 'var(--zen-backdrop)' }}
      onClick={() => {
        if (!isFocusLocked) setZenOpen(false);
      }}
    >
      {/* Top status badge / Close button */}
      {isFocusLocked ? (
        <div
          className="absolute top-6 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em]"
          style={{
            background: 'var(--accent-brass-soft)',
            borderColor: 'var(--border-strong)',
            color: 'var(--accent-brass-bright)',
          }}
        >
          <Lock className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
          <span>{t(lang, 'focusLockActive')}</span>
        </div>
      ) : (
        <button
          onClick={() => setZenOpen(false)}
          className="absolute right-6 top-6 rounded-xl border p-2.5 transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-default)',
            color: 'var(--ink-secondary)',
          }}
        >
          <X className="h-5 w-5" />
        </button>
      )}

      <div className="flex flex-col items-center gap-6" onClick={(e) => e.stopPropagation()}>
        <div className="relative flex items-center justify-center">
          <SegmentedRing fraction={frac} isBreak={isBreak} size={340} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono-num text-6xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
              {formatMMSS(remainingMs)}
            </span>
            <span
              className="mt-2.5 text-xs font-semibold uppercase tracking-[0.24em]"
              style={{ color: isBreak ? 'var(--accent-sage)' : 'var(--accent-brass)' }}
            >
              {isBreak ? t(lang, 'phaseShort') : t(lang, 'phaseFocus')} · {p.round}/{data.settings.rounds}
            </span>
            {boundTask && (
              <span className="mt-2 max-w-[240px] truncate text-xs" style={{ color: 'var(--ink-secondary)' }}>
                {boundTask.title}
              </span>
            )}
          </div>
        </div>

        {/* Primary Timer Controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={p.status === 'running' ? pausePomo : startOrResumePomo}
            className={`flex min-w-[156px] items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer ${
              isBreak ? '' : 'atelier-btn-primary'
            }`}
            style={isBreak ? { background: 'var(--accent-sage)', color: 'var(--ink-on-sage)' } : undefined}
          >
            {p.status === 'running' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {p.status === 'running' ? t(lang, 'btnPause') : p.status === 'paused' ? t(lang, 'btnResume') : t(lang, 'btnStart')}
          </button>

          {!isFocusLocked && (
            <button
              onClick={resetPomo}
              className="rounded-xl border px-4 py-3 text-xs font-medium transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                color: 'var(--ink-secondary)',
              }}
            >
              {t(lang, 'btnReset')}
            </button>
          )}
        </div>

        {/* Compact Lofi Audio Pill (stay in flow while adjusting ambient sound) */}
        <div
          className="flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-secondary)',
          }}
        >
          <button
            onClick={musicToggle}
            className="rounded-full p-1 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
            aria-label="Play or pause music"
          >
            {musicPlaying ? (
              <Pause className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
            ) : (
              <Play className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
            )}
          </button>
          <Disc3
            className={`h-3.5 w-3.5 ${musicPlaying ? 'animate-spin' : ''}`}
            style={{ color: 'var(--accent-brass)', animationDuration: '6s' }}
          />
          <span className="max-w-[160px] truncate text-[11px]">
            {lang === 'zh' ? currentTrack.zh : currentTrack.title}
          </span>
          <button
            onClick={() => musicStep(1)}
            className="rounded-full p-1 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
            aria-label="Next track"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Hold-to-unlock safety latch during strict Focus Lock */}
        {isFocusLocked ? (
          <div className="flex flex-col items-center gap-2.5">
            <button
              onPointerDown={beginHoldUnlock}
              onPointerUp={cancelHoldUnlock}
              onPointerLeave={cancelHoldUnlock}
              onPointerCancel={cancelHoldUnlock}
              onContextMenu={(e) => e.preventDefault()}
              className="relative overflow-hidden rounded-xl border px-5 py-2.5 text-xs font-medium transition-colors cursor-pointer touch-none"
              style={{
                background: 'var(--bg-surface)',
                borderColor: holding ? 'var(--accent-vermilion)' : 'var(--border-default)',
                color: holding ? 'var(--ink-primary)' : 'var(--ink-muted)',
              }}
            >
              <span
                className="pointer-events-none absolute inset-y-0 left-0"
                style={{
                  width: `${Math.round(holdPct * 100)}%`,
                  background: 'var(--accent-vermilion-soft)',
                }}
              />
              <span className="relative z-10 inline-flex items-center gap-2">
                <LockOpen className="h-3.5 w-3.5" style={{ color: holding ? 'var(--accent-vermilion)' : 'var(--ink-muted)' }} />
                {holding ? t(lang, 'focusLockUnlocking') : t(lang, 'focusLockHold')}
              </span>
            </button>

            {isTouchDevice && (
              <p className="max-w-xs text-center text-[11px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                {t(lang, 'focusLockGuidedTip')}
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            {t(lang, 'zenTip')}
          </p>
        )}
      </div>
    </div>
  );
}
