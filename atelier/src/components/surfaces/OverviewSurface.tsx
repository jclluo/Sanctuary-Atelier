import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Flag,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Timer,
} from 'lucide-react';
import { addDays, parseISO, startOfWeek } from 'date-fns';
import { DeskTimer } from '../DeskTimer';
import { NextEvent } from '../NextEvent';
import { TimeField, DateField, PriorityField, TaskPicker, priorityLabel } from '../DeskFields';
import { clock24, displayDate, weekOptions, eventColors, nextAppointment } from '@/lib/calendar';
import { useWorkbench } from '@/context/WorkbenchContext';
import { dayKey } from '@/lib/pomodoro';
import { RoomBanner, Sheet } from '../RoomBanner';
import type { CalEvent, Priority, Task } from '@/types';

type CalendarLink = { openCalendar: (date: string) => void };

export function OverviewSurface(props: CalendarLink) {
  return (
    <>
      <RoomBanner />
      <NextEvent open={props.openCalendar} />
      <div className="frame panels">
        <FocusCard />
        <TaskCard />
        <Schedule {...props} />
      </div>
    </>
  );
}

function FocusCard() {
  const w = useWorkbench();
  const { pomo: p, settings } = w.data;
  const zh = settings.lang === 'zh';
  const running = p.status === 'running';
  const focus = p.phase === 'focus';
  const title = zh ? '专注计时' : 'Focus timer';

  const PlayIcon = running ? Pause : Play;
  const [picker, setPicker] = useState(false);
  const [confirm, setConfirm] = useState(false);

  return (
    <section className="panel timer-panel">
      <header>
        <Timer />
        <h2>
          <button onClick={() => w.setSurface('pomodoro')}>{title}</button>
        </h2>
        <button className="ico" title={zh ? '全屏专注' : 'Zen focus'} onClick={() => w.setZenOpen(true)}>
          <Maximize2 />
        </button>
      </header>
      <DeskTimer adjust={() => setPicker(true)} />
      <div className="bind">
        <TaskPicker />
      </div>
      <div className="timer-actions">
        <button
          className="ico"
          title={zh ? '重置' : 'Reset timer'}
          onClick={() => (p.status === 'idle' ? w.resetPomo() : setConfirm(true))}
        >
          <RotateCcw />
        </button>
        <button className="primary" onClick={running ? w.pausePomo : w.startOrResumePomo}>
          <PlayIcon size={15} fill="currentColor" />
          {running
            ? zh
              ? '暂停'
              : 'Pause'
            : p.status === 'paused'
              ? zh
                ? '继续'
                : 'Resume'
              : focus
                ? zh
                  ? '开始专注'
                  : 'Start focus'
                : zh
                  ? '休息'
                  : 'Start break'}
        </button>
        <button className="ico" title={zh ? '下一阶段' : 'Skip phase'} onClick={w.skipPomoPhase}>
          <SkipForward />
        </button>
      </div>
      {picker && (
        <Sheet title={title} close={() => setPicker(false)}>
          {p.status === 'idle' ? (
            <div className="presets">
              {(['15', '25', '50', '90'] as const).map((n) => (
                <button
                  key={n}
                  aria-pressed={settings.preset === n}
                  onClick={() => {
                    w.applyPomoPreset(n);
                    setPicker(false);
                  }}
                >
                  {n} {zh ? '分钟' : 'min'}
                </button>
              ))}
            </div>
          ) : (
            <p>{zh ? '重置后可更改计时长度。' : 'Reset this session to change its length.'}</p>
          )}
          <button className="primary" onClick={() => w.setSurface('pomodoro')}>
            {zh ? '计时器设置' : 'Timer settings'}
            <ArrowUpRight size={16} />
          </button>
        </Sheet>
      )}
      {confirm && (
        <Sheet title={zh ? '放弃当前进度？' : 'Discard this session?'} close={() => setConfirm(false)}>
          <button
            className="primary"
            onClick={() => {
              w.resetPomo();
              setConfirm(false);
            }}
          >
            {zh ? '重置' : 'Reset timer'}
          </button>
        </Sheet>
      )}
    </section>
  );
}

