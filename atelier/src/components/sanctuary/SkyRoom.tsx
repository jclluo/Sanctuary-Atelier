import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CircleCheck,
  Flower2,
  MountainSnow,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Telescope,
  Waves,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { displayDate } from '@/lib/calendar';
import { t } from '@/lib/i18n';
import { loadCachedImage } from '@/lib/sceneAssets';
import { skyFrames, type SkyScene } from '@/lib/rooms';
import type { WorkbenchSettings } from '@/types';
import { SkyArt } from './SkyArt';
import { SceneLayer } from './SceneLayer';

const anchors = {
  'cloud-atlas': [
    {
      en: 'Rest',
      zh: '小憩',
      Icon: Moon,
      spot: [284, 305, 90, 68],
      box: [350, 277, 228, 110],
      line: ['Just five more minutes…', '让我再睡五分钟……'],
    },
    {
      en: 'Atlas',
      zh: '星图',
      Icon: BookOpen,
      // The desk chart stays visible even when Gemini stands in front of the bench.
      spot: [66, 341, 126, 42],
      box: [548, 185, 141, 209],
      line: ['That little cluster is the Pleiades.', '那一小簇星星是昴星团。'],
    },
    {
      en: 'Observe',
      zh: '观星',
      Icon: Telescope,
      spot: [865, 104, 119, 81],
      box: [734, 166, 123, 284],
      line: ['Quick, make a wish!', '快，许个愿！'],
    },
  ],
  'first-snow': [
    {
      en: 'Lotus',
      zh: '捧莲',
      Icon: Flower2,
      spot: [205, 438, 78, 54],
      box: [577, 142, 153, 189],
      line: ['Hold the light for a moment.', '捧一会儿这盏灯吧。'],
    },
    {
      en: 'Peaks',
      zh: '望山',
      Icon: MountainSnow,
      spot: [274, 232, 112, 86],
      box: [648, 119, 128, 222],
      line: ['It’s snowing on the far ridge.', '远山又落雪了。'],
    },
    {
      en: 'Pool',
      zh: '放灯',
      Icon: Waves,
      spot: [195, 371, 82, 52],
      box: [484, 163, 163, 210],
      line: ['Let the water carry it.', '让它随水漂远吧。'],
    },
  ],
};

