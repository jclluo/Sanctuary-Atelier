import { useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Check,
  Clock,
  Flame,
  Maximize2,
  Pause,
  Play,
  Plus,
  Sparkles,
  Target,
  Waves,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { dayKey, formatMMSS } from '@/lib/pomodoro';
import { t } from '@/lib/i18n';

export function OverviewSurface() {
  const {
    data,
    remainingMs,
    focusStats,
    setSurface,
    setMode,
    setZenOpen,
    startOrResumePomo,
    pausePomo,
    addTask,
    toggleTaskDone,
    focusTaskNow,
  } = useWorkbench();

  const [quickTitle, setQuickTitle] = useState('');
  const lang = data.settings.lang;
  const isWhale = data.settings.sanctuaryScene === 'whale-bedroom';
  const tk = dayKey();

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t(lang, 'goodMorning') : hour < 18 ? t(lang, 'goodAfternoon') : t(lang, 'goodEvening');

  const dateLabel = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  const openTasks = data.tasks.filter((item) => item.status !== 'done' && item.status !== 'archived');
  const priorityQueue = openTasks
    .filter((item) => item.parentId === null)
    .slice()
    .sort((a, b) => {
      const aOver = a.due && a.due < tk ? 1 : 0;
      const bOver = b.due && b.due < tk ? 1 : 0;
      if (aOver !== bOver) return bOver - aOver;
      if (a.priority !== b.priority) return b.priority - a.priority;
      return a.sortOrder - b.sortOrder;
    })
    .slice(0, 5);

  const todayEvents = data.events
    .filter((e) => e.date === tk)
    .slice()
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

  const todayDeadlines = openTasks.filter((item) => item.due === tk);

  const pomoFrac = Math.max(0, Math.min(1, remainingMs / (data.pomo.plannedSec * 1000 || 1)));
  const boundTask = data.tasks.find((item) => item.id === data.pomo.taskId);
  const maxWeekMin = Math.max(25, ...focusStats.last7Days.map((d) => d.minutes));

  const submitQuick = () => {
    if (!quickTitle.trim()) return;
    addTask({ title: quickTitle.trim(), due: tk, priority: 2 });
    setQuickTitle('');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8 animate-fade-up">
      {/* Editorial Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div>
          <div className="flex items-center gap-2.5">
            <span className="atelier-eyebrow" style={{ color: 'var(--accent-brass)' }}>
              {dateLabel}
            </span>
            <span className="h-px w-8" style={{ background: 'var(--border-default)' }} />
          </div>
          <h1
            className="font-display mt-1.5 text-3xl tracking-tight sm:text-[40px] sm:leading-[1.08]"
            style={{ color: 'var(--ink-primary)' }}
          >
            {greeting}.
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {t(lang, 'studioTagline')}
          </p>
        </div>

        <button
          onClick={() => setMode('sanctuary')}
          className="atelier-card-interactive group flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
          style={{
            background: 'var(--accent-brass-soft)',
            borderColor: 'var(--border-strong)',
            color: 'var(--accent-brass-bright)',
          }}
        >
          {isWhale ? (
            <Waves className="h-4 w-4 transition-transform group-hover:scale-110" style={{ color: 'var(--accent-brass)' }} />
          ) : (
            <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" style={{ color: 'var(--accent-brass)' }} />
          )}
          <span>{t(lang, 'enterSanctuary')}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

      {/* 4 Tactile Metric Plinths */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {[
          {
            label: t(lang, 'openTasks'),
            value: String(openTasks.length),
            unit: '',
            icon: <Target className="h-4 w-4" />,
            accent: 'var(--accent-brass)',
            soft: 'var(--accent-brass-soft)',
            onClick: () => setSurface('tasks'),
          },
          {
            label: t(lang, 'focusToday'),
            value: String(focusStats.todayMinutes),
            unit: t(lang, 'minsUnit'),
            icon: <Clock className="h-4 w-4" />,
            accent: 'var(--accent-vermilion)',
            soft: 'var(--accent-vermilion-soft)',
            onClick: () => setSurface('pomodoro'),
          },
          {
            label: t(lang, 'sessionsDone'),
            value: String(focusStats.todaySessions),
            unit: '',
            icon: <Check className="h-4 w-4" />,
            accent: 'var(--accent-sage)',
            soft: 'var(--accent-sage-soft)',
            onClick: () => setSurface('pomodoro'),
          },
          {
            label: t(lang, 'currentStreak'),
            value: String(focusStats.streakDays),
            unit: t(lang, 'daysUnit'),
            icon: <Flame className="h-4 w-4" />,
            accent: 'var(--accent-abyss)',
            soft: 'var(--accent-abyss-soft)',
            onClick: () => setSurface('pomodoro'),
          },
        ].map((card) => (
          <button
            key={card.label}
            onClick={card.onClick}
            className="atelier-card-interactive group relative overflow-hidden rounded-2xl p-4 text-left cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="atelier-eyebrow" style={{ color: 'var(--ink-muted)' }}>
                {card.label}
              </span>
              <span
                className="flex h-7 w-7 items-center justify-center rounded-lg border transition-transform duration-200 group-hover:scale-105"
                style={{
                  background: card.soft,
                  borderColor: 'var(--border-subtle)',
                  color: card.accent,
                }}
              >
                {card.icon}
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span
                className="font-mono-num text-[28px] font-semibold leading-none tracking-tight"
                style={{ color: 'var(--ink-primary)' }}
              >
                {card.value}
              </span>
              {card.unit && (
                <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                  {card.unit}
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Priority Queue (7 cols) */}
        <section className="atelier-card flex flex-col rounded-2xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl" style={{ color: 'var(--ink-primary)' }}>
              {t(lang, 'priorityQueue')}
            </h2>
            <button
              onClick={() => setSurface('tasks')}
              className="group flex items-center gap-1 text-xs font-medium transition-colors hover:underline cursor-pointer"
              style={{ color: 'var(--accent-brass)' }}
            >
              {t(lang, 'viewAll')}
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>

          <div
            className="mt-3.5 flex items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors focus-within:border-[var(--border-strong)]"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              boxShadow: 'inset 0 1px 0 var(--surface-highlight)',
            }}
          >
            <Plus className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-brass)' }} />
            <input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitQuick()}
              placeholder={t(lang, 'quickCapture')}
              className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
              style={{ color: 'var(--ink-primary)' }}
            />
          </div>

          <div className="mt-3 flex-1 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {priorityQueue.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <span className="text-lg opacity-45" style={{ color: 'var(--accent-brass)' }}>
                  ✦
                </span>
                <p className="font-display text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                  {t(lang, 'noTasksQueue')}
                </p>
              </div>
            ) : (
              priorityQueue.map((task) => {
                const overdue = Boolean(task.due && task.due < tk);
                const isToday = task.due === tk;
                return (
                  <div
                    key={task.id}
                    className="group flex items-center gap-3 py-2.5 transition-colors"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      onClick={() => toggleTaskDone(task.id)}
                      className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-all hover:scale-105 hover:border-[var(--accent-brass)] cursor-pointer"
                      style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}
                      aria-label="Complete task"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                        {task.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                        {task.priority > 0 && (
                          <span
                            className="font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              background:
                                task.priority === 3
                                  ? 'var(--accent-vermilion-soft)'
                                  : task.priority === 2
                                    ? 'var(--accent-brass-soft)'
                                    : 'var(--bg-subtle)',
                              color:
                                task.priority === 3
                                  ? 'var(--accent-vermilion)'
                                  : task.priority === 2
                                    ? 'var(--accent-brass)'
                                    : 'var(--ink-muted)',
                            }}
                          >
                            P{task.priority}
                          </span>
                        )}
                        {task.due && (
                          <span
                            className="font-mono-num text-[11px]"
                            style={{
                              color: overdue
                                ? 'var(--accent-vermilion)'
                                : isToday
                                  ? 'var(--accent-brass)'
                                  : 'var(--ink-muted)',
                            }}
                          >
                            {overdue ? t(lang, 'dueOverdue') : isToday ? t(lang, 'dueToday') : task.due}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        focusTaskNow(task.id);
                        setSurface('pomodoro');
                      }}
                      className="atelier-hover-reveal rounded-lg border px-2.5 py-1 text-[11px] font-medium hover:border-[var(--border-strong)] cursor-pointer"
                      style={{
                        background: 'var(--accent-brass-soft)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--accent-brass-bright)',
                      }}
                    >
                      <Play className="mr-1 inline h-3 w-3" />
                      {lang === 'zh' ? '专注' : 'Focus'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Active Chronograph Card (5 cols) */}
        <section
          className="atelier-card flex flex-col items-center justify-between rounded-2xl p-5 lg:col-span-5"
          style={{
            borderColor: data.pomo.status === 'running' ? 'var(--border-strong)' : 'var(--border-subtle)',
          }}
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-display text-xl" style={{ color: 'var(--ink-primary)' }}>
              {t(lang, 'pomoHeading')}
            </span>
            <button
              onClick={() => setZenOpen(true)}
              className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
              title={t(lang, 'btnZen')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative my-3 flex h-44 w-44 items-center justify-center">
            <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
              <circle
                cx="90"
                cy="90"
                r="62"
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="1"
                strokeDasharray="2 4"
              />
              {Array.from({ length: 36 }).map((_, i) => {
                const activeCount = Math.round(pomoFrac * 36);
                const lit = i < activeCount;
                const major = i % 3 === 0;
                const angle = (i / 36) * Math.PI * 2;
                const x1 = 90 + Math.cos(angle) * (major ? 68 : 70);
                const y1 = 90 + Math.sin(angle) * (major ? 68 : 70);
                const x2 = 90 + Math.cos(angle) * 80;
                const y2 = 90 + Math.sin(angle) * 80;
                const isBreak = data.pomo.phase !== 'focus';
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={
                      lit
                        ? isBreak
                          ? 'var(--accent-sage)'
                          : 'var(--accent-brass)'
                        : 'var(--border-subtle)'
                    }
                    strokeWidth={lit ? (major ? 4 : 3.2) : 2.5}
                    strokeLinecap="round"
                    style={
                      lit
                        ? {
                            filter: `drop-shadow(0 0 4px ${isBreak ? 'var(--sage-glow)' : 'var(--accent-glow)'})`,
                          }
                        : undefined
                    }
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono-num text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                {formatMMSS(remainingMs)}
              </span>
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--accent-brass)' }}>
                {data.pomo.phase === 'focus'
                  ? t(lang, 'phaseFocus')
                  : data.pomo.phase === 'short_break'
                    ? t(lang, 'phaseShort')
                    : t(lang, 'phaseLong')}
              </span>
            </div>
          </div>

          <div className="w-full text-center">
            <div className="truncate text-xs" style={{ color: 'var(--ink-muted)' }}>
              {boundTask ? boundTask.title : t(lang, 'noBoundTask')}
            </div>
            <div className="mt-3.5 flex items-center justify-center gap-2">
              <button
                onClick={data.pomo.status === 'running' ? pausePomo : startOrResumePomo}
                className="atelier-btn-primary flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {data.pomo.status === 'running' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>
                  {data.pomo.status === 'running'
                    ? t(lang, 'btnPause')
                    : data.pomo.status === 'paused'
                      ? t(lang, 'btnResume')
                      : t(lang, 'btnStart')}
                </span>
              </button>
              <button
                onClick={() => setSurface('pomodoro')}
                className="rounded-xl border px-3 py-2 text-xs font-medium transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {lang === 'zh' ? '详情' : 'Details'}
              </button>
            </div>
          </div>
        </section>

        {/* Today's Horizon (6 cols) */}
        <section className="atelier-card rounded-2xl p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-xl" style={{ color: 'var(--ink-primary)' }}>
              <CalendarIcon className="h-4 w-4" style={{ color: 'var(--accent-brass)' }} />
              {t(lang, 'todaySchedule')}
            </h2>
            <button
              onClick={() => setSurface('calendar')}
              className="group flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--accent-brass)' }}
            >
              {t(lang, 'viewAll')}
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {todayEvents.length === 0 && todayDeadlines.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                <span className="text-lg opacity-45" style={{ color: 'var(--accent-brass)' }}>
                  ◌
                </span>
                <p className="font-display text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                  {t(lang, 'noEventsToday')}
                </p>
              </div>
            ) : (
              <>
                {todayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center gap-3 rounded-xl border border-l-[3px] px-3.5 py-2.5 transition-colors hover:bg-[var(--bg-surface-hover)]"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      borderLeftColor: `var(--accent-${ev.color})`,
                    }}
                  >
                    <span
                      className="font-mono-num w-12 shrink-0 text-xs font-semibold"
                      style={{ color: `var(--accent-${ev.color})` }}
                    >
                      {ev.allDay || !ev.time ? t(lang, 'allDay') : ev.time}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                        {ev.title}
                      </div>
                      {ev.location && (
                        <div className="truncate text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          {ev.location}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {todayDeadlines.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 rounded-xl border border-dashed px-3.5 py-2"
                    style={{ borderColor: 'var(--border-default)', background: 'var(--bg-subtle)' }}
                  >
                    <span
                      className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                      style={{ background: 'var(--accent-vermilion-soft)', color: 'var(--accent-vermilion)' }}
                    >
                      ◆ {t(lang, 'deadlineBadge')}
                    </span>
                    <span className="truncate text-xs font-medium" style={{ color: 'var(--ink-primary)' }}>
                      {task.title}
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        </section>

        {/* 7-Day Cadence (6 cols) */}
        <section className="atelier-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl" style={{ color: 'var(--ink-primary)' }}>
              {t(lang, 'weeklyFocus')}
            </h2>
            <span
              className="font-mono-num rounded-full border px-2.5 py-0.5 text-xs font-medium"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              {focusStats.last7Days.reduce((sum, d) => sum + d.minutes, 0)} {t(lang, 'minsUnit')}
            </span>
          </div>

          <div className="relative mt-5 flex h-32 items-end justify-between gap-2.5 px-1">
            {/* Delicate horizontal reference guide */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-[52px] border-t border-dashed"
              style={{ borderColor: 'var(--border-subtle)' }}
              aria-hidden="true"
            />
            {focusStats.last7Days.map((d) => {
              const pct = Math.max(7, Math.round((d.minutes / maxWeekMin) * 100));
              const isTodayBar = d.day === tk;
              return (
                <div key={d.day} className="relative z-10 flex flex-1 flex-col items-center gap-1.5">
                  <span className="font-mono-num text-[10px]" style={{ color: isTodayBar ? 'var(--accent-brass)' : 'var(--ink-muted)' }}>
                    {d.minutes > 0 ? d.minutes : ''}
                  </span>
                  <div className="flex h-20 w-full items-end justify-center">
                    <div
                      className="w-full max-w-8 rounded-t-lg transition-all duration-300"
                      style={{
                        height: `${pct}%`,
                        background: isTodayBar
                          ? 'var(--btn-primary-bg, var(--accent-brass))'
                          : d.minutes > 0
                            ? 'var(--accent-brass-soft)'
                            : 'var(--bg-subtle)',
                        border: isTodayBar ? 'none' : '1px solid var(--border-subtle)',
                        boxShadow: isTodayBar ? '0 0 14px var(--accent-glow)' : 'none',
                      }}
                    />
                  </div>
                  <span
                    className="font-mono-num text-[10px] font-medium"
                    style={{ color: isTodayBar ? 'var(--accent-brass-bright)' : 'var(--ink-muted)' }}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