function clockValue(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
function clockText(minutes: number) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

// Only appointments with a time block the calendar. Treat a missing end as 30 minutes.
function available(events: CalEvent[], date: string, start: number, length: number) {
  return (
    start + length < 1440 &&
    !events.some(
      (e) =>
        e.date === date &&
        !e.allDay &&
        e.time &&
        clockValue(e.time) < start + length &&
        (e.endTime ? clockValue(e.endTime) : clockValue(e.time) + 30) > start,
    )
  );
}

function BlockTime() {
  const { data } = useWorkbench();
  const zh = data.settings.lang === 'zh';
  const minutes = Math.round(data.settings.focusSec / 60);
  const [suggestion] = useState(() => {
    const now = new Date();
    let slot = Math.max(540, 15 * Math.ceil((1 + now.getHours() * 60 + now.getMinutes()) / 15));
    while (slot < 1440 && !available(data.events, dayKey(now), slot, minutes)) slot += 15;
    if (slot >= 1440) {
      now.setDate(now.getDate() + 1);
      slot = 540;
      while (slot < 1440 && !available(data.events, dayKey(now), slot, minutes)) slot += 15;
    }
    return { date: dayKey(now), time: slot >= 1440 ? '' : clockText(slot) };
  });
  const [enabled, toggle] = useState(false);
  const [date, setDate] = useState(suggestion.date);
  const [time, setTime] = useState(suggestion.time);
  const conflict = !time || !available(data.events, date, clockValue(time), minutes);
  return (
    <section className="block-time">
      <label>
        <input type="checkbox" checked={enabled} onChange={(e) => toggle(e.target.checked)} />
        {zh ? '预留专注时间 · ' + minutes + ' 分钟' : 'Reserve a ' + minutes + ' min focus block'}
      </label>
      {enabled && (
        <>
          <div className="form-field">
            {zh ? '日期' : 'Date'}
            <DateField name="blockDay" value={date} onChange={setDate} required />
          </div>
          <div className="form-field">
            {zh ? '开始' : 'Start'}
            <TimeField name="blockTime" value={time} onChange={setTime} required />
          </div>
          <small className="col-span-full text-xs text-[var(--ink-secondary)]">
            {zh ? '将在日历中单独创建一条日程。' : 'Creates a separate calendar event.'}
          </small>
          {conflict && (
            <small role="alert">
              {zh
                ? '时间冲突或跨越午夜，请换个时间。'
                : 'This overlaps an event or crosses midnight. Pick another time.'}
            </small>
          )}
        </>
      )}
    </section>
  );
}

function TaskCard() {
  const w = useWorkbench();
  const zh = w.data.settings.lang === 'zh';
  const [edit, setEdit] = useState<Task | 'new' | null>(null);
  const tk = dayKey();
  const tasks = w.data.tasks
    .filter(
      (t) =>
        !t.parentId &&
        t.status !== 'archived' &&
        (t.status === 'done'
          ? t.completedAt && dayKey(new Date(t.completedAt)) === tk
          : !t.due || t.due <= tk || t.status === 'doing'),
    )
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.sortOrder - b.sortOrder);
  const completed = tasks.filter((t) => t.status === 'done').length;
  const current = edit === 'new' ? null : edit;
  const add = zh ? '添加任务' : 'Add task';

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const block = f.get('blockTime');
    if (block === '') return;
    if (
      typeof block === 'string' &&
      block &&
      !available(
        w.data.events,
        String(f.get('blockDay')),
        clockValue(block),
        Math.round(w.data.settings.focusSec / 60),
      )
    )
      return;
    const values = {
      title: String(f.get('title')).trim(),
      due: String(f.get('due')),
      priority: Number(f.get('priority')) as Priority,
    };
    if (!values.title) return;
    if (current) w.updateTask(current.id, values);
    else w.addTask(values);
    setEdit(null);
    const start = f.get('blockTime');
    if (typeof start === 'string' && start) {
      const date = String(f.get('blockDay'));
      w.addEvent({
        title: values.title,
        date,
        time: start,
        endTime: clockText(clockValue(start) + Math.round(w.data.settings.focusSec / 60)),
        color: 'sage',
      });
      w.pushToast(
        (zh ? '已预留专注时间 · ' : 'Focus reserved · ') +
          displayDate(date, w.data.settings.lang) +
          ' ' +
          start,
        'ok',
      );
    } else if (values.due > tk)
      w.pushToast(
        zh ? '已安排在 ' + displayDate(values.due, 'zh') : 'Scheduled for ' + displayDate(values.due, 'en'),
        'ok',
      );
  }
  return (
    <section className="panel tasks-panel">
      <header>
        <CircleCheck />
        <h2>
          <button onClick={() => w.setSurface('tasks')}>{zh ? '今日任务' : 'Today’s tasks'}</button>
        </h2>
        <small>
          {completed}/{tasks.length}
        </small>
        <button className="ico" title={zh ? '所有任务' : 'All tasks'} onClick={() => w.setSurface('tasks')}>
          <ArrowUpRight />
        </button>
      </header>
      <div className="tasklist">
        {tasks.map((t) => {
          const done = t.status === 'done';
          const due = t.due && t.due < tk && !done;
          const bound = w.data.pomo.taskId === t.id;
          return (
            <div className={'taskline' + (done ? ' checked' : '') + (bound ? ' bound' : '')} key={t.id}>
              <button
                className="check-task"
                role="checkbox"
                aria-checked={done}
                aria-label={t.title}
                onClick={() => {
                  w.toggleTaskDone(t.id);
                  if (!done && w.data.pomo.taskId === t.id && w.data.pomo.status === 'idle') {
                    w.bindPomoTask(
                      tasks.find((other) => other.id !== t.id && other.status !== 'done')?.id ?? '',
                    );
                  }
                }}
              >
                {done && <Check size={13} strokeWidth={3} />}
              </button>
              <button className="taskname" title={t.title} onClick={() => setEdit(t)}>
                {t.title}
              </button>
              {due && <small>{zh ? '逾期' : 'Overdue'}</small>}
              {!done && (
                <>
                  <button
                    type="button"
                    className="bind-action"
                    aria-pressed={bound}
                    onClick={() => w.bindPomoTask(bound ? '' : t.id)}
                  >
                    <Timer size={14} />
                    {bound ? (zh ? '已绑定' : 'In focus') : zh ? '设为专注' : 'Use for focus'}
                  </button>
                  <span
                    className={'priority-flag p' + t.priority}
                    title={priorityLabel(w.data.settings.lang, t.priority)}
                  >
                    <Flag
                      aria-label={priorityLabel(w.data.settings.lang, t.priority)}
                      size={14}
                      fill={t.priority ? 'currentColor' : 'none'}
                    />
                  </span>
                </>
              )}
            </div>
          );
        })}
        {!tasks.length && (
          <p className="empty">{zh ? '今天还没有任务。' : 'Your list is clear for today.'}</p>
        )}
      </div>
      <button className="quick" onClick={() => setEdit('new')}>
        <Plus size={17} />
        {add}
      </button>
      {edit && (
        <Sheet title={current ? (zh ? '编辑任务' : 'Edit task') : add} close={() => setEdit(null)}>
          <form onSubmit={save}>
            <label>
              {zh ? '任务' : 'Task'}
              <input
                autoFocus
                name="title"
                required
                pattern=".*\S.*"
                defaultValue={current?.title}
                placeholder={zh ? '接下来做什么？' : 'What’s next?'}
              />
            </label>
            <div className="task-details">
              <div className="form-field">
                {zh ? '截止日期' : 'Due by'}
                <DateField name="due" defaultValue={current?.due ?? tk} />
              </div>
              <div className="form-field">
                {zh ? '优先级' : 'Priority'}
                <PriorityField name="priority" defaultValue={current?.priority ?? 2} />
              </div>
            </div>
            <BlockTime />
            <button className="primary">{current ? (zh ? '保存' : 'Save changes') : add}</button>
          </form>
        </Sheet>
      )}
    </section>
  );
}

