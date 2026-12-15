import { t } from '@/lib/i18n';
import { primaryRooms, roomFor, type PrimaryScene } from '@/lib/rooms';
import { SkyArt } from './sanctuary/SkyArt';
import { LibraryLight, localLight } from './sanctuary/LibraryLight';
import { displayDate } from '@/lib/calendar';
import { SceneLayer } from './sanctuary/SceneLayer';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ChevronDown,
  Flame,
  Timer,
  X,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { dayKey } from '@/lib/pomodoro';
import { UnderwaterWindow } from './sanctuary/UnderwaterWindow';
import { LibraryWindowCanvas } from './sanctuary/LibraryWindowCanvas';
import { WhaleLivingCanvas } from './sanctuary/WhaleLivingCanvas';
import { ClaudeLibraryLivingCanvas } from './sanctuary/ClaudeLibraryLivingCanvas';

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const zh = useWorkbench().data.settings.lang === 'zh';
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="sheet"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button className="ico" title={zh ? '关闭' : 'Close'} onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function RoomArt({ scene }: { scene: PrimaryScene }) {
  const {
    data: {
      settings: { lang },
    },
  } = useWorkbench();
  const holder = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  useEffect(() => {
    if (still) return;
    function move(e: PointerEvent) {
      const rect = holder.current!.getBoundingClientRect();
      pointerRef.current = {
        x: (e.clientX - rect.left) / scale,
        y: (e.clientY - rect.top) / scale,
        active: true,
      };
    }
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [scale, still]);
  useLayoutEffect(() => {
    const el = holder.current!;
    const resize = () => setScale(el.clientWidth / 1024);
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const toggle = () => setStill(mq.matches);
    mq.addEventListener('change', toggle);
    return () => {
      observer.disconnect();
      mq.removeEventListener('change', toggle);
    };
  }, []);
  const light = localLight(new Date().getHours());
  const props = { lang, pointerRef, onSpeak: () => {}, onSpawnHeart: () => {} };
  return (
    <div className="room-art" data-scene={scene} ref={holder} aria-hidden="true" inert>
      <div className="room-stage" style={{ transform: 'scale(' + scale + ')' }}>
        {scene === 'cloud-atlas' || scene === 'first-snow' ? (
          <SkyArt scene={scene} pose={0} />
        ) : scene === 'whale-bedroom' ? (
          <>
            {!still && <UnderwaterWindow layersBasePath="/assets/scenes/whale/window_layers" />}
            <img alt="" src={'/assets/scenes/whale/bedroom' + (still ? '.jpg' : '_fg_mask.png')} />
            {still ? (
              <img
                className="still-pose"
                style={{ left: 328, top: 252, width: 154, height: 246 }}
                alt=""
                src="/assets/scenes/whale/sprite_A_bed.png"
              />
            ) : (
              <WhaleLivingCanvas anchor="bed" {...props} />
            )}
          </>
        ) : (
          <>
            <LibraryWindowCanvas light={light} left={556} top={14} width={264} height={252} speed={1} />
            <img alt="" src="/assets/scenes/claude/library_fg_mask.png" />
            {still ? (
              <img
                className="still-pose"
                style={{ left: 224, top: 294, width: 184, height: 224 }}
                alt=""
                src="/assets/scenes/claude/rig/A_body.png"
              />
            ) : (
              <ClaudeLibraryLivingCanvas anchor="desk" {...props} />
            )}
            <LibraryLight light={light} />
          </>
        )}
      </div>
    </div>
  );
}

export function RoomBanner() {
  const { data, focusStats, setSurface, setSanctuaryScene, setMode, zenOpen } = useWorkbench();
  const zh = data.settings.lang === 'zh';
  const active = roomFor(data.settings.sanctuaryScene);
  const [sheet, setSheet] = useState<'rooms' | 'stats' | null>(null);
  const today = new Date();
  const hour = today.getHours();
  const greeting = zh
    ? hour < 5
      ? '夜深了'
      : hour < 12
        ? '早上好'
        : hour < 18
          ? '下午好'
          : '晚上好'
    : hour < 5
      ? 'Still up'
      : hour < 12
        ? 'Good morning'
        : hour < 18
          ? 'Good afternoon'
          : 'Good evening';
  const date = displayDate(today, data.settings.lang, 'hero');
  const done = data.tasks.filter(
    (t) => t.status === 'done' && t.completedAt && dayKey(new Date(t.completedAt)) === dayKey(),
  ).length;
  const { todayMinutes, streakDays, last7Days } = focusStats;
  const max = Math.max(1, ...last7Days.map((d) => d.minutes));
  const room = t(data.settings.lang, active.name);
  const enterLabel = (zh ? '进入' : 'Enter ') + room;
  function enterRoom() {
    if (data.settings.sanctuaryScene === 'claude-reading') setSanctuaryScene('claude-desk');
    setSheet(null);
    setMode('sanctuary');
  }
  return (
    <section className="banner">
      {!zenOpen &&
        !(data.settings.focusLock && data.pomo.status !== 'idle' && data.pomo.phase === 'focus') &&
        primaryRooms.map(({ scene }) => (
          <SceneLayer key={scene} kind="banner" active={active.scene === scene}>
            <RoomArt scene={scene} />
          </SceneLayer>
        ))}
      <button className="scene-entry" aria-label={enterLabel} onClick={enterRoom} tabIndex={-1} />
      <div className="frame greeting">
        <div className="date">
          <CalendarDays size={15} />
          {date}
        </div>
        <h1>
          {greeting}
          {zh ? '，' : ', '}
          <span className="greeting-name">
            <em>Chris</em>
            <span className="salutation-end">{zh ? '。' : hour < 5 ? '?' : '.'}</span>
          </span>
        </h1>
        <div className="summary">
          <button onClick={() => setSheet('stats')}>
            <Timer />
            {zh ? '专注 ' + todayMinutes + ' 分钟' : todayMinutes + ' min focused'}
          </button>
          <button onClick={() => setSurface('tasks')}>
            <CheckCheck />
            {zh ? '完成 ' + done + ' 项' : done + (done === 1 ? ' task done' : ' tasks done')}
          </button>
          <button onClick={() => setSheet('stats')}>
            <Flame />
            {zh ? '连续 ' + streakDays + ' 天' : streakDays + ' day streak'}
          </button>
        </div>
        <div className="portals">
          <button className="entrance-name" aria-label={enterLabel} onClick={enterRoom}>
            <active.Icon size={16} />
            <span>{enterLabel}</span>
            <ArrowUpRight size={15} />
          </button>
          <button
            className="swap-room"
            title={zh ? '切换房间' : 'Switch rooms'}
            aria-haspopup="dialog"
            onClick={() => setSheet('rooms')}
          >
            <ChevronDown size={15} />
          </button>
        </div>
      </div>
      {sheet === 'rooms' && (
        <Sheet title={zh ? '选择房间' : 'Choose a room'} close={() => setSheet(null)}>
          <div className="rooms">
            {primaryRooms.map(({ scene, art, name }) => (
              <button
                key={scene}
                aria-pressed={active.scene === scene}
                onClick={() => {
                  setSanctuaryScene(scene);
                  setSheet(null);
                }}
              >
                <img alt="" src={'/assets/scenes/' + art} />
                {t(data.settings.lang, name)}
              </button>
            ))}
          </div>
          <button className="primary" onClick={enterRoom}>
            {zh ? '进入当前房间' : 'Enter ' + room} <ArrowUpRight size={16} />
          </button>
        </Sheet>
      )}
      {sheet === 'stats' && (
        <Sheet title={zh ? '近七天专注' : 'Last seven days'} close={() => setSheet(null)}>
          <strong>
            {last7Days.reduce((sum, d) => sum + d.minutes, 0)} {zh ? '分钟' : 'minutes'} ·{' '}
            {last7Days.reduce((sum, d) => sum + d.sessions, 0)} {zh ? '次专注' : 'sessions'}
          </strong>
          <div className="rhythm">
            {last7Days.map((d) => (
              <div key={d.day}>
                {d.minutes}
                <i style={{ height: Math.max(2, (100 * d.minutes) / max) }} />
                {d.label}
              </div>
            ))}
          </div>
          <button className="primary" onClick={() => setSurface('pomodoro')}>
            {zh ? '查看记录' : 'Session history'}
            <ArrowUpRight size={16} />
          </button>
        </Sheet>
      )}
    </section>
  );
}
