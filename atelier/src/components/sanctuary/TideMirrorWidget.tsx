import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MonthGrid } from '../MonthGrid';
import { byTime, clock24, displayDate, eventColors } from '@/lib/calendar';
import { t } from '@/lib/i18n';
import {
  Check,
  CalendarDays,
  ChevronRight,
  FlipHorizontal2,
  Pause,
  Play,
  Power,
  RotateCcw,
} from 'lucide-react';
import type { CalEvent, Lang, PomodoroState, Task } from '@/types';

export interface TideMirrorWidgetProps {
  lang: Lang;
  todayKey: string; // YYYY-MM-DD
  clockNow: Date;
  pomo: PomodoroState;
  remainingMs: number;

  phaseShort: string;
  totalRounds: number;
  openTasks: Task[];
  events: CalEvent[];
  whaleStanding: boolean;
  onStartOrResumePomo: () => void;
  onPausePomo: () => void;
  onResetPomo: () => void;
  onOpenZen: () => void;
  onToggleTaskDone: (id: string) => void;
  onAddTask: (title: string) => void;
  onOpenTasks: () => void;
  onOpenCalendar: () => void;
  onReact?: (text: string, spawnHeart?: boolean) => void;
}

type MirrorFace = 'calendar' | 'focus';

export function TideMirrorWidget({
  lang,
  todayKey,
  clockNow,
  pomo,
  remainingMs,

  phaseShort,
  totalRounds,
  openTasks,
  events,
  whaleStanding,
  onStartOrResumePomo,
  onPausePomo,
  onResetPomo,
  onOpenZen,
  onToggleTaskDone,
  onAddTask,
  onOpenTasks,
  onOpenCalendar,
  onReact,
}: TideMirrorWidgetProps) {
  const [awake, setAwake] = useState(true);
  const [face, setFace] = useState<MirrorFace>('calendar');
  const [wakePulse, setWakePulse] = useState(false);
  const [quickTask, setQuickTask] = useState('');

  useEffect(() => {
    if (!wakePulse) return;
    const id = window.setTimeout(() => setWakePulse(false), 700);
    return () => window.clearTimeout(id);
  }, [wakePulse]);

  const [chosen, setChosen] = useState('');
  const selectedDay = chosen || todayKey;
  const [monthOpen, setMonthOpen] = useState(false);
  const dateButton = useRef<HTMLButtonElement>(null);
  const flipCalendar = useRef<HTMLButtonElement>(null);
  const flipFocus = useRef<HTMLButtonElement>(null);
  const wakeButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!restoreFocus.current) return;
    restoreFocus.current = false;
    const target = !awake ? wakeButton : face === 'calendar' ? flipCalendar : flipFocus;
    target.current?.focus({ preventScroll: true });
  }, [face, awake]);
  const marked = useMemo(() => new Set(events.map((ev) => ev.date)), [events]);
  const selectedEvents = useMemo(
    () => events.filter((e) => e.date === selectedDay).sort(byTime),
    [events, selectedDay],
  );
  const handleWake = () => {
    restoreFocus.current = true;
    setAwake(true);
    setWakePulse(true);
  };

  const handleSleep = () => {
    restoreFocus.current = true;
    setAwake(false);
  };

  const handleFlip = () => {
    restoreFocus.current = true;
    setFace((f) => (f === 'calendar' ? 'focus' : 'calendar'));
  };

  // Pomodoro circular ring progress (0..1)
  const plannedMs = Math.max(1000, pomo.plannedSec * 1000);
  const pomoProgress = Math.max(0, Math.min(1, 1 - remainingMs / plannedMs));
  const ringR = 23;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - (pomo.status === 'idle' ? 0 : pomoProgress));
  const isRunning = pomo.status === 'running';
  const isBreak = pomo.phase !== 'focus';

  const clockHM = clock24(clockNow);
  const shortDateLabel = displayDate(clockNow, lang, 'agenda');
  const priorityDot = (p: number) =>
    p >= 3 ? '#f27c68' : p === 2 ? '#f0a84c' : p === 1 ? '#54c8ec' : '#52ccb8';

  // Recessed-in-wall smart mirror shell styling (sunk cleanly into the right concrete panel)
  const faceShellStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: 12,
    backfaceVisibility: 'hidden',
    WebkitBackfaceVisibility: 'hidden',
    background:
      'linear-gradient(155deg, rgba(10, 24, 40, 0.84) 0%, rgba(5, 14, 26, 0.89) 58%, rgba(7, 18, 31, 0.86) 100%)',
    border: '1px solid rgba(114, 200, 232, 0.26)',
    boxShadow:
      'inset 0 2px 7px rgba(1, 5, 11, 0.72), inset 2px 0 6px rgba(2, 8, 16, 0.55), inset 0 -1px 0 rgba(180, 232, 255, 0.14), 0 0 0 1px rgba(4, 10, 18, 0.55)',
    backdropFilter: 'blur(14px) saturate(130%)',
    WebkitBackdropFilter: 'blur(14px) saturate(130%)',
    overflow: 'hidden',
  };

  return (
    <div
      className="tide-mirror absolute z-[23] select-none"
      style={{
        left: 842,
        top: 56,
        width: 172,
        height: 332,
        perspective: '920px',
      }}
    >
      {/* Subtle architectural concrete recess bevel around the mirror opening */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[2px] rounded-[14px]"
        style={{
          boxShadow: 'inset 1px 1px 3px rgba(0, 0, 0, 0.65), 1px 1px 0 rgba(165, 224, 248, 0.10)',
        }}
      />

      {!awake ? (
        /* ================= DORMANT SMOKED WALL MIRROR (TAP TO WAKE) ================= */
        <button
          ref={wakeButton}
          type="button"
          onClick={handleWake}
          aria-label={lang === 'zh' ? '启动潮汐魔镜' : 'Wake Tide Mirror'}
          className="group relative flex h-full w-full cursor-pointer flex-col items-center justify-between overflow-hidden rounded-[12px] p-3 text-center transition-all duration-500 hover:border-[#7ed8f6]/50"
          style={{
            background:
              'linear-gradient(148deg, rgba(14, 32, 50, 0.58) 0%, rgba(6, 15, 26, 0.68) 48%, rgba(12, 26, 42, 0.56) 100%)',
            border: '1px solid rgba(126, 198, 228, 0.22)',
            boxShadow:
              'inset 0 2px 8px rgba(1, 5, 11, 0.72), inset 2px 0 6px rgba(2, 8, 16, 0.55), inset 0 -1px 0 rgba(180, 232, 255, 0.14)',
            backdropFilter: 'blur(7px) saturate(118%)',
            WebkitBackdropFilter: 'blur(7px) saturate(118%)',
            opacity: 0.96,
          }}
        >
          {/* Ambient diagonal mirror reflection glass sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(126deg, transparent 16%, rgba(190, 236, 255, 0.09) 28%, rgba(220, 246, 255, 0.03) 34%, transparent 46%, rgba(125, 212, 245, 0.06) 70%, transparent 82%)',
              animation: 'mirrorSheen 10s ease-in-out infinite',
            }}
          />

          {/* Top tiny mirror bezel status indicator */}
          <div className="relative z-10 flex w-full items-center justify-between">
            <span className="h-1.5 w-1.5 rounded-full bg-[#54c8ec]/60 shadow-[0_0_6px_rgba(84,200,236,0.75)]" />
            <span className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-[#98c8e2]/65">
              TIDE MIRROR
            </span>
          </div>

          {/* Center minimal reflection clock & active pomodoro beacon */}
          <div className="relative z-10 flex flex-col items-center gap-1.5">
            <div
              className="font-mono text-[26px] font-light tracking-wider text-[#dff3ff]/80 transition-colors group-hover:text-[#f0f9ff]"
              style={{ textShadow: '0 0 14px rgba(84, 200, 236, 0.28)' }}
            >
              {clockHM}
            </div>
            <div className="text-[10px] tracking-wide text-[#9cc4dc]/75">{shortDateLabel}</div>
          </div>

          {/* Bottom tap-to-wake prompt */}
          <div className="relative z-10 flex flex-col items-center gap-1.5 pb-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#72ccf0]/35 bg-[#0a1d30]/65 text-[#88dcf8] transition-all duration-300 group-hover:scale-110 group-hover:border-[#88dcf8]/75 group-hover:shadow-[0_0_14px_rgba(84,200,236,0.45)]">
              <Power className="h-3.5 w-3.5" />
            </span>
            <span className="text-[9.5px] tracking-wider text-[#a8d4ea]/75 transition-colors group-hover:text-[#e2f5ff]">
              {lang === 'zh' ? '轻触启动镜面' : 'Tap to wake mirror'}
            </span>
          </div>
        </button>
      ) : (
        /* ================= AWAKE 3D FLIPPABLE TWO-SIDED TIDE MIRROR ================= */
        <div
          className="relative h-full w-full"
          style={{
            transformStyle: 'preserve-3d',
            transform: face === 'focus' ? 'rotateY(180deg)' : 'rotateY(0deg)',
            transition: matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'none'
              : 'transform 420ms cubic-bezier(.22,1,.36,1)',
          }}
        >
          {/* Wake-up scanline shimmer overlay */}
          {wakePulse && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[14px]"
            >
              <div
                className="h-14 w-full"
                style={{
                  background: 'linear-gradient(180deg, transparent, rgba(126, 224, 255, 0.34), transparent)',
                  animation: 'mirrorWake 650ms ease-out forwards',
                }}
              />
            </div>
          )}

          {/* -------------------- SIDE A (0deg): CALENDAR + AGENDA -------------------- */}
          <section
            data-face="calendar"
            inert={face !== 'calendar'}
            className={`flex flex-col p-2.5 text-[#e6f4ff] ${
              face === 'calendar' ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
            style={{
              ...faceShellStyle,
              transform: 'rotateY(0deg)',
            }}
          >
            {/* Subtle top glass sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-16"
              style={{
                background: 'linear-gradient(160deg, rgba(165, 232, 255, 0.08) 0%, transparent 65%)',
              }}
            />

            {/* Header: Mirror controls */}
            <div className="relative z-10 flex items-center justify-between gap-1 pb-1.5 border-b border-[#7ecce8]/20">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#54c8ec] shadow-[0_0_6px_rgba(84,200,236,0.9)]" />
                <span className="truncate text-[10px] font-semibold tracking-wider text-[#b6e6fa]">
                  {lang === 'zh' ? '潮汐日历' : 'TIDE CAL'}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  ref={flipCalendar}
                  type="button"
                  onClick={handleFlip}
                  title={lang === 'zh' ? '翻转镜面：番茄钟与待办' : 'Flip mirror: Focus & Todo'}
                  className="flex cursor-pointer items-center gap-1 rounded-md border border-[#54c8ec]/35 bg-[#54c8ec]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#c8f2ff] transition-all hover:border-[#7cdcf8]/75 hover:bg-[#54c8ec]/25"
                >
                  <FlipHorizontal2 className="h-2.5 w-2.5" />
                  <span>{lang === 'zh' ? '专注' : 'Focus'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSleep}
                  title={lang === 'zh' ? '休眠镜面' : 'Sleep mirror'}
                  className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/5 text-[#9bc2d9] transition-colors hover:border-[#7cdcf8]/50 hover:text-white"
                >
                  <Power className="h-2.5 w-2.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              ref={dateButton}
              aria-expanded={monthOpen}
              className="mirror-date"
              onClick={() => setMonthOpen(!monthOpen)}
            >
              <CalendarDays size={14} />
              {monthOpen
                ? lang === 'zh'
                  ? '日程'
                  : 'Agenda'
                : displayDate(selectedDay, lang, 'agenda')}{' '}
              <ChevronRight size={12} />
            </button>
            {monthOpen ? (
              <MonthGrid
                lang={lang}
                value={selectedDay}
                marked={marked}
                onPick={(value) => {
                  setChosen(value);
                  setMonthOpen(false);
                  dateButton.current?.focus();
                }}
              />
            ) : (
              <div
                className="mirror-agenda tide-mirror-scroll"
                style={{ maxHeight: whaleStanding ? 198 : undefined }}
              >
                {selectedEvents.length === 0 ? (
                  <p>{t(lang, 'noEventsDay')}</p>
                ) : (
                  selectedEvents.map((ev) => (
                    <div key={ev.id} style={{ borderColor: eventColors[ev.color] }}>
                      <time>{ev.allDay ? t(lang, 'allDay') : ev.time}</time>
                      <span>{ev.title}</span>
                    </div>
                  ))
                )}
              </div>
            )}
            <div className="mt-auto">
              <button
                type="button"
                onClick={onOpenCalendar}
                className="mt-1 flex w-full cursor-pointer items-center justify-end gap-0.5 text-[11px] font-medium text-[#82d2f0] hover:text-[#ccf2ff]"
              >
                <span>{lang === 'zh' ? '打开完整日历' : 'Open Calendar'}</span>
                <ChevronRight className="h-2.5 w-2.5" />
              </button>
            </div>
          </section>

          {/* -------------------- SIDE B (180deg): POMODORO + TODO -------------------- */}
          <section
            data-face="focus"
            inert={face !== 'focus'}
            className={`flex flex-col p-2.5 text-[#eef6ff] ${
              face === 'focus' ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
            style={{
              ...faceShellStyle,
              border: '1px solid rgba(240, 184, 102, 0.28)',
              boxShadow:
                'inset 0 2px 7px rgba(1, 5, 11, 0.72), inset 2px 0 6px rgba(2, 8, 16, 0.55), inset 0 -1px 0 rgba(255, 224, 170, 0.14), 0 0 0 1px rgba(4, 10, 18, 0.55)',
              transform: 'rotateY(180deg)',
            }}
          >
            {/* Subtle warm lantern glass sheen on Focus/Todo face */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-16"
              style={{
                background: 'linear-gradient(160deg, rgba(245, 188, 102, 0.09) 0%, transparent 65%)',
              }}
            />

            {/* Header: Mirror flip back to Calendar + Sleep */}
            <div className="relative z-10 flex items-center justify-between gap-1 pb-1.5 border-b border-[#f0b868]/22">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#f0a84c] shadow-[0_0_6px_rgba(240,168,76,0.9)]" />
                <span className="truncate text-[10px] font-semibold tracking-wider text-[#f8d79e]">
                  {lang === 'zh' ? '番茄 · 待办' : 'FOCUS & TODO'}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  ref={flipFocus}
                  type="button"
                  onClick={handleFlip}
                  title={lang === 'zh' ? '翻转镜面：潮汐日历' : 'Flip mirror: Tide Calendar'}
                  className="flex cursor-pointer items-center gap-1 rounded-md border border-[#f0b868]/35 bg-[#f0b868]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#ffe4b8] transition-all hover:border-[#f8cb82]/75 hover:bg-[#f0b868]/25"
                >
                  <FlipHorizontal2 className="h-2.5 w-2.5" />
                  <span>{lang === 'zh' ? '日历' : 'Cal'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSleep}
                  title={lang === 'zh' ? '休眠镜面' : 'Sleep mirror'}
                  className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/5 text-[#cbbca6] transition-colors hover:border-[#f0b868]/50 hover:text-white"
                >
                  <Power className="h-2.5 w-2.5" />
                </button>
              </div>
            </div>

            {/* Upper half: Compact Circular Tide Pomodoro */}
            <div className="relative z-10 mt-2 flex items-center gap-2.5 pb-2 border-b border-[#f0b868]/20">
              <button
                type="button"
                onClick={onOpenZen}
                title={lang === 'zh' ? '点击进入全屏专注' : 'Open Zen Focus'}
                className="relative flex h-[54px] w-[54px] shrink-0 cursor-pointer items-center justify-center transition-transform hover:scale-105"
              >
                <svg viewBox="0 0 56 56" className="h-full w-full -rotate-90">
                  <circle
                    cx="28"
                    cy="28"
                    r={ringR}
                    fill="none"
                    stroke="rgba(160, 210, 235, 0.14)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={ringR}
                    fill="none"
                    stroke={isBreak ? '#52ccb8' : isRunning ? '#54c8ec' : '#f0a84c'}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={ringOffset}
                    style={{
                      transition: 'stroke-dashoffset 400ms linear, stroke 300ms ease',
                      filter: isRunning
                        ? 'drop-shadow(0 0 4px rgba(84, 200, 236, 0.75))'
                        : 'drop-shadow(0 0 3px rgba(240, 168, 76, 0.55))',
                    }}
                  />
                </svg>
                <span className="absolute text-[9px]">{lang === 'zh' ? '放大' : 'Zen'}</span>
              </button>

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[9px]">
                  <span className="truncate font-semibold uppercase tracking-wider text-[#9ee2fa]">
                    {phaseShort}
                  </span>
                  <span className="font-mono text-[8.5px] text-[#c4b7a3]">
                    {pomo.round}/{totalRounds}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (isRunning) {
                        onPausePomo();
                        onReact?.(
                          lang === 'zh'
                            ? '先停下来喘口气吧，窗外的水母也在慢慢飘呢。'
                            : 'Take a little breather — the jellyfish are drifting slowly too.',
                        );
                      } else {
                        onStartOrResumePomo();
                        onReact?.(
                          lang === 'zh'
                            ? '潮汐计时开始啦，我就在旁边安静陪着你～'
                            : 'Tide timer started! I will keep watch quietly right here~',
                          true,
                        );
                      }
                    }}
                    className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-full py-1 text-[9px] font-bold transition-all"
                    style={{
                      background: isRunning
                        ? 'rgba(240, 168, 76, 0.24)'
                        : 'linear-gradient(180deg, #74daf8 0%, #42bce4 100%)',
                      color: isRunning ? '#ffe2b3' : '#04121c',
                      border: isRunning ? '1px solid rgba(240, 168, 76, 0.45)' : 'none',
                    }}
                  >
                    {isRunning ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                    <span>
                      {isRunning ? (lang === 'zh' ? '暂停' : 'Pause') : lang === 'zh' ? '开始' : 'Start'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetPomo}
                    title={lang === 'zh' ? '重置番茄钟' : 'Reset timer'}
                    className="flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#b5cde0] transition-colors hover:border-[#7cdcf8]/50 hover:text-white"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Lower half: Todo List + Quick Add */}
            <div className="relative z-10 mt-1.5 flex min-h-0 flex-1 flex-col">
              <div className="mb-1 flex items-center justify-between text-[9px]">
                <button
                  type="button"
                  onClick={onOpenTasks}
                  className="cursor-pointer font-semibold text-[#f6d296] hover:underline"
                >
                  {lang === 'zh' ? '待办清单' : 'Todo List'}
                </button>
                <span className="font-mono text-[8.5px] text-[#9eb8cc]">
                  {openTasks.length} {lang === 'zh' ? '项' : 'open'}
                </span>
              </div>

              <div className="tide-mirror-scroll flex-1 space-y-1 overflow-y-auto pr-0.5">
                {openTasks.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-[9.5px] italic text-[#8da9bf]/80">
                    {lang === 'zh' ? '待办已清空，好好休息吧～' : 'All clear — time to rest~'}
                  </div>
                ) : (
                  openTasks.slice(0, 8).map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        onToggleTaskDone(task.id);
                        onReact?.(
                          lang === 'zh'
                            ? `太棒啦，「${task.title}」完成！`
                            : `Nice work finishing "${task.title}"!`,
                          true,
                        );
                      }}
                      className="group flex w-full cursor-pointer items-start gap-1.5 rounded-md border border-transparent px-1 py-1 text-left text-[9.5px] transition-colors hover:border-[#f0b868]/25 hover:bg-white/[0.06]"
                    >
                      <span className="mt-[2px] flex h-3 w-3 shrink-0 items-center justify-center rounded-[3px] border border-[#9ec5dc]/55 bg-black/25 transition-colors group-hover:border-[#54c8ec]">
                        {task.status === 'done' && <Check className="h-2 w-2 text-[#54c8ec]" />}
                      </span>
                      <span className="line-clamp-2 flex-1 leading-tight text-[#e8f2fb]">{task.title}</span>
                      <span
                        className="mt-[4px] h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ background: priorityDot(task.priority) }}
                      />
                    </button>
                  ))
                )}
              </div>

              {/* Inline quick-add input */}
              <div className="mt-1.5 flex items-center gap-1 rounded-lg border border-[#f0b868]/28 bg-[#050d17]/65 px-2 py-1 focus-within:border-[#f0b868]/65">
                <span className="text-[10px] font-bold text-[#f0a84c]">+</span>
                <input
                  value={quickTask}
                  onChange={(e) => setQuickTask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && quickTask.trim()) {
                      onAddTask(quickTask.trim());
                      setQuickTask('');
                      onReact?.(lang === 'zh' ? '记在潮汐镜里啦～' : 'Noted on the Tide Mirror~');
                    }
                  }}
                  placeholder={lang === 'zh' ? '写一件事，回车…' : 'Add a task, Enter…'}
                  className="w-full bg-transparent text-[9.5px] text-[#eef6ff] outline-none placeholder:text-[#86a3b8]"
                />
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
