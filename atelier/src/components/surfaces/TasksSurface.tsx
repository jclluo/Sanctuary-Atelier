import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  Flag,
  GripVertical,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import type { Priority, Task } from '@/types';
import { dayKey } from '@/lib/pomodoro';
import { t } from '@/lib/i18n';

type TaskFilter = 'all' | 'today' | 'overdue' | 'doing' | 'done';

export function TasksSurface() {
  const {
    data,
    addTask,
    updateTask,
    toggleTaskDone,
    deleteTask,
    reorderTask,
    focusTaskNow,
    setSurface,
  } = useWorkbench();

  const lang = data.settings.lang;
  const tk = dayKey();

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [hideDone, setHideDone] = useState(false);
  const [search, setSearch] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDue, setNewDue] = useState('');
  const [newPriority, setNewPriority] = useState<Priority>(1);

  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});
  const [subtaskDraftFor, setSubtaskDraftFor] = useState<string | null>(null);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const addInputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'n' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        addInputRef.current?.focus();
      } else if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const childrenMap = useMemo(() => {
    const map = new Map<string | null, Task[]>();
    for (const item of data.tasks) {
      if (item.status === 'archived') continue;
      const list = map.get(item.parentId) ?? [];
      list.push(item);
      map.set(item.parentId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    return map;
  }, [data.tasks]);

  const matchesFilter = (task: Task): boolean => {
    if (hideDone && task.status === 'done') return false;
    if (filter === 'today' && task.due !== tk) return false;
    if (filter === 'overdue' && !(task.due && task.due < tk && task.status !== 'done')) return false;
    if (filter === 'doing' && task.status !== 'doing') return false;
    if (filter === 'done' && task.status !== 'done') return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${task.title} ${task.notes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const roots = useMemo(() => {
    const allRoots = childrenMap.get(null) ?? [];
    return allRoots.filter((root) => {
      if (matchesFilter(root)) return true;
      const subs = childrenMap.get(root.id) ?? [];
      return subs.some((s) => matchesFilter(s));
    });
  }, [childrenMap, filter, hideDone, search, tk]);

  const handleCreate = () => {
    if (!newTitle.trim()) return;
    addTask({
      title: newTitle.trim(),
      due: newDue || (filter === 'today' ? tk : ''),
      priority: newPriority,
    });
    setNewTitle('');
  };

  const handleCreateSubtask = (parentId: string) => {
    if (!subtaskTitle.trim()) return;
    addTask({ title: subtaskTitle.trim(), parentId, priority: 0 });
    setSubtaskTitle('');
    setSubtaskDraftFor(null);
  };

  const priorityColor = (p: Priority) =>
    p === 3 ? 'var(--accent-vermilion)' : p === 2 ? 'var(--accent-brass)' : p === 1 ? 'var(--accent-abyss)' : 'var(--ink-muted)';

  const renderTaskRow = (task: Task, depth: number) => {
    const subs = childrenMap.get(task.id) ?? [];
    const doneSubs = subs.filter((s) => s.status === 'done').length;
    const isCollapsed = Boolean(collapsedParents[task.id]);
    const isNotesOpen = Boolean(expandedNotes[task.id]);
    const overdue = Boolean(task.due && task.due < tk && task.status !== 'done');
    const isToday = task.due === tk;
    const done = task.status === 'done';

    return (
      <div key={task.id} className={depth > 0 ? 'ml-7 border-l pl-3' : ''} style={{ borderColor: 'var(--border-subtle)' }}>
        <div
          draggable
          onDragStart={() => setDraggedId(task.id)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => {
            if (draggedId && draggedId !== task.id) reorderTask(draggedId, task.id);
            setDraggedId(null);
          }}
          onDragEnd={() => setDraggedId(null)}
          className="group relative flex items-start gap-2.5 overflow-hidden rounded-xl border px-3 py-2.5 transition-all hover:border-[var(--border-default)]"
          style={{
            background: draggedId === task.id ? 'var(--accent-brass-soft)' : 'var(--bg-elevated)',
            borderColor: task.status === 'doing' ? 'var(--border-strong)' : 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
            opacity: done ? 0.65 : 1,
          }}
        >
          {/* Priority architectural edge marker for urgent / high items */}
          {!done && task.priority >= 2 && (
            <span
              className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-r-full"
              style={{
                background: task.priority === 3 ? 'var(--accent-vermilion)' : 'var(--accent-brass)',
              }}
              aria-hidden="true"
            />
          )}

          <span
            className="mt-1 cursor-grab opacity-25 transition-opacity group-hover:opacity-75"
            style={{ color: 'var(--ink-muted)' }}
            title="Drag to reorder"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </span>

          {subs.length > 0 ? (
            <button
              onClick={() => setCollapsedParents((prev) => ({ ...prev, [task.id]: !prev[task.id] }))}
              className="mt-0.5 rounded p-0.5 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}

          <button
            onClick={() => toggleTaskDone(task.id)}
            className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-all hover:scale-105 cursor-pointer"
            style={{
              background: done ? 'var(--accent-sage)' : 'var(--bg-surface)',
              borderColor: done ? 'var(--accent-sage)' : 'var(--border-default)',
              color: 'var(--ink-on-sage)',
            }}
            aria-label="Toggle task complete"
          >
            {done && <Check className="h-3 w-3 stroke-[3]" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setExpandedNotes((prev) => ({ ...prev, [task.id]: !prev[task.id] }))}
                className={`text-left text-sm font-medium transition-colors cursor-pointer ${done ? 'line-through' : ''}`}
                style={{ color: done ? 'var(--ink-muted)' : 'var(--ink-primary)' }}
              >
                {task.title}
              </button>

              {task.status === 'doing' && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{ background: 'var(--accent-brass-soft)', color: 'var(--accent-brass-bright)' }}
                >
                  {t(lang, 'filterDoing')}
                </span>
              )}

              {subs.length > 0 && (
                <span
                  className="font-mono-num rounded-full border px-2 py-0.5 text-[10px]"
                  style={{
                    background: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  {doneSubs}/{subs.length}
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {task.priority > 0 && (
                <span className="font-mono-num inline-flex items-center gap-1 font-semibold" style={{ color: priorityColor(task.priority) }}>
                  <Flag className="h-3 w-3" /> P{task.priority}
                </span>
              )}
              {task.due && (
                <span
                  className="font-mono-num inline-flex items-center gap-1"
                  style={{
                    color: overdue
                      ? 'var(--accent-vermilion)'
                      : isToday
                        ? 'var(--accent-brass)'
                        : 'var(--ink-muted)',
                  }}
                >
                  <Calendar className="h-3 w-3" />
                  {overdue ? `${t(lang, 'dueOverdue')} · ${task.due}` : isToday ? t(lang, 'dueToday') : task.due}
                </span>
              )}
              {task.notes && !isNotesOpen && (
                <span className="max-w-xs truncate italic opacity-80">{task.notes}</span>
              )}
            </div>

            {/* Inline editor when expanded */}
            {isNotesOpen && (
              <div
                className="mt-3 space-y-2.5 rounded-xl border p-3 animate-fade-up"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <select
                    value={task.status}
                    onChange={(e) => updateTask(task.id, { status: e.target.value as Task['status'] })}
                    className="rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-brass)]"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <option value="todo">{lang === 'zh' ? '待办' : 'To Do'}</option>
                    <option value="doing">{t(lang, 'filterDoing')}</option>
                    <option value="done">{t(lang, 'filterDone')}</option>
                  </select>

                  <select
                    value={task.priority}
                    onChange={(e) => updateTask(task.id, { priority: Number(e.target.value) as Priority })}
                    className="rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-brass)]"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <option value={0}>{t(lang, 'priorityNone')}</option>
                    <option value={1}>P1 · {t(lang, 'priorityLow')}</option>
                    <option value={2}>P2 · {t(lang, 'priorityMed')}</option>
                    <option value={3}>P3 · {t(lang, 'priorityHigh')}</option>
                  </select>

                  <input
                    type="date"
                    value={task.due}
                    onChange={(e) => updateTask(task.id, { due: e.target.value })}
                    className="rounded-lg border px-2.5 py-1.5 font-mono-num text-xs outline-none focus:border-[var(--accent-brass)]"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--ink-primary)',
                    }}
                  />
                </div>
                <textarea
                  value={task.notes}
                  onChange={(e) => updateTask(task.id, { notes: e.target.value })}
                  rows={2}
                  placeholder={t(lang, 'notesPlaceholder')}
                  className="w-full resize-none rounded-lg border bg-transparent p-2 text-xs outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brass)]"
                  style={{ borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
                />
              </div>
            )}
          </div>

          {/* Hover actions (always visible on iPad touch) */}
          <div className="atelier-hover-reveal flex items-center gap-1">
            {depth < 2 && (
              <button
                onClick={() => {
                  setSubtaskDraftFor(subtaskDraftFor === task.id ? null : task.id);
                  setSubtaskTitle('');
                }}
                className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
                title={t(lang, 'addSubtask')}
              >
                <CornerDownRight className="h-3.5 w-3.5" />
              </button>
            )}
            {!done && (
              <button
                onClick={() => {
                  focusTaskNow(task.id);
                  setSurface('pomodoro');
                }}
                className="rounded-lg p-1.5 transition-colors hover:bg-[var(--accent-brass-soft)] cursor-pointer"
                style={{ color: 'var(--accent-brass)' }}
                title={t(lang, 'focusThis')}
              >
                <Play className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={() => deleteTask(task.id)}
              className="rounded-lg p-1.5 transition-colors hover:bg-[var(--accent-vermilion-soft)] cursor-pointer"
              style={{ color: 'var(--accent-vermilion)' }}
              title={t(lang, 'deleteTask')}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Inline subtask composer */}
        {subtaskDraftFor === task.id && (
          <div
            className="ml-8 mt-2 flex items-center gap-2 rounded-xl border px-3 py-1.5 animate-fade-up"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            <CornerDownRight className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
            <input
              autoFocus
              value={subtaskTitle}
              onChange={(e) => setSubtaskTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateSubtask(task.id);
                if (e.key === 'Escape') setSubtaskDraftFor(null);
              }}
              placeholder={t(lang, 'addSubtaskPlaceholder')}
              className="w-full bg-transparent text-xs outline-none placeholder:text-[var(--ink-muted)]"
              style={{ color: 'var(--ink-primary)' }}
            />
            <button
              onClick={() => handleCreateSubtask(task.id)}
              className="atelier-btn-primary rounded-md px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer"
            >
              +
            </button>
          </div>
        )}

        {/* Nested children */}
        {!isCollapsed && subs.length > 0 && (
          <div className="mt-2 space-y-2">
            {subs.filter((s) => matchesFilter(s) || !search.trim()).map((sub) => renderTaskRow(sub, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-10 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl" style={{ color: 'var(--ink-primary)' }}>
            {t(lang, 'tasksHeading')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {t(lang, 'tasksSub')}
          </p>
        </div>
        <span
          className="font-mono-num rounded-lg border px-2.5 py-1 text-[10.5px]"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-muted)',
          }}
        >
          {t(lang, 'keyboardHint')}
        </span>
      </div>

      {/* Task Composer */}
      <div
        className="atelier-card flex flex-wrap items-center gap-2 rounded-2xl p-2.5 transition-colors focus-within:border-[var(--border-strong)]"
        style={{ borderColor: 'var(--border-default)' }}
      >
        <div className="flex min-w-[220px] flex-1 items-center gap-2.5 px-2">
          <Plus className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-brass)' }} />
          <input
            ref={addInputRef}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreate();
              if (e.key === 'Escape') (e.target as HTMLInputElement).blur();
            }}
            placeholder={t(lang, 'addTaskPlaceholder')}
            className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
            style={{ color: 'var(--ink-primary)' }}
          />
        </div>

        <input
          type="date"
          value={newDue}
          onChange={(e) => setNewDue(e.target.value)}
          className="rounded-xl border px-2.5 py-1.5 font-mono-num text-xs outline-none focus:border-[var(--accent-brass)]"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-secondary)',
          }}
        />

        <select
          value={newPriority}
          onChange={(e) => setNewPriority(Number(e.target.value) as Priority)}
          className="rounded-xl border px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-brass)]"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-secondary)',
          }}
        >
          <option value={0}>P0</option>
          <option value={1}>P1 · {t(lang, 'priorityLow')}</option>
          <option value={2}>P2 · {t(lang, 'priorityMed')}</option>
          <option value={3}>P3 · {t(lang, 'priorityHigh')}</option>
        </select>

        <button
          onClick={handleCreate}
          className="atelier-btn-primary rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer"
        >
          {lang === 'zh' ? '添加' : 'Add'}
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', t(lang, 'filterAll')],
              ['today', t(lang, 'filterToday')],
              ['overdue', t(lang, 'filterOverdue')],
              ['doing', t(lang, 'filterDoing')],
              ['done', t(lang, 'filterDone')],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer"
              style={{
                background: filter === key ? 'var(--accent-brass-soft)' : 'transparent',
                color: filter === key ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                border: filter === key ? '1px solid var(--border-strong)' : '1px solid transparent',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
            <input
              type="checkbox"
              checked={hideDone}
              onChange={(e) => setHideDone(e.target.checked)}
              className="accent-[var(--accent-brass)]"
            />
            {t(lang, 'hideCompleted')}
          </label>

          <div
            className="flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition-colors focus-within:border-[var(--border-strong)]"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <Search className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'searchTasks')}
              className="w-36 bg-transparent text-xs outline-none placeholder:text-[var(--ink-muted)]"
              style={{ color: 'var(--ink-primary)' }}
            />
          </div>
        </div>
      </div>

      {/* Hierarchical Task List */}
      <div className="space-y-2.5">
        {roots.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed py-16 text-center"
            style={{ borderColor: 'var(--border-default)', background: 'var(--bg-subtle)' }}
          >
            <span className="text-xl opacity-45" style={{ color: 'var(--accent-brass)' }}>
              ✦
            </span>
            <p className="font-display text-sm italic" style={{ color: 'var(--ink-muted)' }}>
              {t(lang, 'tasksEmpty')}
            </p>
          </div>
        ) : (
          roots.map((task) => renderTaskRow(task, 0))
        )}
      </div>
    </div>
  );
}
