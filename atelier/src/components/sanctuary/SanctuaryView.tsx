import { primaryRooms, skyScenes } from '@/lib/rooms';
import { SkyRoom, SkyBar, useSkyPose } from './SkyRoom';
import { LibraryLight, localLight } from './LibraryLight';
import { NextEvent } from '../NextEvent';

import { SceneLayer } from './SceneLayer';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  RotateCcw,
  Disc3,
  Maximize2,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { useRemainingMs } from '@/lib/clock';
import { preloadSceneAssets } from '@/lib/sceneAssets';
import type { SanctuaryScene } from '@/types';
import { dayKey, formatMMSS, musicIndex, MUSIC_TRACKS, playClockTick, playIrisChime } from '@/lib/pomodoro';
import { newId } from '@/lib/uuid';
import { t } from '@/lib/i18n';
import {
  ClaudeLibraryLivingCanvas,
  claudeHeartPosition,
  type ClaudeAnchorId,
  type ClaudeLibraryHandle,
} from '@/components/sanctuary/ClaudeLibraryLivingCanvas';
import { LibraryWindowCanvas } from '@/components/sanctuary/LibraryWindowCanvas';
import { LibraryAtmosphereCanvas } from '@/components/sanctuary/LibraryAtmosphereCanvas';
import { LibraryClockwork } from '@/components/sanctuary/LibraryClockwork';
import { LibraryHudWidgets } from '@/components/sanctuary/LibraryHudWidgets';
import { ReadingRoomCanvas } from '@/components/sanctuary/ReadingRoomCanvas';
import { UnderwaterWindow } from '@/components/sanctuary/UnderwaterWindow';
import { TideRoomParticles } from '@/components/sanctuary/TideRoomParticles';
import { TideMirrorWidget } from '@/components/sanctuary/TideMirrorWidget';
import { WhaleLivingCanvas, type WhaleAnchorId } from '@/components/sanctuary/WhaleLivingCanvas';
import { CompanionDrawer } from '@/components/CompanionDrawer';
import { MusicConsolePopup } from '@/components/MusicDeck';

const CLAUDE_HOTSPOTS: ReadonlyArray<{
  id: ClaudeAnchorId;
  left: number;
  top: number;
  w: number;
  h: number;
  label: string;
}> = [
  { id: 'desk', left: 192, top: 325, w: 185, h: 195, label: 'Sit at the writing desk' },
  { id: 'window', left: 550, top: 175, w: 175, h: 282, label: 'Stand by the courtyard arch' },
  { id: 'gallery', left: 745, top: 225, w: 215, h: 285, label: 'Read in the marble gallery' },
];

const WHALE_HOTSPOTS: ReadonlyArray<{
  id: WhaleAnchorId;
  left: number;
  top: number;
  w: number;
  h: number;
  label: string;
}> = [
  { id: 'bed', left: 340, top: 365, w: 170, h: 140, label: 'Sit on the bed' },
  { id: 'prone', left: 175, top: 275, w: 215, h: 105, label: 'Lie on the bed' },
  { id: 'stand', left: 656, top: 320, w: 186, h: 210, label: 'Stand by the window' },
];