export function useSkyPose(scene: SkyScene | undefined, settings: WorkbenchSettings) {
  const { pushToast } = useWorkbench();
  const [poses, setPoses] = useState({ 'cloud-atlas': 0, 'first-snow': 0 });
  const request = useRef(0);
  const choosePose = useCallback(
    async (index: number) => {
      if (!scene) return;
      const sequence = ++request.current;
      const image = await loadCachedImage('/assets/scenes/' + skyFrames[scene][index]);
      if (sequence !== request.current) return;
      if (!image) {
        pushToast(
          settings.lang === 'zh' ? '姿势载入失败，请重试。' : 'Couldn’t load this pose. Try again.',
          'warn',
        );
        return;
      }
      setPoses((current) => ({ ...current, [scene]: index }));
    },
    [scene, settings.lang, pushToast],
  );

  const { autoRoamEnabled, autoRoamMinMinutes, autoRoamMaxMinutes } = settings;
  useEffect(() => {
    if (!scene) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let timer = 0;
    const schedule = () => {
      clearTimeout(timer);
      if (!autoRoamEnabled || motion.matches || document.hidden) return;
      const min = Math.max(1, autoRoamMinMinutes || 5);
      const max = Math.max(min, autoRoamMaxMinutes || 10);
      timer = window.setTimeout(
        () => {
          const alternatives = anchors[scene].map((_, i) => i).filter((i) => i !== poses[scene]);
          void choosePose(alternatives[Math.floor(Math.random() * alternatives.length)]);
        },
        (min + Math.random() * (max - min)) * 60000,
      );
    };
    schedule();
    motion.addEventListener('change', schedule);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      request.current++;
      clearTimeout(timer);
      motion.removeEventListener('change', schedule);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [scene, poses, choosePose, autoRoamEnabled, autoRoamMinMinutes, autoRoamMaxMinutes]);
  return { poses, choosePose };
}

interface View {
  scene: SkyScene;
  pose: number;
}

export function SkyBar({
  scene,
  pose,
  select,
  count,
  top,
}: View & {
  select: (i: number) => void;
  count: number;
  top?: number;
}) {
  const { data, setSurface, setMode } = useWorkbench();
  const { lang } = data.settings;
  const open = (surface: 'tasks' | 'calendar') => {
    setMode('atelier');
    setSurface(surface);
  };
  return (
    <div className="sky-tools" data-room-tools style={{ top, bottom: top == null ? undefined : 'auto' }}>
      <button
        onClick={() => open('tasks')}
        title={t(lang, 'navTasks')}
        aria-label={t(lang, 'openTasks') + ' ' + count}
      >
        <CircleCheck size={16} />
        {count}
      </button>
      <div role="group" aria-label={lang === 'zh' ? '角色姿势' : 'Character pose'}>
        {anchors[scene].map(({ en, zh, Icon }, i) => (
          <button key={en} aria-pressed={pose === i} onClick={() => select(i)}>
            <Icon size={15} />
            {lang === 'zh' ? zh : en}
          </button>
        ))}
      </div>
      <button onClick={() => open('calendar')} title={t(lang, 'navCalendar')} aria-label={t(lang, 'navCalendar')}>
        <CalendarDays size={16} />
        <span>{displayDate(new Date(), lang)}</span>
      </button>
    </div>
  );
}

export function SkyRoom({
  scene,
  pose,
  portrait,
  time,
  phase,
  remaining,
  select,
}: View & {
  select: (index: number) => void;
  portrait: boolean;
  time: string;
  phase: string;
  remaining: number;
}) {
  const { data, startOrResumePomo, pausePomo, resetPomo } = useWorkbench();
  const { lang } = data.settings;
  const [reaction, react] = useState(0);
  const current = data.settings.sanctuaryScene === scene;
  useEffect(() => {
    react(0);
  }, [pose, current]);
  useEffect(() => {
    if (!reaction) return;
    const handle = window.setTimeout(() => react(0), 3400);
    return () => clearTimeout(handle);
  }, [reaction]);

  const {
    box: [left, top, width, height],
    line,
  } = anchors[scene][pose];
  const atlas = scene === 'cloud-atlas';
  const running = data.pomo.status === 'running';
  const action = t(lang, running ? 'btnPause' : data.pomo.status === 'paused' ? 'btnResume' : 'btnStart');
  const resident = atlas ? (lang === 'zh' ? '极米喵' : 'Gemini') : lang === 'zh' ? '小白' : 'White Dragon';
  return (
    <div className={'sky-stage ' + (atlas ? 'starlight' : 'moonlight')}>
      {skyFrames[scene].map((src, i) => (
        <SceneLayer kind="frame" key={src} active={pose === i}>
          <SkyArt scene={scene} pose={i} reaction={i === pose ? reaction : 0} />
        </SceneLayer>
      ))}
      {anchors[scene].map(
        ({ en, zh, spot: [x, y, w, h] }, i) =>
          i !== pose && (
            <button
              key={en}
              className="sky-spot"
              aria-label={lang === 'zh' ? zh : en}
              title={lang === 'zh' ? zh : en}
              style={{ left: x, top: y, width: w, height: h }}
              onClick={() => select(i)}
            />
          ),
      )}
      <button
        className="sky-resident"
        style={{ left, top, width, height }}
        aria-label={(lang === 'zh' ? '问候' : 'Greet ') + resident}
        onClick={() => react(performance.now())}
      />
      <div role="status" className="sky-speech" style={{ left: left + width / 2, top: top + height + 4 }}>
        {reaction ? line[lang === 'zh' ? 1 : 0] : null}
      </div>
      {!portrait && (
        <div className="sky-dial">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="58" stroke="currentColor" fill="none" opacity=".35" />
            <circle
              cx="60"
              cy="60"
              r="58"
              pathLength="1"
              transform="rotate(-90 60 60)"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray={remaining + ' 1'}
              strokeLinecap="round"
              fill="none"
            />
          </svg>
          <button
            className="sky-time"
            title={action}
            aria-label={action + ' ' + time}
            onClick={running ? pausePomo : startOrResumePomo}
          >
            <small>{phase}</small>
            <strong>{time}</strong>
            {running ? <Pause size={10} fill="currentColor" /> : <Play size={10} fill="currentColor" />}
          </button>
          <button
            className="sky-reset"
            aria-label={t(lang, 'btnReset')}
            title={t(lang, 'btnReset')}
            onClick={resetPomo}
          >
            <RotateCcw size={12} />
          </button>
        </div>
      )}
    </div>
  );
}