function Schedule({ openCalendar }: CalendarLink) {
  const w = useWorkbench();
  const zh = w.data.settings.lang === 'zh';
  const [choice, setChoice] = useState('');
  const date = choice || dayKey();
  const selected = parseISO(date);
  const [edit, setEdit] = useState<CalEvent | 'new' | null>(null);
  const current = edit === 'new' ? null : edit;
  const events = w.data.events.filter((e) => e.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const start = startOfWeek(selected, weekOptions);
  const now = clock24(new Date());
  const today = date === dayKey();
  const upcoming = today ? nextAppointment(events, date, now) : undefined;
  const line = events.findIndex((e) => !!e.time && e.time >= now);
  const [timeError, setTimeError] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const shift = (n: number) => setChoice(dayKey(addDays(selected, n)));
  const add = zh ? '添加日程' : 'Add event';
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get('title')).trim();
    if (!title) return;
    const time = String(f.get('start'));
    const endTime = String(f.get('end'));
    const day = String(f.get('date'));
    if (endTime && (!time || endTime <= time)) {
      setTimeError(true);
      return;
    }
    const values = { title, date: day, time, endTime, allDay: !time };
    if (current) w.updateEvent(current.id, values);
    else w.addEvent(values);
    setTimeError(false);
    setChoice(day);
    setEdit(null);
  }
  return (
    <section className="panel schedule-panel">
      <header>
        <CalendarDays />
        <h2>
          <button onClick={() => openCalendar(date)}>{zh ? '日程' : 'Schedule'}</button>
        </h2>
        <button className="ico" title={zh ? '打开日历' : 'Open calendar'} onClick={() => openCalendar(date)}>
          <ArrowUpRight />
        </button>
      </header>
      <div className="week">
        <button className="ico" title={zh ? '上周' : 'Previous week'} onClick={() => shift(-7)}>
          <ChevronLeft />
        </button>
        {days.map((d) => {
          const k = dayKey(d);
          return (
            <button
              key={k}
              title={displayDate(d, w.data.settings.lang, 'full')}
              aria-pressed={k === date}
              className={k === dayKey() ? 'today' : ''}
              onClick={() => setChoice(k)}
            >
              <small>{displayDate(d, w.data.settings.lang, 'weekday')}</small>
              {d.getDate()}
            </button>
          );
        })}
        <button className="ico" title={zh ? '下周' : 'Next week'} onClick={() => shift(7)}>
          <ChevronRight />
        </button>
      </div>
      <div className="events">
        {date !== dayKey() && (
          <button className="return" onClick={() => setChoice('')}>
            {displayDate(date, w.data.settings.lang)} · {zh ? '回到今天' : 'Back to today'}
          </button>
        )}
        {events.map((e, i) => {
          const past =
            date < dayKey() ||
            (today &&
              !!e.time &&
              (e.endTime ? e.endTime <= now : clockValue(e.time) + 30 <= clockValue(now)));
          return (
            <div key={e.id} className="schedule-entry">
              {today && i === line && <NowLine time={now} zh={zh} />}
              <button className={'event' + (past ? ' past' : '')} onClick={() => setEdit(e)}>
                <time>{e.allDay || !e.time ? (zh ? '全天' : 'All day') : e.time}</time>
                <i style={{ background: eventColors[e.color] }} />
                <span>{e.title}</span>
                {upcoming?.id === e.id && <small>{zh ? '下一项' : 'Next'}</small>}
              </button>
            </div>
          );
        })}
        {today && line < 0 && <NowLine time={now} zh={zh} />}
        {!events.length && <p className="empty">{zh ? '当天没有日程。' : 'No events scheduled.'}</p>}
      </div>
      <button className="quick" onClick={() => setEdit('new')}>
        <Plus size={17} />
        {add}
      </button>
      {edit && (
        <Sheet
          title={current ? (zh ? '编辑日程' : 'Edit event') : add}
          close={() => {
            setTimeError(false);
            setEdit(null);
          }}
        >
          <form onSubmit={save}>
            <label>
              {zh ? '日程' : 'Event'}
              <input autoFocus name="title" required pattern=".*\S.*" defaultValue={current?.title} />
            </label>
            <section className="form-field">
              {zh ? '日期' : 'Date'}
              <DateField name="date" required defaultValue={date} />
            </section>
            <div>
              <div className="form-field">
                {zh ? '开始 · 留空为全天' : 'Start · blank for all day'}
                <TimeField
                  label={zh ? '开始' : 'Start'}
                  name="start"
                  defaultValue={current?.time}
                  onChange={() => setTimeError(false)}
                />
              </div>
              <div className="form-field">
                {zh ? '结束' : 'End'}
                <TimeField
                  label={zh ? '结束' : 'End'}
                  name="end"
                  defaultValue={current?.endTime}
                  onChange={() => setTimeError(false)}
                />
              </div>
            </div>
            {timeError && (
              <p role="alert">{zh ? '结束时间须晚于开始时间' : 'Choose an end time after the start.'}</p>
            )}
            {current?.location && <p>{current.location}</p>}
            <button className="primary">{current ? (zh ? '保存' : 'Save changes') : add}</button>
          </form>
        </Sheet>
      )}
    </section>
  );
}
function NowLine({ time, zh }: { time: string; zh: boolean }) {
  return (
    <div className="now-line">
      {zh ? '现在' : 'Now'} · {time}
    </div>
  );
}
