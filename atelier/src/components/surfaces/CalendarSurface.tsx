import { TimeField } from '../DeskFields';
import { displayDate, eventColors, weekdays as weekLabels, dayIndex, weekOptions } from '@/lib/calendar';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Download, MapPin, Plus, Trash2, Upload } from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import type { EventColor } from '@/types';
import { dayKey } from '@/lib/pomodoro';
import { exportEventsToICS } from '@/lib/ics';
import { t } from '@/lib/i18n';

type CalView = 'month' | 'week' | 'day';

const COLOR_OPTIONS: EventColor[] = ['brass', 'vermilion', 'sage', 'abyss'];

export function CalendarSurface({ initialDay }: { initialDay?: string }) {
  const { data, addEvent, deleteEvent, moveEventToDate, importICSString } = useWorkbench();
  const lang = data.settings.lang;
  const tk = dayKey();

  const [view, setView] = useState<CalView>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => (initialDay ? parseISO(initialDay) : new Date()));
  const [selectedDay, setSelectedDay] = useState<string>(initialDay ?? tk);
  const [dragHoverDay, setDragHoverDay] = useState<string | null>(null);
  const [icsDragActive, setIcsDragActive] = useState(false);

  // Composer state
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('10:00');
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState('');
  const [color, setColor] = useState<EventColor>('brass');

  const icsInputRef = useRef<HTMLInputElement>(null);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), weekOptions);
    const end = endOfWeek(endOfMonth(cursorDate), weekOptions);
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(parseISO(selectedDay), weekOptions);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [selectedDay]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, typeof data.events>();
    for (const ev of data.events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.time || '00:00').localeCompare(b.time || '00:00'));
    }
    return map;
  }, [data.events]);

  const deadlinesByDay = useMemo(() => {
    const map = new Map<string, typeof data.tasks>();
    for (const item of data.tasks) {
      if (!item.due || item.status === 'archived') continue;
      const list = map.get(item.due) ?? [];
      list.push(item);
      map.set(item.due, list);
    }
    return map;
  }, [data.tasks]);

  const [composing, setComposing] = useState(false);
  const composer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (composing) composer.current?.scrollIntoView({ block: 'nearest' });
  }, [composing, selectedDay]);
  const handleAddEvent = () => {
    if (!title.trim()) return;
    addEvent({
      title: title.trim(),
      date: selectedDay,
      time: allDay ? '' : time,
      allDay,
      location: location.trim(),
      color,
    });
    setTitle('');
    setLocation('');
    setComposing(false);
  };

  const handleIcsFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => importICSString(String(reader.result), file.name);
    reader.readAsText(file, 'utf-8');
  };

  const handleExportIcs = () => {
    const ics = exportEventsToICS(data.events);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `workbench-calendar-${tk}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stepPeriod = (dir: -1 | 1) => {
    if (view === 'month') {
      setCursorDate((d) => (dir > 0 ? addMonths(d, 1) : subMonths(d, 1)));
    } else if (view === 'week') {
      const next = addDays(parseISO(selectedDay), dir * 7);
      setSelectedDay(dayKey(next));
      setCursorDate(next);
    } else {
      const next = addDays(parseISO(selectedDay), dir);
      setSelectedDay(dayKey(next));
      setCursorDate(next);
    }
  };

  const weekdays = weekLabels(lang);
  const selectedEvents = eventsByDay.get(selectedDay) ?? [];
  const selectedDeadlines = deadlinesByDay.get(selectedDay) ?? [];

  return (
    <div
      className="mx-auto flex min-h-full max-w-6xl flex-col gap-4 pb-4 animate-fade-up"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setIcsDragActive(true);
        }
      }}
      onDragLeave={() => setIcsDragActive(false)}
      onDrop={(e) => {
        setIcsDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.name.toLowerCase().endsWith('.ics')) {
          e.preventDefault();
          handleIcsFile(file);
        }
      }}
    >
      {/* Header & Controls */}
      <div
        className="flex flex-wrap items-end justify-between gap-3 border-b pb-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h1 className="font-display text-3xl sm:text-4xl" style={{ color: 'var(--ink-primary)' }}>
            {displayDate(cursorDate, lang, 'month')}
          </h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            {lang === 'zh'
              ? selectedEvents.length + ' 个日程 · ' + selectedDeadlines.length + ' 个截止项'
              : selectedEvents.length + ' events · ' + selectedDeadlines.length + ' deadlines'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View switcher */}
          <div
            className="flex rounded-xl border p-0.5"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            {(['month', 'week', 'day'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                style={{
                  background: view === v ? 'var(--accent-brass-soft)' : 'transparent',
                  color: view === v ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                }}
              >
                {v === 'month' ? t(lang, 'calMonth') : v === 'week' ? t(lang, 'calWeek') : t(lang, 'calDay')}
              </button>
            ))}
          </div>

          {/* Nav arrows */}
          <div className="flex items-center gap-1">
            <button
              aria-label={view === 'month' ? t(lang, 'prevMonth') : lang === 'zh' ? '上一个' : 'Previous'}
              onClick={() => stepPeriod(-1)}
              className="rounded-lg border p-1.5 transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                const now = new Date();
                setCursorDate(now);
                setSelectedDay(dayKey(now));
              }}
              className="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              {t(lang, 'calToday')}
            </button>
            <button
              aria-label={view === 'month' ? t(lang, 'nextMonth') : lang === 'zh' ? '下一个' : 'Next'}
              onClick={() => stepPeriod(1)}
              className="rounded-lg border p-1.5 transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* ICS Import / Export */}
          <button
            onClick={() => icsInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-default)',
              color: 'var(--ink-primary)',
            }}
          >
            <Upload className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
            {t(lang, 'importIcs')}
          </button>
          <button
            onClick={handleExportIcs}
            className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            {t(lang, 'exportIcs')}
          </button>
          <input
            ref={icsInputRef}
            type="file"
            accept=".ics,text/calendar"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleIcsFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Main Split: Calendar Canvas + Selected Day Inspector */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          className="atelier-card relative flex min-h-[420px] flex-col overflow-hidden rounded-2xl lg:col-span-8"
          style={{
            borderColor: icsDragActive ? 'var(--accent-brass)' : 'var(--border-subtle)',
          }}
        >
          {icsDragActive && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/55 backdrop-blur-sm">
              <div
                className="rounded-2xl border-2 border-dashed px-6 py-4 text-sm font-medium"
                style={{
                  borderColor: 'var(--accent-brass)',
                  color: 'var(--accent-brass-bright)',
                  background: 'var(--bg-elevated)',
                }}
              >
                {t(lang, 'dropIcsHint')}
              </div>
            </div>
          )}

          {/* MONTH VIEW */}
          {view === 'month' && (
            <>
              <div
                className="grid grid-cols-7 border-b text-center text-[10.5px] font-semibold uppercase tracking-[0.16em]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-muted)',
                  background: 'var(--bg-surface)',
                }}
              >
                {weekdays.map((w) => (
                  <div key={w} className="py-2.5">
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid flex-1 grid-cols-7 auto-rows-fr">
                {monthDays.map((d) => {
                  const key = dayKey(d);
                  const inMonth = isSameMonth(d, cursorDate);
                  const isToday = key === tk;
                  const isSel = key === selectedDay;
                  const evs = eventsByDay.get(key) ?? [];
                  const dls = deadlinesByDay.get(key) ?? [];
                  return (
                    <div
                      key={key}
                      onClick={() => setSelectedDay(key)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragHoverDay(key);
                      }}
                      onDragLeave={() => setDragHoverDay(null)}
                      onDrop={(e) => {
                        const evId = e.dataTransfer.getData('text/event-id');
                        if (evId) {
                          e.preventDefault();
                          moveEventToDate(evId, key);
                        }
                        setDragHoverDay(null);
                      }}
                      className="flex min-h-[76px] flex-col border-b border-r p-1.5 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        background:
                          dragHoverDay === key
                            ? 'var(--accent-brass-soft)'
                            : isSel
                              ? 'var(--bg-subtle)'
                              : 'transparent',
                        opacity: inMonth ? 1 : 0.4,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="font-mono-num flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold"
                          style={{
                            background: isToday ? 'var(--accent-brass)' : 'transparent',
                            color: isToday
                              ? 'var(--ink-on-accent)'
                              : isSel
                                ? 'var(--accent-brass-bright)'
                                : 'var(--ink-primary)',
                            boxShadow: isToday ? '0 0 10px var(--accent-glow)' : 'none',
                          }}
                        >
                          {d.getDate()}
                        </span>
                      </div>

                      <div className="mt-1 space-y-1 overflow-hidden">
                        {evs.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData('text/event-id', ev.id)}
                            className="truncate rounded px-1.5 py-0.5 text-[10px] font-medium cursor-grab"
                            style={{
                              background: eventColors[ev.color] + '1c',
                              color: eventColors[ev.color],
                              borderLeft: `2px solid ${eventColors[ev.color]}`,
                            }}
                            title={`${ev.time || t(lang, 'allDay')} ${ev.title}`}
                          >
                            {ev.time ? `${ev.time} ` : ''}
                            {ev.title}
                          </div>
                        ))}
                        {dls.slice(0, Math.max(0, 3 - evs.length)).map((task) => (
                          <div
                            key={task.id}
                            className={`truncate rounded border border-dashed px-1.5 py-0.5 text-[10px] ${task.status === 'done' ? 'line-through opacity-55' : ''}`}
                            style={{
                              borderColor: 'var(--border-default)',
                              color: 'var(--ink-secondary)',
                            }}
                            title={`Deadline: ${task.title}`}
                          >
                            ◆ {task.title}
                          </div>
                        ))}
                        {evs.length + dls.length > 3 && (
                          <div
                            className="px-1 font-mono-num text-[9.5px]"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            +{evs.length + dls.length - 3}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* WEEK VIEW */}
          {view === 'week' && (
            <div
              className="grid flex-1 grid-cols-7 divide-x overflow-x-auto"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {weekDays.map((d) => {
                const key = dayKey(d);
                const isToday = key === tk;
                const isSel = key === selectedDay;
                const evs = eventsByDay.get(key) ?? [];
                const dls = deadlinesByDay.get(key) ?? [];
                return (
                  <div
                    key={key}
                    onClick={() => setSelectedDay(key)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragHoverDay(key);
                    }}
                    onDrop={(e) => {
                      const evId = e.dataTransfer.getData('text/event-id');
                      if (evId) moveEventToDate(evId, key);
                      setDragHoverDay(null);
                    }}
                    className="flex flex-col p-2.5 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                    style={{
                      background:
                        dragHoverDay === key
                          ? 'var(--accent-brass-soft)'
                          : isSel
                            ? 'var(--bg-subtle)'
                            : 'transparent',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="mb-3 text-center">
                      <div className="atelier-eyebrow" style={{ color: 'var(--ink-muted)' }}>
                        {weekdays[dayIndex(d)]}
                      </div>
                      <div
                        className="font-mono-num mx-auto mt-1.5 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold"
                        style={{
                          background: isToday ? 'var(--accent-brass)' : 'transparent',
                          color: isToday ? 'var(--ink-on-accent)' : 'var(--ink-primary)',
                          boxShadow: isToday ? '0 0 10px var(--accent-glow)' : 'none',
                        }}
                      >
                        {d.getDate()}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {evs.map((ev) => (
                        <div
                          key={ev.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('text/event-id', ev.id)}
                          className="rounded-lg p-2 text-xs cursor-grab"
                          style={{
                            background: eventColors[ev.color] + '1c',
                            borderLeft: `3px solid ${eventColors[ev.color]}`,
                          }}
                        >
                          <div
                            className="font-mono-num text-[10px] font-semibold"
                            style={{ color: eventColors[ev.color] }}
                          >
                            {ev.allDay || !ev.time ? t(lang, 'allDay') : ev.time}
                          </div>
                          <div className="mt-0.5 font-medium" style={{ color: 'var(--ink-primary)' }}>
                            {ev.title}
                          </div>
                        </div>
                      ))}
                      {dls.map((task) => (
                        <div
                          key={task.id}
                          className="rounded-lg border border-dashed p-1.5 text-[11px]"
                          style={{ borderColor: 'var(--border-default)', color: 'var(--ink-secondary)' }}
                        >
                          ◆ {task.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* DAY VIEW */}
          {view === 'day' && (
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              <div className="mb-3 font-display text-2xl" style={{ color: 'var(--ink-primary)' }}>
                {displayDate(selectedDay, lang, 'full')}
              </div>
              {Array.from({ length: 15 }, (_, idx) => idx + 8).map((hour) => {
                const hh = String(hour).padStart(2, '0');
                const slotEvents = selectedEvents.filter((e) => !e.allDay && e.time.startsWith(`${hh}:`));
                return (
                  <div
                    key={hour}
                    onClick={() => {
                      setAllDay(false);
                      setTime(`${hh}:00`);
                      setComposing(true);
                    }}
                    className="flex min-h-[44px] items-start gap-3 border-t py-2 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span
                      className="font-mono-num w-12 shrink-0 text-xs"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {hh}:00
                    </span>
                    <div className="flex-1 space-y-1.5">
                      {slotEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-xl px-3 py-2 text-xs"
                          style={{
                            background: eventColors[ev.color] + '1c',
                            borderLeft: `3px solid ${eventColors[ev.color]}`,
                          }}
                        >
                          <span
                            className="font-mono-num mr-2 font-semibold"
                            style={{ color: eventColors[ev.color] }}
                          >
                            {ev.time}
                          </span>
                          <span className="font-medium" style={{ color: 'var(--ink-primary)' }}>
                            {ev.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Day Agenda + Event Composer (4 cols) */}
        <aside className="atelier-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-4">
          <div className="day-agenda">
            <h2 className="font-display mt-1 text-2xl" style={{ color: 'var(--ink-primary)' }}>
              {displayDate(selectedDay, lang, 'agenda')}
            </h2>

            <div className="mt-4 space-y-2.5">
              {selectedEvents.length === 0 && selectedDeadlines.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-center">
                  <span className="text-base opacity-40" style={{ color: 'var(--accent-brass)' }}>
                    ◌
                  </span>
                  <p className="font-display text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                    {t(lang, 'noEventsDay')}
                  </p>
                </div>
              ) : (
                <>
                  {selectedEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="group flex items-start justify-between gap-2 rounded-xl border border-l-[3px] p-3 transition-colors hover:bg-[var(--bg-surface-hover)]"
                      style={{
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        borderLeftColor: eventColors[ev.color],
                      }}
                    >
                      <div className="min-w-0">
                        <div
                          className="font-mono-num text-[11px] font-semibold"
                          style={{ color: eventColors[ev.color] }}
                        >
                          {ev.allDay || !ev.time ? t(lang, 'allDay') : ev.time}
                          {ev.src === 'ics' && ' · .ics'}
                        </div>
                        <div className="mt-0.5 text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                          {ev.title}
                        </div>
                        {ev.location && (
                          <div
                            className="mt-1 flex items-center gap-1 text-[11px]"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            <MapPin className="h-3 w-3" /> {ev.location}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => deleteEvent(ev.id)}
                        className="atelier-hover-reveal rounded p-1 hover:bg-[var(--accent-vermilion-soft)] cursor-pointer"
                        style={{ color: 'var(--accent-vermilion)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {selectedDeadlines.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-xl border border-dashed px-3 py-2.5 text-xs"
                      style={{ borderColor: 'var(--border-default)', background: 'var(--bg-subtle)' }}
                    >
                      <span className="mr-1.5 font-semibold" style={{ color: 'var(--accent-vermilion)' }}>
                        ◆ {t(lang, 'deadlineBadge')}
                      </span>
                      <span style={{ color: 'var(--ink-primary)' }}>{task.title}</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Add Event Form */}
          <div
            ref={composer}
            className="mt-4 space-y-2.5 border-t pt-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              className="composer-toggle"
              aria-expanded={composing}
              onClick={() => setComposing(!composing)}
            >
              {composing ? (lang === 'zh' ? '收起' : 'Close') : '+ ' + t(lang, 'addEvent')}
            </button>
            {composing && (
              <>
                <input
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddEvent()}
                  placeholder={t(lang, 'eventTitlePh')}
                  className="w-full rounded-xl border px-3 py-2 text-xs outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brass)]"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <div className="flex items-center gap-2">
                  <TimeField value={time} onChange={setTime} disabled={allDay} required />
                  <label
                    className="flex cursor-pointer items-center gap-1.5 text-xs"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    <input
                      type="checkbox"
                      checked={allDay}
                      onChange={(e) => setAllDay(e.target.checked)}
                      className="accent-[var(--accent-brass)]"
                    />
                    {t(lang, 'allDay')}
                  </label>
                  <div className="ml-auto flex items-center gap-1.5">
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c}
                        aria-label={
                          lang === 'zh'
                            ? { brass: '金色', sage: '绿色', abyss: '蓝色', vermilion: '朱红色' }[c]
                            : c
                        }
                        aria-pressed={color === c}
                        onClick={() => setColor(c)}
                        className="h-4 w-4 rounded-full transition-transform cursor-pointer"
                        style={{
                          background: eventColors[c],
                          transform: color === c ? 'scale(1.25)' : 'scale(0.95)',
                          boxShadow:
                            color === c
                              ? '0 0 0 2px var(--bg-elevated), 0 0 0 3.5px var(--ink-primary)'
                              : 'none',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddEvent()}
                  placeholder={t(lang, 'eventLocationPh')}
                  className="w-full rounded-xl border px-3 py-1.5 text-xs outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brass)]"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <button
                  onClick={handleAddEvent}
                  className="atelier-btn-primary flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t(lang, 'addEvent')}
                </button>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