export function SanctuaryView() {
  const {
    data,
    setMode,
    setSurface,
    aiOpen,
    setAiOpen,
    setZenOpen,
    startOrResumePomo,
    pausePomo,
    resetPomo,
    toggleTaskDone,
    addTask,
    setSanctuaryScene,
    updateSettings,
    musicPlaying,
  } = useWorkbench();

  const remainingMs = useRemainingMs(data.pomo);

  const lang = data.settings.lang;
  const scene = data.settings.sanctuaryScene;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tk = dayKey();

  const stageContainerRef = useRef<HTMLDivElement>(null);
  const stageRectRef = useRef({ x: 0, y: 0, k: 1 });
  const [stageStyle, setStageStyle] = useState({ x: 0, y: 0, k: 1 });

  const claudeRef = useRef<ClaudeLibraryHandle>(null);
  const whalePointerRef = useRef({ x: 512, y: 286, active: false });
  const irisRef = useRef<HTMLCanvasElement>(null);
  const [irisActive, setIrisActive] = useState(false);

  const [speech, setSpeech] = useState<string | null>(null);
  const speechTimerRef = useRef<number>(0);
  const [hearts, setHearts] = useState<Array<{ id: string; x: number; y: number }>>([]);
  const [clockNow, setClockNow] = useState(() => new Date());
  const [whaleAnchor, setWhaleAnchor] = useState<WhaleAnchorId>('bed');
  const [claudeAnchor, setClaudeAnchor] = useState<ClaudeAnchorId>('desk');
  useEffect(() => {
    setSpeech(null);
    setHearts([]);
  }, [scene, claudeAnchor, whaleAnchor]);
  const musicPillRef = useRef<HTMLDivElement>(null);
  const [musicPopupOpen, setMusicPopupOpen] = useState(false);

  const light = localLight(clockNow.getHours());
  const portrait = stageStyle.k < 0.8 && stageStyle.y >= 174;
  const libraryPoses = lang === 'zh' ? ['书桌', '拱门', '长廊'] : ['Desk', 'Arch', 'Gallery'];
  const tidePoses = lang === 'zh' ? ['坐下', '趴下', '窗边'] : ['Sit', 'Lie down', 'Window'];
  const sky = skyScenes.find((id) => id === scene);
  const { poses, choosePose } = useSkyPose(sky, data.settings);
  const backdrops = [
    ...primaryRooms.map(({ scene, art }) => [scene, art]),
    ['claude-reading', 'reading-bg.webp'],
  ];

  // Responsive stage fitting inside the available viewport
  useLayoutEffect(() => {
    const fit = () => {
      const box = stageContainerRef.current;
      if (!box) return;
      const vw = box.clientWidth;
      const vh = box.clientHeight;
      // Reserve the two toolbar rows on short, narrow viewports.
      const narrow = vw <= 720;
      const shortSky = sky && vh < 525;
      const top = narrow && vh - (vw * 572) / 1024 < 226 ? 112 : shortSky ? 36 : 0;
      const bottom = shortSky ? 54 : 0;
      const k = Math.min(vw / 1024, Math.max(1, vh - top - bottom) / 572);
      const x = (vw - 1024 * k) / 2;
      const y = top + (vh - top - bottom - 572 * k) / 2;
      stageRectRef.current = {
        x: box.getBoundingClientRect().left + x,
        y: box.getBoundingClientRect().top + y,
        k,
      };
      setStageStyle({ x, y, k });
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (stageContainerRef.current) ro.observe(stageContainerRef.current);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [aiOpen, sky]);

  // Live wall clock tick
  useEffect(() => {
    const id = window.setInterval(() => setClockNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Ambient character auto-roaming in Tide Room every 5–10 minutes (resets on manual anchor switch)
  useEffect(() => {
    if (
      scene !== 'whale-bedroom' ||
      !data.settings.autoRoamEnabled ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const minM = Math.max(1, Math.min(60, data.settings.autoRoamMinMinutes || 5));
    const maxM = Math.max(minM, Math.min(120, data.settings.autoRoamMaxMinutes || 10));
    const anchors: WhaleAnchorId[] = ['bed', 'prone', 'stand'];
    let timerId = 0;

    const schedule = (ms: number) => {
      timerId = window.setTimeout(() => {
        if (document.hidden) {
          schedule(15_000);
          return;
        }
        const choices = anchors.filter((a) => a !== whaleAnchor);
        const next = choices[Math.floor(Math.random() * choices.length)];
        if (next) setWhaleAnchor(next);
      }, ms);
    };

    const delayMs = Math.round((minM + Math.random() * (maxM - minM)) * 60_000);
    schedule(delayMs);

    return () => window.clearTimeout(timerId);
  }, [
    scene,
    whaleAnchor,
    data.settings.autoRoamEnabled,
    data.settings.autoRoamMinMinutes,
    data.settings.autoRoamMaxMinutes,
  ]);

  // Ambient character auto-roaming in Claude's Library every 5–10 minutes (resets on manual anchor switch)
  useEffect(() => {
    if (
      scene !== 'claude-desk' ||
      !data.settings.autoRoamEnabled ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const minM = Math.max(1, Math.min(60, data.settings.autoRoamMinMinutes || 5));
    const maxM = Math.max(minM, Math.min(120, data.settings.autoRoamMaxMinutes || 10));
    const anchors: ClaudeAnchorId[] = ['desk', 'window', 'gallery'];
    let timerId = 0;

    const schedule = (ms: number) => {
      timerId = window.setTimeout(() => {
        if (document.hidden) {
          schedule(15_000);
          return;
        }
        const choices = anchors.filter((a) => a !== claudeAnchor);
        const next = choices[Math.floor(Math.random() * choices.length)];
        if (next) setClaudeAnchor(next);
      }, ms);
    };

    const delayMs = Math.round((minM + Math.random() * (maxM - minM)) * 60_000);
    schedule(delayMs);

    return () => window.clearTimeout(timerId);
  }, [
    scene,
    claudeAnchor,
    data.settings.autoRoamEnabled,
    data.settings.autoRoamMinMinutes,
    data.settings.autoRoamMaxMinutes,
  ]);

  const speak = useCallback((text: string) => {
    setSpeech(text);
    window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => setSpeech(null), 5000);
  }, []);

  const spawnHeart = useCallback((x: number, y: number) => {
    const id = newId();
    setHearts((prev) => [...prev.slice(-10), { id, x, y }]);
    window.setTimeout(() => setHearts((prev) => prev.filter((h) => h.id !== id)), 1300);
  }, []);

  // Brass clock-face iris transition between Claude's Library and Reading Room
  const transitionWithIris = useCallback(
    async (target: SanctuaryScene) => {
      if (irisActive || target === scene) return;
      if (
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !((target === 'claude-reading' && scene === 'claude-desk') ||
          (target === 'claude-desk' && scene === 'claude-reading'))
      ) {
        setSanctuaryScene(target);
        return;
      }
      setIrisActive(true);
      const preloadReading = preloadSceneAssets(target);
      const from: [number, number] = scene === 'claude-desk' ? [121, 176] : [207, 384];
      const to: [number, number] = target === 'claude-reading' ? [207, 384] : [121, 176];

      const cv = irisRef.current;
      const g = cv?.getContext('2d');
      const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

      const drawIris = (cx: number, cy: number, r: number, rot: number) => {
        if (!g) return;
        g.setTransform(2, 0, 0, 2, 0, 0);
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, 1024, 572);
        g.fillStyle = '#140b06';
        g.fillRect(0, 0, 1024, 572);
        if (r <= 0) return;
        g.globalCompositeOperation = 'destination-out';
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
        const grd = g.createRadialGradient(cx, cy, r, cx, cy, r + 26);
        grd.addColorStop(0, 'rgba(255,214,140,0.95)');
        grd.addColorStop(0.25, 'rgba(200,140,60,0.9)');
        grd.addColorStop(1, 'rgba(60,30,10,0)');
        g.fillStyle = grd;
        g.beginPath();
        g.arc(cx, cy, r + 26, 0, Math.PI * 2);
        g.arc(cx, cy, r, 0, Math.PI * 2, true);
        g.fill();
        g.strokeStyle = '#ffe1a0';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(cx, cy, r + 1, 0, Math.PI * 2);
        g.stroke();
        g.save();
        g.translate(cx, cy);
        g.rotate(rot);
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2;
          const big = i % 5 === 0;
          g.strokeStyle = big ? '#3a1a08' : 'rgba(58,26,8,0.6)';
          g.lineWidth = big ? 2 : 1;
          g.beginPath();
          g.moveTo(Math.sin(a) * (r + 3), -Math.cos(a) * (r + 3));
          g.lineTo(Math.sin(a) * (r + (big ? 11 : 7)), -Math.cos(a) * (r + (big ? 11 : 7)));
          g.stroke();
        }
        if (r > 40) {
          g.fillStyle = '#ffdc96';
          g.font = '700 12px IMFell, Georgia, serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            g.fillText(ROMAN[i], Math.sin(a) * (r + 20), -Math.cos(a) * (r + 20));
          }
        }
        g.restore();
      };

      const animate = (cx: number, cy: number, closing: boolean, ms: number, dir: number) =>
        new Promise<void>((resolve) => {
          const Rmax = Math.hypot(Math.max(cx, 1024 - cx), Math.max(cy, 572 - cy)) + 30;
          const t0 = performance.now();
          const step = (now: number) => {
            const u = Math.min(1, (now - t0) / ms);
            const e = closing ? 1 - Math.pow(1 - u, 3) : u * u * u;
            const r = closing ? Rmax * (1 - e) : Rmax * e;
            drawIris(cx, cy, r, ((dir * (now - t0)) / 1000) * (closing ? 3.2 : 2.2) * Math.PI);
            // Quantize the iris edge into small tiles as the pixel-art room comes into view.
            if (g && r > 4 && r < Rmax * 0.95) {
              g.fillStyle = '#140b06';
              const cell = 10;
              for (let y = 0; y < 572; y += cell)
                for (let x = 0; x < 1024; x += cell) {
                  const distance = Math.hypot(x - cx, y - cy);
                  if (
                    distance > r - 52 &&
                    distance < r + 12 &&
                    distance > r - (52 * ((x * 71 + y * 43) % 97)) / 97
                  )
                    g.fillRect(x, y, cell, cell);
                }
            }
            if (u < 1) requestAnimationFrame(step);
            else resolve();
          };
          requestAnimationFrame(step);
        });

      if (data.settings.soundEnabled) {
        for (let i = 0; i < 5; i++) playClockTick(i * 0.11, i % 2 === 1);
      }
      await Promise.all([animate(from[0], from[1], true, 640, 1), preloadReading]);
      if (data.settings.soundEnabled) playIrisChime();
      setSanctuaryScene(target);
      await new Promise((r) => window.setTimeout(r, 150));
      await animate(to[0], to[1], false, 780, -1);
      setIrisActive(false);
    },
    [data.settings.soundEnabled, irisActive, scene, setSanctuaryScene],
  );

  const openTasks = data.tasks.filter(
    (item) => item.status !== 'done' && item.status !== 'archived' && item.parentId === null,
  );
  const timeText = formatMMSS(remainingMs);
  const pomoActive = data.pomo.status === 'running' || data.pomo.status === 'paused';
  const pomoFrac = Math.max(0, Math.min(1, remainingMs / (data.pomo.plannedSec * 1000 || 1)));
  const pomoIsBreak = data.pomo.phase !== 'focus';
  const phaseShort =
    data.pomo.status === 'paused'
      ? t(lang, 'statusPaused')
      : data.pomo.phase === 'focus'
        ? data.pomo.status === 'idle'
          ? t(lang, 'statusReady')
          : t(lang, 'phaseFocus')
        : t(lang, 'phaseShort');

  const currentTrack = MUSIC_TRACKS[musicIndex(data.settings.music.trackIndex)];

  return (
    <div
      className="flex h-full w-full overflow-hidden"
      style={{
        background: 'var(--sanctuary-backdrop)',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div
        ref={stageContainerRef}
        className="room-frame relative flex-1 overflow-hidden"
        data-portrait={portrait}
        onPointerMove={(e) => {
          const st = stageRectRef.current;
          const sx = (e.clientX - st.x) / st.k;
          const sy = (e.clientY - st.y) / st.k;
          whalePointerRef.current = { x: sx, y: sy, active: true };
        }}
        onPointerLeave={() => {
          whalePointerRef.current.active = false;
        }}
      >
        {backdrops.map(([id, path]) => (
          <div
            key={id}
            className="room-bleed"
            aria-hidden="true"
            style={{ opacity: scene === id ? 1 : 0, backgroundImage: 'url(/assets/scenes/' + path + ')' }}
          />
        ))}
        <div className="living-bar pointer-events-none absolute inset-x-4 top-3.5 z-30 flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              onClick={() => setMode('atelier')}
              className="group flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold backdrop-blur-xl transition-all hover:border-[var(--accent-brass)] cursor-pointer"
              style={{
                background: 'var(--sanctuary-glass)',
                borderColor: 'var(--sanctuary-border)',
                color: 'var(--sanctuary-ink)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                style={{ color: 'var(--accent-brass)' }}
              />
              {t(lang, 'returnAtelier')}
            </button>

            {/* Scene Switcher — Walking between rooms transitions the entire app palette */}
            <div
              className="flex items-center gap-0.5 rounded-xl border p-1 text-xs backdrop-blur-xl"
              style={{
                background: 'var(--sanctuary-glass)',
                borderColor: 'var(--sanctuary-border)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              {primaryRooms.map(({ scene: id, name, Icon, colors }) => {
                const active = scene === id;
                const label = t(lang, name);
                const [, swatch, secondarySwatch] = colors[data.settings.theme];
                return (
                  <button
                    key={id}
                    title={label}
                    aria-label={label}
                    aria-pressed={active}
                    onClick={() => void transitionWithIris(id)}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition-all cursor-pointer ${
                      active ? 'atelier-btn-primary' : 'hover:bg-white/5'
                    }`}
                    style={
                      active
                        ? undefined
                        : {
                            background: 'transparent',
                            color: 'var(--sanctuary-ink-muted)',
                          }
                    }
                  >
                    <span className="flex items-center -space-x-0.5" aria-hidden="true">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          background: active ? 'var(--ink-on-accent)' : swatch,
                          opacity: active ? 0.8 : 0.9,
                        }}
                      />
                      {secondarySwatch && (
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            background: active ? 'var(--accent-lantern)' : secondarySwatch,
                          }}
                        />
                      )}
                    </span>
                    <Icon size={14} />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div ref={musicPillRef}>
              <button
                className="music-toggle"
                onClick={() => setMusicPopupOpen((v) => !v)}
                aria-expanded={musicPopupOpen}
                aria-label={lang === 'zh' ? '音乐和环境音' : 'Music and soundscapes'}
              >
                <Disc3 size={16} className={musicPlaying ? 'motion-safe:animate-spin' : ''} />
                <span>{lang === 'zh' ? currentTrack.zh : currentTrack.title}</span>
              </button>
            </div>
            <MusicConsolePopup
              open={musicPopupOpen}
              onClose={() => setMusicPopupOpen(false)}
              anchorRef={musicPillRef}
              placement="below-right"
              initialTab="tracks"
            />

            <button
              aria-label={t(lang, 'btnZen')}
              onClick={() => setZenOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border px-3 py-2 font-mono-num text-xs font-semibold backdrop-blur-xl transition-all hover:border-[var(--accent-brass)] cursor-pointer"
              style={{
                background: 'var(--sanctuary-glass)',
                borderColor: 'var(--sanctuary-border)',
                color: 'var(--accent-brass-bright)',
                boxShadow: 'var(--shadow-card)',
              }}
              title={t(lang, 'btnZen')}
            >
              {scene === 'whale-bedroom' && !pomoActive && !portrait && <span>{timeText}</span>}
              <Maximize2 className="h-3 w-3 opacity-80" />
            </button>

            {/* Dark / Light quick toggle */}
            <button
              onClick={() => updateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' })}
              className="rounded-xl border p-2 backdrop-blur-xl transition-all hover:border-[var(--accent-brass)] cursor-pointer"
              style={{
                background: 'var(--sanctuary-glass)',
                borderColor: 'var(--sanctuary-border)',
                color: 'var(--sanctuary-ink)',
                boxShadow: 'var(--shadow-card)',
              }}
              title={lang === 'zh' ? '切换深浅色' : 'Toggle dark / light lighting'}
            >
              {data.settings.theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Toggle AI Drawer */}
            <button
              aria-label={t(lang, 'aiHeading')}
              aria-pressed={aiOpen}
              onClick={() => setAiOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold backdrop-blur-xl transition-all cursor-pointer ${
                aiOpen ? 'atelier-btn-primary border-transparent' : 'hover:border-[var(--accent-brass)]'
              }`}
              style={
                aiOpen
                  ? undefined
                  : {
                      background: 'var(--sanctuary-glass)',
                      borderColor: 'var(--sanctuary-border)',
                      color: 'var(--sanctuary-ink)',
                      boxShadow: 'var(--shadow-card)',
                    }
              }
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t(lang, 'aiHeading')}</span>
            </button>
          </div>
        </div>

        {portrait && (
          <div data-room-tools className="absolute inset-x-4 z-20" style={{ top: stageStyle.y - 62 }}>
            <NextEvent room />
          </div>
        )}

        {portrait && scene !== 'claude-reading' && (
          <div
            data-room-tools
            className="absolute inset-x-0 z-20 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold"
            style={{ top: stageStyle.y + 572 * stageStyle.k + 16, color: 'var(--sanctuary-ink)' }}
          >
            <button
              className="atelier-btn-primary inline-flex h-11 items-center gap-2 rounded-full px-4 tabular-nums"
              onClick={data.pomo.status === 'running' ? pausePomo : startOrResumePomo}
              aria-label={
                t(
                  lang,
                  data.pomo.status === 'running'
                    ? 'btnPause'
                    : data.pomo.status === 'paused'
                      ? 'btnResume'
                      : 'btnStart',
                ) +
                ' ' +
                timeText
              }
            >
              {data.pomo.status === 'running' ? <Pause size={15} /> : <Play size={15} />} {timeText}
            </button>
            <button
              className="grid h-11 w-11 place-items-center rounded-full border"
              style={{ borderColor: 'var(--sanctuary-border)', background: 'var(--sanctuary-glass)' }}
              aria-label={t(lang, 'btnReset')}
              onClick={resetPomo}
            >
              <RotateCcw size={16} />
            </button>
            {scene === 'claude-desk' && (
              <button
                className="inline-flex h-11 items-center gap-2 rounded-full border px-3"
                style={{ borderColor: 'var(--sanctuary-border)', background: 'var(--sanctuary-glass)' }}
                onClick={() => void transitionWithIris('claude-reading')}
              >
                <BookOpen size={16} />
                {t(lang, 'sceneClaudeReading')}
              </button>
            )}
            {!sky && <div className="pose-picks">
              {scene === 'claude-desk'
                ? CLAUDE_HOTSPOTS.map((h, i) => (
                    <button
                      key={h.id}
                      aria-pressed={claudeAnchor === h.id}
                      onClick={() => {
                        setClaudeAnchor(h.id);
                      }}
                    >
                      {libraryPoses[i]}
                    </button>
                  ))
                : WHALE_HOTSPOTS.map((h, i) => (
                    <button
                      key={h.id}
                      aria-pressed={whaleAnchor === h.id}
                      onClick={() => setWhaleAnchor(h.id)}
                    >
                      {tidePoses[i]}
                    </button>
                  ))}
            </div>}
          </div>
        )}
        {sky && (
          <SkyBar scene={sky} pose={poses[sky]} select={choosePose} count={openTasks.length}
            top={portrait ? stageStyle.y + 572 * stageStyle.k + 72 : undefined} />
        )}
        {/* Scaled 1024×572 Scenic Stage */}
        <div
          data-sanctuary-stage="true"
          className="absolute left-0 top-0 h-[572px] w-[1024px] origin-top-left overflow-hidden"
          style={{
            transform: `translate(${stageStyle.x}px, ${stageStyle.y}px) scale(${stageStyle.k})`,
            boxShadow: 'var(--sanctuary-frame-shadow)',
          }}
        >
          {/* SCENE 1: CLAUDE'S GOTHIC LIBRARY DESK */}
          <SceneLayer kind="room" covered={irisActive} active={scene === 'claude-desk'}>
            <div className="relative h-[572px] w-[1024px] overflow-hidden bg-[#f2e8d4]">
              <LibraryWindowCanvas light={light} left={556} top={14} width={264} height={252} speed={1} />

              {/* Layer 2: 2x HD Library C Rotunda Foreground Mask (sky panes transparent, mullions/columns crisp) */}
              <img
                src="/assets/scenes/claude/library_fg_mask.png"
                alt="Claude's Imperial Rotunda Library"
                className="pointer-events-none absolute inset-0 h-full w-full select-none"
                draggable={false}
              />

              <LibraryLight light={light} />
              <LibraryClockwork
                compact={portrait}
                lang={lang}
                onEnterReadingRoom={() => void transitionWithIris('claude-reading')}
              />

              {/* Layer 4: Anchor-Switching Hotspots (Desk Seated / Courtyard Arch / Marble Gallery) */}
              {CLAUDE_HOTSPOTS.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={h.id === claudeAnchor}
                  onClick={() => setClaudeAnchor(h.id)}
                  className="absolute z-10 cursor-pointer rounded-xl transition-colors hover:bg-[#fff6dc]/15"
                  style={{ left: h.left, top: h.top, width: h.w, height: h.h }}
                  aria-label={
                    lang === 'zh'
                      ? { desk: '坐在书桌旁', window: '站在庭院拱门旁', gallery: '在大理石长廊阅读' }[h.id]
                      : h.label
                  }
                />
              ))}

              {/* Layer 5: 3-Anchor HD Live2D Claude Rig (pose-specific blink, pointer tracking, pat/book reactions) */}
              {(['desk', 'window', 'gallery'] as const).map((pose) => (
                <SceneLayer kind="pose" key={pose} active={pose === claudeAnchor}>
                  <ClaudeLibraryLivingCanvas
                    ref={pose === claudeAnchor ? claudeRef : undefined}
                    anchor={pose}
                    lang={lang}
                    pointerRef={whalePointerRef}
                    onSpeak={speak}
                    onSpawnHeart={spawnHeart}
                  />
                </SceneLayer>
              ))}

              {/* Layer 6: Diagonal Morning Sunbeams, Twinkling Golden Dust Motes & Teacup Steam */}
              <div className="pointer-events-none absolute inset-0 z-[24]">
                <LibraryAtmosphereCanvas light={light} width={1024} height={572} speed={1} />
              </div>

              {/* Layer 7: Scheme 2 Diegetic Widgets (Desk Bell + Ivory-Parchment Todo & Calendar Folios) */}
              <div data-room-tools>
                <LibraryHudWidgets
                  lang={lang}
                  todayKey={tk}
                  openTasks={openTasks}
                  events={data.events}
                  hideRightFolio={claudeAnchor === 'gallery'}
                  onToggleTaskDone={toggleTaskDone}
                  onAddTask={(title) => addTask({ title, due: tk, priority: 1 })}
                  onOpenTasks={() => {
                    setMode('atelier');
                    setSurface('tasks');
                  }}
                  onOpenCalendar={() => {
                    setMode('atelier');
                    setSurface('calendar');
                  }}
                  onRingBell={() => {
                    claudeRef.current?.happy(1800);
                    speak(
                      lang === 'zh'
                        ? '听见黄铜铃声了，有什么安排直接吩咐吧。'
                        : 'You rang the brass bell? Ready whenever you are.',
                    );
                  }}
                  onReact={(text, heart) => {
                    speak(text);
                    if (heart) {
                      claudeRef.current?.happy(1600);
                      const { x, y } = claudeHeartPosition(claudeAnchor);
                      spawnHeart(x, y);
                    } else {
                      claudeRef.current?.nod();
                    }
                  }}
                />
              </div>
              {/* Floating Hearts on Head-Pat */}
              {hearts.map((h) => (
                <span
                  key={h.id}
                  aria-hidden="true"
                  className="pointer-events-none absolute z-30 text-base text-[#e67c68] drop-shadow"
                  style={{
                    left: h.x,
                    top: h.y,
                    animation: reducedMotion ? 'none' : 'heartFloat 1.25s ease-out forwards',
                  }}
                >
                  ♥
                </span>
              ))}

              {/* Warm Ivory-Parchment Speech Bubble */}
              {speech && (
                <div
                  onClick={() => setAiOpen(true)}
                  className="pointer-events-auto absolute left-1/2 top-16 z-30 -translate-x-1/2 cursor-pointer rounded-xl border px-4 py-2 text-xs shadow-lg backdrop-blur-md animate-fade-up"
                  style={{
                    background: 'rgba(252, 246, 234, 0.92)',
                    borderColor: 'rgba(176, 134, 62, 0.58)',
                    color: '#2e1b0e',
                  }}
                >
                  {speech}
                </div>
              )}
            </div>
          </SceneLayer>

          {/* SCENE 2: CLAUDE'S READING ROOM */}
          <SceneLayer kind="room" covered={irisActive} active={scene === 'claude-reading'}>
            <ReadingRoomCanvas
              lang={lang}
              timeText={timeText}
              phaseText={phaseShort}
              onReturnDesk={() => void transitionWithIris('claude-desk')}
            />
          </SceneLayer>

          {/* SCENE 4: WHALE'S TIDE ROOM */}
          <SceneLayer kind="room" covered={irisActive} active={scene === 'whale-bedroom'}>
            <div className="relative h-[572px] w-[1024px] overflow-hidden bg-[#07131e]">
              {/* Layer 1: Hybrid 2.5D Painterly Underwater Window Animation */}
              <UnderwaterWindow
                layersBasePath="/assets/scenes/whale/window_layers"
                cx={656}
                cy={186.5}
                size={340}
                speed={1}
              />
              {/* Layer 1.5: Diegetic Glass-Etched Porthole Timer (behind bevel & brass lamp, bathed in room + underwater lighting) */}
              <div
                aria-hidden={!pomoActive}
                className="pointer-events-none absolute overflow-hidden rounded-full motion-safe:transition-opacity motion-safe:duration-[900ms] ease-out"
                style={{
                  left: 656 - 170,
                  top: 186.5 - 170,
                  width: 340,
                  height: 340,
                  opacity: pomoActive ? (data.pomo.status === 'paused' ? 0.52 : 1) : 0,
                }}
              >
                {/* Warm left-side paper lantern spill + lower-right brass lamp bounce across the glass */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse 56% 42% at 24% 28%, rgba(252, 206, 138, 0.14), transparent 72%), radial-gradient(ellipse 46% 36% at 62% 84%, rgba(244, 178, 92, 0.11), transparent 70%)',
                    mixBlendMode: 'screen',
                  }}
                />
                {/* Moving underwater caustic light band sweeping behind the etched digits */}
                <div
                  className="absolute"
                  style={{
                    left: 55,
                    top: 38,
                    width: 230,
                    height: 86,
                    background:
                      'linear-gradient(108deg, transparent 15%, rgba(182, 236, 255, 0.22) 48%, rgba(255, 224, 172, 0.14) 64%, transparent 88%)',
                    filter: 'blur(9px)',
                    mixBlendMode: 'screen',
                    animation: reducedMotion ? 'none' : 'windowCausticSweep 7.5s ease-in-out infinite',
                  }}
                />
                <svg
                  viewBox="0 0 340 340"
                  className="absolute inset-0 h-full w-full"
                  style={{
                    animation: reducedMotion
                      ? 'none'
                      : data.pomo.status === 'running'
                        ? 'windowTimerCaustic 7.5s ease-in-out infinite'
                        : undefined,
                  }}
                >
                  <defs>
                    {/* Directional lighting gradient: left warm lantern spill -> center glacial sunbeam -> right deep pelagic shade */}
                    <linearGradient id="tideGlassLit" x1="0%" y1="15%" x2="100%" y2="85%">
                      <stop offset="0%" stopColor="#f8dfba" stopOpacity="0.92" />
                      <stop offset="34%" stopColor="#e8f8ff" stopOpacity="0.96" />
                      <stop offset="70%" stopColor={pomoIsBreak ? '#9cecd8' : '#a8e2fa'} stopOpacity="0.86" />
                      <stop offset="100%" stopColor="#5e9ebb" stopOpacity="0.68" />
                    </linearGradient>
                    {/* Recessed glass rim progress gradient */}
                    <linearGradient id="tideRimArc" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#f5cfa0" stopOpacity="0.72" />
                      <stop offset="45%" stopColor={pomoIsBreak ? '#7ae4ca' : '#8ee4ff'} stopOpacity="0.82" />
                      <stop offset="100%" stopColor="#468bb0" stopOpacity="0.42" />
                    </linearGradient>
                    <filter id="tideGlassDepth" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow
                        dx="0.8"
                        dy="1.8"
                        stdDeviation="2.2"
                        floodColor="#030d19"
                        floodOpacity="0.62"
                      />
                      <feDropShadow
                        dx="0"
                        dy="0"
                        stdDeviation="3.5"
                        floodColor={pomoIsBreak ? '#6ee6c8' : '#8ae0ff'}
                        floodOpacity="0.28"
                      />
                    </filter>
                  </defs>

                  {/* Hairline progress arc etched around the inner glass perimeter */}
                  <circle
                    cx="170"
                    cy="170"
                    r="160"
                    fill="none"
                    stroke="rgba(165, 224, 248, 0.12)"
                    strokeWidth="1.4"
                  />
                  <circle
                    cx="170"
                    cy="170"
                    r="160"
                    fill="none"
                    stroke="url(#tideRimArc)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeDasharray={`${(pomoFrac * 2 * Math.PI * 160).toFixed(1)} ${(2 * Math.PI * 160).toFixed(1)}`}
                    transform="rotate(-90 170 170)"
                    style={{ transition: 'stroke-dasharray 300ms linear' }}
                  />

                  {/* Diegetic etched glass readout in upper sunlit water zone (above whale & jellyfish) */}
                  <g filter="url(#tideGlassDepth)" style={{ mixBlendMode: 'screen' }}>
                    <text
                      x="170"
                      y="96"
                      textAnchor="middle"
                      fill="url(#tideGlassLit)"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontVariantNumeric: 'tabular-nums lining-nums',
                        fontSize: '40px',
                        fontWeight: 500,
                        letterSpacing: '0.07em',
                      }}
                    >
                      {!portrait && timeText}
                    </text>
                    <line
                      x1="126"
                      y1="106"
                      x2="214"
                      y2="106"
                      stroke="url(#tideGlassLit)"
                      strokeOpacity="0.28"
                      strokeWidth="0.8"
                    />
                    <text
                      x="170"
                      y="121"
                      textAnchor="middle"
                      fill="url(#tideGlassLit)"
                      fillOpacity="0.78"
                      style={{
                        fontFamily: 'var(--font-sans)',
                        fontSize: '8.5px',
                        fontWeight: 600,
                        letterSpacing: '0.28em',
                        textTransform: 'uppercase',
                      }}
                    >
                      {phaseShort} · {data.pomo.round}/{data.settings.rounds}
                    </text>
                  </g>
                </svg>
              </div>
              {/* Layer 2: Bedroom foreground mask (preserves room, window bevel, and brass floor lamp in front of glass) */}
              <img
                src="/assets/scenes/whale/bedroom_fg_mask.png"
                alt="Tide Room"
                className="pointer-events-none absolute inset-0 h-full w-full select-none"
                draggable={false}
              />
              {/* Subtle breathing caustic reflection on the left concrete window bevel */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute"
                style={{
                  left: 458,
                  top: 18,
                  width: 130,
                  height: 340,
                  background:
                    'radial-gradient(ellipse at 38% 48%, rgba(125, 215, 245, 0.12) 0%, rgba(52, 148, 190, 0.04) 45%, rgba(0, 0, 0, 0) 75%)',
                  mixBlendMode: 'screen',
                  animation: reducedMotion ? 'none' : 'bevelPulse 7.5s ease-in-out infinite',
                }}
              />
              {/* Layer 3: Anchor-switching hotspots (inactive anchors switch pose; clicking the character pats/interacts) */}
              {WHALE_HOTSPOTS.map((h) => (
                <button
                  key={h.id}
                  aria-pressed={h.id === whaleAnchor}
                  onClick={() => setWhaleAnchor(h.id)}
                  className="absolute z-10 cursor-pointer rounded-lg hover:bg-white/5"
                  style={{ left: h.left, top: h.top, width: h.w, height: h.h }}
                  aria-label={
                    lang === 'zh' ? { bed: '坐在床边', prone: '趴在床上', stand: '站在窗边' }[h.id] : h.label
                  }
                />
              ))}
              {/* Keep the mirror interactive above the standing pose. */}
              <div data-room-tools>
                <TideMirrorWidget
                  lang={lang}
                  todayKey={tk}
                  clockNow={clockNow}
                  pomo={data.pomo}
                  remainingMs={remainingMs}

                  phaseShort={phaseShort}
                  totalRounds={data.settings.rounds}
                  openTasks={openTasks}
                  events={data.events}
                  whaleStanding={whaleAnchor === 'stand'}
                  onStartOrResumePomo={startOrResumePomo}
                  onPausePomo={pausePomo}
                  onResetPomo={resetPomo}
                  onOpenZen={() => setZenOpen(true)}
                  onToggleTaskDone={toggleTaskDone}
                  onAddTask={(title) => addTask({ title, due: tk, priority: 1 })}
                  onOpenTasks={() => {
                    setMode('atelier');
                    setSurface('tasks');
                  }}
                  onOpenCalendar={() => {
                    setMode('atelier');
                    setSurface('calendar');
                  }}
                  onReact={(text, heart) => {
                    speak(text);
                    if (heart) {
                      const hx = whaleAnchor === 'stand' ? 781 : whaleAnchor === 'prone' ? 286 : 396;
                      const hy = whaleAnchor === 'stand' ? 216 : whaleAnchor === 'prone' ? 292 : 272;
                      spawnHeart(hx, hy);
                    }
                  }}
                />
              </div>
              {/* Layer 5: Living multi-part animated whale-girl rig (always IN FRONT of wall mirror!) */}
              {(['bed', 'prone', 'stand'] as const).map((pose) => (
                <SceneLayer kind="pose" key={pose} active={pose === whaleAnchor}>
                  <WhaleLivingCanvas
                    anchor={pose}
                    lang={lang}
                    pointerRef={whalePointerRef}
                    onSpeak={speak}
                    onSpawnHeart={spawnHeart}
                  />
                </SceneLayer>
              ))}
              {/* Layer 6: Ambient floating air particles & warm lamp breath */}
              <div className="pointer-events-none absolute inset-0 z-[25]">
                <TideRoomParticles width={1024} height={572} speed={1} />
              </div>
              {/* Floating Hearts on head pat */}
              {hearts.map((h) => (
                <span
                  key={h.id}
                  aria-hidden="true"
                  className="pointer-events-none absolute z-30 text-base text-pink-300 drop-shadow"
                  style={{
                    left: h.x,
                    top: h.y,
                    animation: reducedMotion ? 'none' : 'heartFloat 1.25s ease-out forwards',
                  }}
                >
                  ♥
                </span>
              ))}
              {/* Speech Bubble */}
              {speech && (
                <div
                  className="pointer-events-none absolute left-1/2 top-[178px] z-30 -translate-x-1/2 rounded-xl border px-4 py-2 text-xs backdrop-blur-md animate-fade-up"
                  style={{
                    background: 'rgba(10, 24, 38, 0.86)',
                    borderColor: 'rgba(120, 200, 232, 0.42)',
                    color: '#e6f5ff',
                  }}
                >
                  {speech}
                </div>
              )}
            </div>
          </SceneLayer>

          {skyScenes.map((id) => (
            <SceneLayer key={id} kind="room" active={scene === id} covered={irisActive}>
              <SkyRoom scene={id} pose={poses[id]} portrait={portrait} select={choosePose}
                time={timeText} phase={phaseShort} remaining={pomoFrac} />
            </SceneLayer>
          ))}

          {/* Clock Iris Overlay Canvas */}
          <canvas
            ref={irisRef}
            width={2048}
            height={1144}
            className={`pointer-events-none absolute inset-0 z-40 h-[572px] w-[1024px] ${irisActive ? 'block' : 'hidden'}`}
          />
        </div>
      </div>

      {/* Shared Companion AI Drawer can be opened seamlessly in Sanctuary Mode too */}
      <CompanionDrawer />
    </div>
  );
}
