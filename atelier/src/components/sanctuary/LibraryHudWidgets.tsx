import { dayIndex, displayDate, eventColors, weekdays } from '@/lib/calendar';
import { t } from '@/lib/i18n';
import { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, CheckSquare, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { CalEvent, Lang, Task } from '@/types';

export interface LibraryHudWidgetsProps {
  lang: Lang;
  todayKey: string;
  openTasks: Task[];
  events: CalEvent[];
  hideRightFolio?: boolean;
  onToggleTaskDone: (id: string) => void;
  onAddTask: (title: string) => void;
  onOpenTasks: () => void;
  onOpenCalendar: () => void;
  onRingBell: () => void;
  onReact?: (text: string, heart?: boolean) => void;
}

type ActiveFolio = 'none' | 'todo' | 'calendar';

const EVENT_DOT = eventColors;

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function formatKey(y: number, m0: number, d: number) {
  return `${y}-${pad2(m0 + 1)}-${pad2(d)}`;
}

function parseKey(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) {
    const now = new Date();
    return [now.getFullYear(), now.getMonth(), now.getDate()];
  }
  return [y, m - 1, d];
}

export function LibraryHudWidgets({
  lang,
  todayKey,
  openTasks,
  events,
  hideRightFolio = false,
  onToggleTaskDone,
  onAddTask,
  onOpenTasks,
  onOpenCalendar,
  onRingBell,
  onReact,
}: LibraryHudWidgetsProps) {
  const [activeFolio, setActiveFolio] = useState<ActiveFolio>('none');
  const [quickTask, setQuickTask] = useState('');

  useEffect(() => {
    if (hideRightFolio && activeFolio !== 'none') {
      setActiveFolio('none');
    }
  }, [hideRightFolio, activeFolio]);

  const [initY, initM] = parseKey(todayKey);
  const [viewYear, setViewYear] = useState(initY);
  const [viewMonth, setViewMonth] = useState(initM);
  const [selectedDay, setSelectedDay] = useState(todayKey);

  const calendarCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = dayIndex(first);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number; key: string } | null> = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, key: formatKey(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date);
      if (list) list.push(ev);
      else map.set(ev.date, [ev]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    }
    return map;
  }, [events]);

  const selectedEvents = eventsByDate.get(selectedDay) ?? [];
  const todayEventsCount = eventsByDate.get(todayKey)?.length ?? 0;

  const stepMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const jumpToday = () => {
    const [y, m] = parseKey(todayKey);
    setViewYear(y);
    setViewMonth(m);
    setSelectedDay(todayKey);
  };

  const shortDateTag = displayDate(todayKey, lang);

  const priorityColor = (p: number) =>
    p >= 3 ? '#c24a34' : p === 2 ? '#b97a1c' : p === 1 ? '#7c5c32' : '#4a8564';

  return (
    <>
      {/* 2. DESK BRASS BELL HOTSPOT (aligned over the brass desk bell at x=454, y=355) */}
      <button
        type="button"
        onClick={onRingBell}
        title={lang === 'zh' ? '摇铃叫 Claude' : 'Ring brass bell for Claude'}
        className="absolute z-[22] cursor-pointer rounded-full transition-shadow hover:shadow-[0_0_12px_rgba(242,196,98,0.85)]"
        style={{ left: 452, top: 352, width: 26, height: 28 }}
      />

      {/* 3. BOTTOM-RIGHT IVORY PARCHMENT SCHOLAR'S FOLIO BAR + EXPANDABLE LEDGER CARDS */}
      <div className="pointer-events-none absolute bottom-3.5 right-4 z-[26] flex flex-col items-end gap-2 select-none">
        {/* Expandable Parchment Folio Panel */}
        {activeFolio !== 'none' && (
          <section
            className="pointer-events-auto flex w-[238px] flex-col rounded-xl p-3 text-[#2c1b0e] animate-fade-up"
            style={{
              height: activeFolio === 'calendar' ? 276 : 246,
              background:
                'linear-gradient(162deg, rgba(252, 247, 236, 0.96) 0%, rgba(242, 232, 210, 0.96) 100%)',
              border: '1.5px solid rgba(176, 134, 62, 0.65)',
              boxShadow: 'inset 0 1px 0 rgba(255, 254, 249, 0.95), 0 16px 36px -10px rgba(38, 24, 10, 0.42)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {activeFolio === 'todo' ? (
              <>
                <div className="flex items-center justify-between border-b border-[#b99558]/40 pb-1.5">
                  <button
                    type="button"
                    onClick={onOpenTasks}
                    className="cursor-pointer font-display text-[13px] font-semibold tracking-wide text-[#3b220e] hover:underline"
                  >
                    {lang === 'zh' ? '待办手记' : 'Scholar Todo'}
                  </button>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[9.5px] text-[#7a582b]">
                      {openTasks.length} {lang === 'zh' ? '项' : 'open'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveFolio('none')}
                      className="cursor-pointer rounded p-0.5 text-[#7a582b] hover:bg-[#d8bc86]/30"
                      aria-label="Close"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="mt-2 flex-1 space-y-1 overflow-y-auto pr-0.5 text-[10.5px]">
                  {openTasks.length === 0 ? (
                    <div className="flex h-full items-center justify-center italic text-[#8a6a40]">
                      {lang === 'zh' ? '今日手记已尽数完成' : 'Every entry completed today'}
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
                              ? `漂亮，「${task.title}」已经划掉了。`
                              : `Splendid, "${task.title}" is neatly checked off.`,
                            true,
                          );
                        }}
                        className="group flex w-full cursor-pointer items-start gap-1.5 rounded-md border-b border-[#c5a46b]/30 px-1 py-1 text-left transition-colors hover:bg-[#e5cf9f]/35"
                      >
                        <span className="mt-[2px] flex h-3 w-3 shrink-0 items-center justify-center rounded-[3px] border border-[#7d5a2b]/65 bg-[#fffcf5] group-hover:border-[#b57818]">
                          {task.status === 'done' && <Check className="h-2.5 w-2.5 text-[#8a5508]" />}
                        </span>
                        <span className="line-clamp-2 flex-1 leading-snug text-[#2d1c0e]">{task.title}</span>
                        <span
                          className="mt-[4px] h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: priorityColor(task.priority) }}
                        />
                      </button>
                    ))
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-[#b89252]/45 bg-[#fffdf8]/80 px-2 py-1 focus-within:border-[#b57818]">
                  <span className="text-[11px] font-bold text-[#9a671c]">+</span>
                  <input
                    value={quickTask}
                    onChange={(e) => setQuickTask(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && quickTask.trim()) {
                        onAddTask(quickTask.trim());
                        setQuickTask('');
                        onReact?.(
                          lang === 'zh' ? '已经工整记进待办手记了。' : 'Recorded neatly in the ledger.',
                        );
                      }
                    }}
                    placeholder={lang === 'zh' ? '写一件事，回车记录…' : 'Write an entry, Enter…'}
                    className="w-full bg-transparent text-[10px] text-[#2c1b0e] outline-none placeholder:text-[#9c815c]"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-[#b99558]/40 pb-1.5">
                  <button
                    type="button"
                    onClick={jumpToday}
                    className="cursor-pointer font-display text-[13px] font-semibold text-[#3b220e] hover:text-[#9c6414]"
                  >
                    {displayDate(new Date(viewYear, viewMonth, 1), lang, 'month')}
                  </button>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={t(lang, 'prevMonth')}
                      onClick={() => stepMonth(-1)}
                      className="cursor-pointer rounded p-0.5 text-[#7a582b] hover:bg-[#d8bc86]/35"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={t(lang, 'nextMonth')}
                      onClick={() => stepMonth(1)}
                      className="cursor-pointer rounded p-0.5 text-[#7a582b] hover:bg-[#d8bc86]/35"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveFolio('none')}
                      className="ml-1 cursor-pointer rounded p-0.5 text-[#7a582b] hover:bg-[#d8bc86]/35"
                      aria-label="Close"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="mt-1.5 grid grid-cols-7 text-center text-[8.5px] font-semibold text-[#8c6b3f]">
                  {weekdays(lang)
                    .map((w) => w[0])
                    .map((w, i) => (
                      <span key={i}>{w}</span>
                    ))}
                </div>

                <div className="mt-0.5 grid grid-cols-7 gap-y-[1px] text-center">
                  {calendarCells.map((cell, idx) => {
                    if (!cell) return <span key={`e-${idx}`} className="h-[19px]" />;
                    const isToday = cell.key === todayKey;
                    const isSelected = cell.key === selectedDay;
                    const hasEv = (eventsByDate.get(cell.key)?.length ?? 0) > 0;
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        onClick={() => setSelectedDay(cell.key)}
                        className="relative flex h-[19px] cursor-pointer flex-col items-center justify-center rounded-full font-mono text-[9px] transition-colors"
                        style={{
                          background: isToday
                            ? '#a96d14'
                            : isSelected
                              ? 'rgba(181, 124, 34, 0.22)'
                              : 'transparent',
                          color: isToday ? '#fffaf0' : '#3a2410',
                          fontWeight: isToday || isSelected ? 700 : 500,
                        }}
                      >
                        <span className="leading-none">{cell.day}</span>
                        {hasEv && (
                          <span
                            className="absolute bottom-[1px] h-[2.5px] w-[2.5px] rounded-full"
                            style={{ background: isToday ? '#ffe8b6' : '#c24a34' }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-1.5 flex min-h-0 flex-1 flex-col border-t border-[#b99558]/35 pt-1.5">
                  <div className="flex-1 space-y-1 overflow-y-auto pr-0.5 text-[9.5px]">
                    {selectedEvents.length === 0 ? (
                      <div className="flex h-full items-center justify-center italic text-[#8a6a40]">
                        {lang === 'zh' ? '当日日程清朗' : 'Clear horizon'}
                      </div>
                    ) : (
                      selectedEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center gap-1.5 rounded bg-[#eadbb8]/45 px-1.5 py-0.5"
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ background: EVENT_DOT[ev.color] ?? '#b97a1c' }}
                          />
                          {ev.time && (
                            <span className="shrink-0 font-mono text-[8.5px] text-[#7a5220]">{ev.time}</span>
                          )}
                          <span className="truncate text-[#2d1c0e]">{ev.title}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCalendar}
                    className="mt-1 flex w-full cursor-pointer items-center justify-end gap-0.5 text-[9px] font-semibold text-[#8c5812] hover:underline"
                  >
                    <span>{lang === 'zh' ? '打开完整日历' : 'Open Calendar'}</span>
                    <ChevronRight className="h-2.5 w-2.5" />
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        <div className="pointer-events-auto flex items-center gap-1 rounded-full p-1 folio-glass">
          <button
            type="button"
            onClick={() => setActiveFolio((v) => (v === 'todo' ? 'none' : 'todo'))}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition-all"
            style={{
              background: activeFolio === 'todo' ? '#ffffff28' : 'transparent',
              color: activeFolio === 'todo' ? '#ffda91' : '#fff7ec',
            }}
          >
            <CheckSquare className="h-3 w-3" />
            <span>{lang === 'zh' ? '待办' : 'Todo'}</span>
            <span
              className="rounded-full px-1.5 py-[1px] font-mono text-[9px]"
              style={{
                background: activeFolio === 'todo' ? 'rgba(255,250,240,0.22)' : 'rgba(169,109,20,0.14)',
                color: activeFolio === 'todo' ? '#fffaf0' : '#ffda91',
              }}
            >
              {openTasks.length}
            </span>
          </button>

          <span className="h-3.5 w-[1px] bg-[#b99558]/40" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setActiveFolio((v) => (v === 'calendar' ? 'none' : 'calendar'))}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition-all"
            style={{
              background: activeFolio === 'calendar' ? '#ffffff28' : 'transparent',
              color: activeFolio === 'calendar' ? '#ffda91' : '#fff7ec',
            }}
          >
            <Calendar className="h-3 w-3" />
            <span>{shortDateTag}</span>
            {todayEventsCount > 0 && (
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: activeFolio === 'calendar' ? '#ffe4a8' : '#c24a34' }}
              />
            )}
          </button>
        </div>
      </div>
    </>
  );
}

export default LibraryHudWidgets;
