import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  CloudLightning,
  CloudRain,
  Disc3,
  Flame,
  ListMusic,
  MoonStar,
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Trees,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { AMBIENT_PRESETS, AMBIENT_SOUNDS, DEFAULT_AMBIENT_LEVELS, musicIndex, MUSIC_TRACKS, RADIO_START } from '@/lib/pomodoro';
import { t } from '@/lib/i18n';
import type { AmbientSoundId } from '@/types';

function formatDuration(secs: number): string {
  const seconds = Math.round(secs);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function ambientIcon(id: AmbientSoundId): ReactNode {
  switch (id) {
    case 'rain':
      return <CloudRain className="h-3.5 w-3.5" />;
    case 'thunder':
      return <CloudLightning className="h-3.5 w-3.5" />;
    case 'forest':
      return <Trees className="h-3.5 w-3.5" />;
    case 'waves':
      return <Waves className="h-3.5 w-3.5" />;
    case 'hearth':
      return <Flame className="h-3.5 w-3.5" />;
    case 'night':
      return <MoonStar className="h-3.5 w-3.5" />;
  }
}

export interface MusicConsolePopupProps {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  placement?: 'above-left' | 'below-right';
  initialTab?: 'tracks' | 'ambience';
}

export function MusicConsolePopup({
  open,
  onClose,
  anchorRef,
  placement = 'above-left',
  initialTab = 'tracks',
}: MusicConsolePopupProps) {
  const {
    data,
    musicPlaying,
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
  } = useWorkbench();

  const [tab, setTab] = useState<'tracks' | 'ambience'>(initialTab);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number }>({
    left: 14,
    bottom: 112,
    width: 332,
  });

  const popupRef = useRef<HTMLDivElement>(null);
  const prevVolRef = useRef<number>(data.settings.music.volume || 55);
  const prevAmbientRef = useRef<Partial<Record<AmbientSoundId, number>>>({});

  const lang = data.settings.lang;
  const idx = musicIndex(data.settings.music.trackIndex);
  const vol = data.settings.music.volume;
  const shuffle = Boolean(data.settings.music.shuffle);
  const ambient = data.settings.music.ambient ?? DEFAULT_AMBIENT_LEVELS;
  const track = MUSIC_TRACKS[idx];

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePos = () => {
      const el = anchorRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const popupWidth = Math.min(344, window.innerWidth - 24);
      if (placement === 'below-right') {
        const left = Math.max(12, Math.min(rect.right - popupWidth, window.innerWidth - popupWidth - 12));
        const top = Math.max(12, Math.min(rect.bottom + 10, window.innerHeight - 160));
        setPos({ left, top, width: popupWidth });
      } else {
        const left = Math.max(12, Math.min(rect.left, window.innerWidth - popupWidth - 12));
        const bottom = Math.max(16, window.innerHeight - rect.top + 10);
        setPos({ left, bottom, width: popupWidth });
      }
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    return () => window.removeEventListener('resize', updatePos);
  }, [open, anchorRef, placement]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popupRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, onClose, anchorRef]);

  const toggleMute = () => {
    if (vol > 0) {
      prevVolRef.current = vol;
      musicSetVolume(0);
    } else {
      musicSetVolume(prevVolRef.current > 0 ? prevVolRef.current : 55);
    }
  };

  const toggleAmbientChannel = (id: AmbientSoundId) => {
    const cur = ambient[id] ?? 0;
    if (cur > 0) {
      prevAmbientRef.current[id] = cur;
      ambientSetLevel(id, 0);
    } else {
      const restore = prevAmbientRef.current[id];
      ambientSetLevel(id, restore && restore > 0 ? restore : 55);
    }
  };

  if (!open) return null;

  return createPortal(
    <div
      ref={popupRef}
      role="dialog"
      aria-label={t(lang, 'musicHeading')}
      className="fixed z-50 flex max-h-[min(560px,calc(100vh-100px))] flex-col overflow-hidden rounded-2xl border animate-fade-up"
      style={{
        left: `${pos.left}px`,
        ...(pos.top !== undefined ? { top: `${pos.top}px` } : { bottom: `${pos.bottom ?? 112}px` }),
        width: `${pos.width}px`,
        background: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--shadow-float)',
      }}
    >
      {/* Popup Header */}
      <div
        className="flex items-center justify-between border-b px-4 py-3"
        style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}
      >
        <div className="flex items-center gap-2">
          <Disc3
            className={`h-4 w-4 ${musicPlaying ? 'animate-spin' : ''}`}
            style={{ color: 'var(--accent-brass)', animationDuration: '6s' }}
          />
          <span className="font-display text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
            {t(lang, 'musicHeading')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div
            className="flex items-end gap-[2px] rounded px-1 py-0.5"
            style={{ height: '16px', background: 'var(--bg-subtle)' }}
            aria-hidden="true"
          >
            {musicLevels.map((lvl, i) => (
              <span
                key={i}
                className="w-[2px] rounded-full transition-all duration-75"
                style={{
                  height: `${Math.max(2, Math.round(lvl * 12))}px`,
                  background:
                    lvl > 0.72
                      ? 'var(--accent-vermilion)'
                      : musicPlaying
                        ? 'var(--accent-brass)'
                        : 'var(--border-default)',
                }}
              />
            ))}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
            aria-label="Close music console"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mode Switcher: Lofi Tracks vs Ambience Mixer */}
      <div
        className="grid grid-cols-2 gap-1.5 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}
      >
        <button
          type="button"
          onClick={() => setTab('tracks')}
          className="flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
          style={{
            background: tab === 'tracks' ? 'var(--accent-brass-soft)' : 'transparent',
            color: tab === 'tracks' ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
          }}
        >
          <Disc3 className="h-3.5 w-3.5" />
          <span>{t(lang, 'musicTabTracks')}</span>
          <span className="font-mono-num text-[10px] opacity-75">({MUSIC_TRACKS.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('ambience')}
          className="flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
          style={{
            background: tab === 'ambience' ? 'var(--accent-brass-soft)' : 'transparent',
            color: tab === 'ambience' ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
          }}
        >
          <CloudRain className="h-3.5 w-3.5" />
          <span>{t(lang, 'musicTabAmbience')}</span>
          {ambientActiveCount > 0 && (
            <span
              className="font-mono-num inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold"
              style={{
                background: 'var(--accent-brass)',
                color: 'var(--ink-on-accent)',
              }}
            >
              {ambientActiveCount}
            </span>
          )}
        </button>
      </div>

      {tab === 'tracks' ? (
        <>
          {/* Now Playing Spotlight + Transport */}
          <div className="border-b px-4 py-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="atelier-eyebrow" style={{ color: 'var(--accent-brass)' }}>
                  {musicPlaying
                    ? lang === 'zh'
                      ? '正在播放'
                      : 'Now Playing'
                    : lang === 'zh'
                      ? '已暂停'
                      : 'Paused'}
                </div>
                <div className="font-display mt-0.5 truncate text-lg leading-tight" style={{ color: 'var(--ink-primary)' }}>
                  {lang === 'zh' ? track.zh : track.title}
                </div>
                <div className="mt-1 font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {track.key} · {track.bpm} BPM · {track.lead}
                </div>
              </div>
              <span className="font-mono-num shrink-0 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {formatDuration(track.secs)}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => musicStep(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                  aria-label="Previous track"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={musicToggle}
                  className="atelier-btn-primary flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold cursor-pointer"
                >
                  {musicPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>
                    {musicPlaying
                      ? lang === 'zh'
                        ? '暂停'
                        : 'Pause'
                      : lang === 'zh'
                        ? '播放'
                        : 'Play'}
                  </span>
                </button>
                <button
                  onClick={() => musicStep(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                  aria-label="Next track"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => musicSetShuffle(!shuffle)}
                  aria-pressed={shuffle}
                  aria-label={t(lang, 'musicShuffle')}
                  title={
                    lang === 'zh'
                      ? shuffle
                        ? '随机播放：已开启'
                        : '随机播放：已关闭'
                      : shuffle
                        ? 'Shuffle: On'
                        : 'Shuffle: Off'
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-xl border transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                  style={{
                    background: shuffle ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                    borderColor: shuffle ? 'var(--accent-brass)' : 'var(--border-subtle)',
                    color: shuffle ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
                  }}
                >
                  <Shuffle className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Volume readout */}
              <div className="flex flex-1 items-center gap-1.5 pl-1">
                <button
                  onClick={toggleMute}
                  className="rounded p-1 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--ink-secondary)' }}
                  aria-label={vol === 0 ? 'Unmute' : 'Mute'}
                >
                  {vol === 0 ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={vol}
                  onChange={(e) => musicSetVolume(Number(e.target.value))}
                  className="atelier-range w-full cursor-pointer"
                  aria-label={t(lang, 'musicVolume')}
                />
                <span className="font-mono-num w-7 text-right text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  {vol}%
                </span>
              </div>
            </div>
          </div>

          {/* Tracklist */}
          <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
            {MUSIC_TRACKS.map((tr, i) => {
              const active = i === idx;
              return (
                <Fragment key={tr.id}>
                  {(i === 0 || i === RADIO_START) && (
                    <h3 className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide" style={{ color: 'var(--accent-brass)' }}>
                      {i === 0
                        ? lang === 'zh' ? '工作室新作 · 低保真' : 'Atelier Sessions · Lo-fi'
                        : lang === 'zh' ? '书斋电台' : 'Atelier Radio'}
                    </h3>
                  )}
                  <button
                    aria-current={active ? 'true' : undefined}
                    onClick={() => musicSelect(i)}
                    className="relative flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                    style={{
                      background: active ? 'var(--accent-brass-soft)' : 'transparent',
                      borderColor: active ? 'var(--border-default)' : 'transparent',
                    }}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full"
                        style={{ background: 'var(--accent-brass)' }}
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className="flex items-center gap-1.5 truncate text-xs font-semibold"
                        style={{ color: active ? 'var(--accent-brass-bright)' : 'var(--ink-primary)' }}
                      >
                        <span
                          className="font-mono-num w-5 shrink-0 text-[11px]"
                          style={{ color: active ? 'var(--accent-brass)' : 'var(--ink-muted)' }}
                        >
                          {active && musicPlaying ? '♪' : `${i + 1}.`}
                        </span>
                        <span className="truncate">{lang === 'zh' ? tr.zh : tr.title}</span>
                      </div>
                      <div className="mt-0.5 pl-6 text-[10.5px] truncate" style={{ color: 'var(--ink-muted)' }}>
                        {tr.lead} · {tr.key} · {tr.bpm} BPM
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                      {formatDuration(tr.secs)}
                    </span>
                  </button>
                </Fragment>
              );
            })}
          </div>

          {/* Footer: Sync with Focus toggle */}
          <label
            className="flex cursor-pointer items-center justify-between border-t px-4 py-2.5 text-xs"
            style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)', color: 'var(--ink-secondary)' }}
          >
            <span>{t(lang, 'musicSyncFocus')}</span>
            <input
              type="checkbox"
              checked={data.settings.music.syncWithFocus}
              onChange={(e) => musicSetSyncFocus(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--accent-brass)]"
            />
          </label>
        </>
      ) : (
        /* Ambience Soundscape Mixer Tab */
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Presets Bar */}
          <div className="border-b px-3.5 py-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {AMBIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => ambientApplyPreset(preset.levels)}
                    className="rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors hover:border-[var(--accent-brass)] hover:text-[var(--accent-brass-bright)] cursor-pointer"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {lang === 'zh' ? preset.labelZh : preset.labelEn}
                  </button>
                ))}
              </div>
              {ambientActiveCount > 0 && (
                <button
                  type="button"
                  onClick={ambientClearAll}
                  className="rounded-lg px-2 py-1 text-[11px] font-medium transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--accent-vermilion)' }}
                >
                  {t(lang, 'musicAmbientClear')}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
              {t(lang, 'musicAmbientHint')}{' '}
              <a href="/assets/ambient/field/credits.txt" target="_blank" rel="noreferrer" className="underline underline-offset-2">
                {lang === 'zh' ? '录音来源' : 'Sound credits'}
              </a>
            </p>
          </div>

          {/* 6 Independent Intensity Sliders */}
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {AMBIENT_SOUNDS.map((sound) => {
              const level = ambient[sound.id] ?? 0;
              const active = level > 0;
              return (
                <div
                  key={sound.id}
                  className="rounded-xl border px-3 py-2.5 transition-colors"
                  style={{
                    background: active ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleAmbientChannel(sound.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                      title={active ? (lang === 'zh' ? '点击关闭' : 'Click to mute') : lang === 'zh' ? '点击开启' : 'Click to enable'}
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors"
                        style={{
                          background: active ? 'var(--accent-brass)' : 'var(--bg-elevated)',
                          borderColor: active ? 'transparent' : 'var(--border-subtle)',
                          color: active ? 'var(--ink-on-accent)' : 'var(--ink-muted)',
                        }}
                      >
                        {ambientIcon(sound.id)}
                      </span>
                      <div className="min-w-0">
                        <div
                          className="truncate text-xs font-semibold"
                          style={{ color: active ? 'var(--accent-brass-bright)' : 'var(--ink-primary)' }}
                        >
                          {lang === 'zh' ? sound.zh : sound.title}
                        </div>
                        <div className="truncate text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          {lang === 'zh' ? sound.descZh : sound.descEn}
                        </div>
                      </div>
                    </button>
                    <span
                      className="font-mono-num w-8 shrink-0 text-right text-[11px] font-medium"
                      style={{ color: active ? 'var(--accent-brass-bright)' : 'var(--ink-muted)' }}
                    >
                      {level}%
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 pl-9">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={level}
                      onChange={(e) => ambientSetLevel(sound.id, Number(e.target.value))}
                      className="atelier-range w-full cursor-pointer"
                      aria-label={`${lang === 'zh' ? sound.zh : sound.title} intensity`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

export function MusicDeck() {
  const {
    data,
    musicPlaying,
    musicToggle,
    musicStep,
    musicSetVolume,
    musicSetShuffle,
    musicLevels,
    ambientActiveCount,
  } = useWorkbench();

  const [open, setOpen] = useState(false);
  const [popupTab, setPopupTab] = useState<'tracks' | 'ambience'>('tracks');
  const deckRef = useRef<HTMLDivElement>(null);
  const prevVolRef = useRef<number>(data.settings.music.volume || 55);

  const lang = data.settings.lang;
  const idx = musicIndex(data.settings.music.trackIndex);
  const vol = data.settings.music.volume;
  const shuffle = Boolean(data.settings.music.shuffle);
  const track = MUSIC_TRACKS[idx];

  const toggleMute = () => {
    if (vol > 0) {
      prevVolRef.current = vol;
      musicSetVolume(0);
    } else {
      musicSetVolume(prevVolRef.current > 0 ? prevVolRef.current : 55);
    }
  };

  const openWithTab = (target: 'tracks' | 'ambience') => {
    if (open && popupTab === target) {
      setOpen(false);
    } else {
      setPopupTab(target);
      setOpen(true);
    }
  };

  return (
    <>
      <div
        ref={deckRef}
        className="rounded-xl border transition-all"
        style={{
          background: 'var(--bg-surface)',
          borderColor: open || musicPlaying || ambientActiveCount > 0 ? 'var(--border-strong)' : 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="p-2.5">
          <div className="flex items-center gap-2.5">
            <button
              onClick={musicToggle}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-all cursor-pointer ${
                musicPlaying ? 'atelier-btn-primary border-transparent' : 'hover:border-[var(--border-strong)]'
              }`}
              style={
                musicPlaying
                  ? undefined
                  : {
                      background: 'var(--bg-subtle)',
                      color: 'var(--accent-brass)',
                      borderColor: 'var(--border-default)',
                    }
              }
              title={musicPlaying ? 'Pause' : 'Play'}
            >
              {musicPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => openWithTab('tracks')}
              className="group min-w-0 flex-1 text-left cursor-pointer"
              title={lang === 'zh' ? '弹出音乐面板 / 切歌' : 'Open Music Console'}
            >
              <div className="flex items-center gap-1.5">
                <Disc3
                  className={`h-3.5 w-3.5 shrink-0 ${musicPlaying ? 'animate-spin' : ''}`}
                  style={{ color: 'var(--accent-brass)', animationDuration: '6s' }}
                />
                <span
                  className="truncate text-xs font-semibold transition-colors group-hover:text-[var(--accent-brass-bright)]"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {lang === 'zh' ? track.zh : track.title}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-1 text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                <span className="font-mono-num truncate">
                  {track.bpm} BPM · {track.lead}
                </span>
                <div
                  className="flex items-end gap-[2px] rounded px-1 py-0.5"
                  style={{ height: '14px', background: 'var(--bg-subtle)' }}
                  aria-hidden="true"
                >
                  {musicLevels.map((lvl, i) => (
                    <span
                      key={i}
                      className="w-[2px] rounded-full transition-all duration-75"
                      style={{
                        height: `${Math.max(2, Math.round(lvl * 10))}px`,
                        background:
                          lvl > 0.72
                            ? 'var(--accent-vermilion)'
                            : musicPlaying
                              ? 'var(--accent-brass)'
                              : 'var(--border-default)',
                      }}
                    />
                  ))}
                </div>
              </div>
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => musicStep(-1)}
                className="rounded-md p-1 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
                aria-label="Previous track"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => musicStep(1)}
                className="rounded-md p-1 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
                aria-label="Next track"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => musicSetShuffle(!shuffle)}
                aria-pressed={shuffle}
                aria-label={t(lang, 'musicShuffle')}
                title={
                  lang === 'zh'
                    ? shuffle
                      ? '随机播放：已开启'
                      : '随机播放：已关闭'
                    : shuffle
                      ? 'Shuffle: On'
                      : 'Shuffle: Off'
                }
                className="rounded-md p-1 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                style={{
                  background: shuffle ? 'var(--accent-brass-soft)' : 'transparent',
                  color: shuffle ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
                }}
              >
                <Shuffle className="h-3 w-3" />
              </button>
            </div>

            <div className="flex flex-1 items-center gap-1.5 px-1">
              <button
                onClick={toggleMute}
                className="rounded p-0.5 transition-colors hover:text-[var(--ink-primary)] cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                aria-label={vol === 0 ? 'Unmute' : 'Mute'}
              >
                {vol === 0 ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={vol}
                onChange={(e) => musicSetVolume(Number(e.target.value))}
                className="atelier-range w-full cursor-pointer"
                aria-label={t(lang, 'musicVolume')}
              />
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => openWithTab('ambience')}
                className="relative flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-medium transition-all cursor-pointer"
                style={{
                  background: (open && popupTab === 'ambience') || ambientActiveCount > 0 ? 'var(--accent-brass-soft)' : 'var(--bg-elevated)',
                  borderColor: (open && popupTab === 'ambience') || ambientActiveCount > 0 ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: (open && popupTab === 'ambience') || ambientActiveCount > 0 ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                }}
                aria-label="Open ambient soundscape mixer"
                title={lang === 'zh' ? '环境白噪音混音台（雨声/雷声/森林等）' : 'Ambient soundscape mixer'}
              >
                <CloudRain className="h-3.5 w-3.5" />
                {ambientActiveCount > 0 && <span className="font-mono-num text-[9.5px]">{ambientActiveCount}</span>}
              </button>
              <button
                onClick={() => openWithTab('tracks')}
                className="flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-medium transition-all cursor-pointer"
                style={{
                  background: open && popupTab === 'tracks' ? 'var(--accent-brass-soft)' : 'var(--bg-elevated)',
                  borderColor: open && popupTab === 'tracks' ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: open && popupTab === 'tracks' ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                }}
                aria-label="Open music console popup"
                title={lang === 'zh' ? '弹出曲目列表' : 'Pop up playlist & controls'}
              >
                <ListMusic className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <MusicConsolePopup
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={deckRef}
        placement="above-left"
        initialTab={popupTab}
      />
    </>
  );
}
