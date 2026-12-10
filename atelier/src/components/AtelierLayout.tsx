import {
  BookOpen,
  Calendar,
  CheckSquare,
  FileText,
  Globe,
  LayoutDashboard,
  Moon,
  PanelRight,
  Search,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Waves,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import type { SanctuaryScene, Surface } from '@/types';
import { formatMMSS } from '@/lib/pomodoro';
import { t } from '@/lib/i18n';
import { AnalogClock } from '@/components/AnalogClock';
import { MusicDeck } from '@/components/MusicDeck';
import { CompanionDrawer } from '@/components/CompanionDrawer';
import { OverviewSurface } from '@/components/surfaces/OverviewSurface';
import { TasksSurface } from '@/components/surfaces/TasksSurface';
import { CalendarSurface } from '@/components/surfaces/CalendarSurface';
import { PomodoroSurface } from '@/components/surfaces/PomodoroSurface';
import { MemoSurface } from '@/components/surfaces/MemoSurface';

const SCENE_PREVIEW: Record<SanctuaryScene, string> = {
  'claude-desk': '/assets/scenes/claude/library.jpg',
  'claude-reading': '/assets/scenes/reading-bg.webp',
  'whale-bedroom': '/assets/scenes/whale/bedroom.jpg',
};

export function AtelierLayout() {
  const {
    data,
    surface,
    setSurface,
    setMode,
    aiOpen,
    setAiOpen,
    setCmdOpen,
    setSettingsOpen,
    remainingMs,
    updateSettings,
    setSanctuaryScene,
  } = useWorkbench();

  const lang = data.settings.lang;
  const scene = data.settings.sanctuaryScene;
  const isWhale = scene === 'whale-bedroom';
  const openCount = data.tasks.filter((item) => item.status !== 'done' && item.status !== 'archived').length;

  const navItems: Array<{ id: Surface; label: string; icon: React.ReactNode; badge?: string }> = [
    { id: 'overview', label: t(lang, 'navOverview'), icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'tasks',
      label: t(lang, 'navTasks'),
      icon: <CheckSquare className="h-4 w-4" />,
      badge: openCount > 0 ? String(openCount) : undefined,
    },
    { id: 'calendar', label: t(lang, 'navCalendar'), icon: <Calendar className="h-4 w-4" /> },
    {
      id: 'pomodoro',
      label: t(lang, 'navPomodoro'),
      icon: <Timer className="h-4 w-4" />,
      badge: data.pomo.status === 'running' ? formatMMSS(remainingMs) : undefined,
    },
    { id: 'memo', label: t(lang, 'navMemo'), icon: <FileText className="h-4 w-4" /> },
  ];

  const roomLabel =
    scene === 'whale-bedroom'
      ? t(lang, 'sceneWhaleBedroom')
      : scene === 'claude-reading'
        ? t(lang, 'sceneClaudeReading')
        : t(lang, 'sceneClaudeDesk');

  const subtitle = isWhale
    ? lang === 'zh'
      ? '深海潮汐室'
      : 'Tide Observatory'
    : t(lang, 'appSubtitle');

  return (
    <div className="atelier-grain flex h-full w-full overflow-hidden">
      {/* Left Atelier Navigation Rail */}
      <aside
        className="relative z-10 hidden h-full w-[216px] shrink-0 flex-col justify-between gap-4 overflow-y-auto border-r px-3 py-4 md:flex xl:w-[248px] xl:px-3.5"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'inset -1px 0 0 var(--surface-highlight)',
          paddingTop: 'max(1rem, env(safe-area-inset-top))',
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        }}
      >
        <div className="space-y-5">
          {/* Brand Emblem + Live Horological Clock */}
          <div className="flex items-center justify-between px-1 pt-0.5">
            <div className="flex items-center gap-3">
              <AnalogClock size={38} className="shrink-0 drop-shadow-sm" />
              <div className="min-w-0">
                <div
                  className="font-display text-[19px] leading-tight tracking-tight"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {t(lang, 'appTitle')}
                </div>
                <div
                  className="mt-0.5 flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.2em]"
                  style={{ color: 'var(--accent-brass)' }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      background: isWhale ? 'var(--accent-lantern)' : 'var(--accent-brass)',
                      boxShadow: `0 0 8px ${isWhale ? 'var(--accent-lantern)' : 'var(--accent-glow)'}`,
                    }}
                  />
                  <span className="truncate">{subtitle}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Command Launcher Pill */}
          <button
            onClick={() => setCmdOpen(true)}
            className="group flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all hover:border-[var(--border-strong)] cursor-pointer"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-muted)',
              boxShadow: 'inset 0 1px 0 var(--surface-highlight)',
            }}
          >
            <span className="flex items-center gap-2 transition-colors group-hover:text-[var(--ink-secondary)]">
              <Search className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
              {t(lang, 'searchPlaceholder')}
            </span>
            <kbd
              className="rounded-md border px-1.5 py-0.5 font-mono-num text-[10px]"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-default)',
                color: 'var(--ink-secondary)',
              }}
            >
              {t(lang, 'shortcutHint')}
            </kbd>
          </button>

          {/* Primary Surface Nav */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = surface === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSurface(item.id)}
                  className="group relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all cursor-pointer"
                  style={{
                    background: active ? 'var(--accent-brass-soft)' : 'transparent',
                    color: active ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                    border: active ? '1px solid var(--border-default)' : '1px solid transparent',
                  }}
                >
                  {/* Architectural active left glow rail */}
                  <span
                    className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full transition-all duration-200"
                    style={{
                      background: active ? 'var(--accent-brass)' : 'transparent',
                      boxShadow: active ? '0 0 10px var(--accent-glow)' : 'none',
                      opacity: active ? 1 : 0,
                    }}
                  />
                  <span className="flex items-center gap-2.5">
                    <span
                      className="transition-colors"
                      style={{ color: active ? 'var(--accent-brass)' : 'var(--ink-muted)' }}
                    >
                      {item.icon}
                    </span>
                    <span className="transition-colors group-hover:text-[var(--ink-primary)]">
                      {item.label}
                    </span>
                  </span>
                  {item.badge && (
                    <span
                      className="font-mono-num rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        background: active ? 'var(--accent-brass)' : 'var(--bg-subtle)',
                        color: active ? 'var(--ink-on-accent)' : 'var(--ink-muted)',
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Dock: Living Sanctuary Room Portal + Lofi Deck */}
        <div className="space-y-2.5">
          <div
            className="overflow-hidden rounded-xl border transition-colors"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <button
              onClick={() => setMode('sanctuary')}
              className="group relative flex w-full items-center gap-3 p-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                <img
                  src={SCENE_PREVIEW[scene]}
                  alt={roomLabel}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span
                  className="absolute bottom-1 right-1 h-2 w-2 rounded-full ring-2 ring-black/60"
                  style={{
                    background: isWhale ? 'var(--accent-lantern)' : 'var(--accent-brass)',
                  }}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="flex items-center gap-1 text-xs font-semibold"
                  style={{ color: 'var(--accent-brass-bright)' }}
                >
                  {isWhale ? <Waves className="h-3 w-3 shrink-0" /> : <Sparkles className="h-3 w-3 shrink-0" />}
                  <span className="truncate">{roomLabel}</span>
                </div>
                <div className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '进入实景圣殿 ▸' : 'Step into Sanctuary ▸'}
                </div>
              </div>
            </button>

            {/* Instant Room Threshold Stepper */}
            <div
              className="grid grid-cols-3 border-t p-1 gap-1"
              style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}
            >
              {(
                [
                  ['claude-desk', lang === 'zh' ? '书桌' : 'Desk', <Sparkles key="d" className="h-2.5 w-2.5" />, '#e5aa3b'],
                  ['claude-reading', lang === 'zh' ? '书房' : 'Read', <BookOpen key="r" className="h-2.5 w-2.5" />, '#e5aa3b'],
                  ['whale-bedroom', lang === 'zh' ? '潮汐' : 'Tide', <Waves key="w" className="h-2.5 w-2.5" />, '#54c8ec'],
                ] as const
              ).map(([id, label, icon, swatch]) => {
                const active = scene === id;
                return (
                  <button
                    key={id}
                    onClick={() => setSanctuaryScene(id)}
                    className="flex items-center justify-center gap-1 rounded-lg py-1 text-[10px] font-medium transition-all cursor-pointer"
                    style={{
                      background: active ? 'var(--accent-brass-soft)' : 'transparent',
                      color: active ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
                      border: active ? '1px solid var(--border-default)' : '1px solid transparent',
                    }}
                    title={label}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ background: swatch, opacity: active ? 1 : 0.45 }}
                    />
                    <span className="hidden xl:inline">{icon}</span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <MusicDeck />
        </div>
      </aside>

      {/* Center Workspace Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Crisp Architectural Top Bar (solid surface avoids iPadOS Safari liquid-glass double blur) */}
        <header
          className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            paddingTop: 'env(safe-area-inset-top)',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          {/* Mobile Surface Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto md:hidden">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setSurface(item.id)}
                className="rounded-lg p-2 transition-colors cursor-pointer"
                style={{
                  background: surface === item.id ? 'var(--accent-brass-soft)' : 'transparent',
                  color: surface === item.id ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
                }}
                aria-label={item.label}
              >
                {item.icon}
              </button>
            ))}
          </div>

          {/* Live Pomodoro Ticker Pill (desktop left) */}
          <button
            onClick={() => setSurface('pomodoro')}
            className="group hidden items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs transition-all hover:border-[var(--border-strong)] md:inline-flex cursor-pointer"
            style={{
              background: 'var(--bg-surface)',
              borderColor: data.pomo.status === 'running' ? 'var(--border-strong)' : 'var(--border-subtle)',
              boxShadow: 'inset 0 1px 0 var(--surface-highlight)',
            }}
          >
            <span
              className={`h-2 w-2 rounded-full ${data.pomo.status === 'running' ? 'animate-pulse' : ''}`}
              style={{
                background:
                  data.pomo.status === 'running'
                    ? data.pomo.phase === 'focus'
                      ? 'var(--accent-brass)'
                      : 'var(--accent-sage)'
                    : 'var(--ink-muted)',
                boxShadow:
                  data.pomo.status === 'running'
                    ? `0 0 8px ${data.pomo.phase === 'focus' ? 'var(--accent-glow)' : 'var(--sage-glow)'}`
                    : 'none',
              }}
            />
            <span className="font-mono-num font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
              {formatMMSS(remainingMs)}
            </span>
            <span className="h-3 w-px" style={{ background: 'var(--border-subtle)' }} />
            <span className="text-[10.5px] font-medium uppercase tracking-[0.14em]" style={{ color: 'var(--ink-muted)' }}>
              {data.pomo.phase === 'focus' ? t(lang, 'phaseFocus') : t(lang, 'phaseShort')}
            </span>
          </button>

          {/* Right Action Controls */}
          <div className="ml-auto flex items-center gap-1.5">
            {/* Mode Segmented Toggle */}
            <div
              className="flex rounded-xl border p-0.5 text-xs"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                onClick={() => setMode('atelier')}
                className="rounded-lg px-2.5 py-1 font-medium cursor-pointer"
                style={{
                  background: 'var(--accent-brass-soft)',
                  color: 'var(--accent-brass-bright)',
                }}
              >
                {t(lang, 'modeAtelier')}
              </button>
              <button
                onClick={() => setMode('sanctuary')}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition-colors hover:text-[var(--ink-primary)] cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                {isWhale ? <Waves className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                {t(lang, 'modeSanctuary')}
              </button>
            </div>

            <button
              onClick={() => updateSettings({ lang: lang === 'en' ? 'zh' : 'en' })}
              className="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
              title="Switch language"
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="font-mono-num text-[11px]">{lang === 'en' ? 'EN' : '中'}</span>
            </button>

            <button
              onClick={() => updateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' })}
              className="rounded-xl border p-1.5 transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-brass)] cursor-pointer"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
              title="Toggle dark / light lighting"
            >
              {data.settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              onClick={() => setSettingsOpen(true)}
              className="rounded-xl border p-1.5 transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-brass)] cursor-pointer"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
              title={t(lang, 'settingsTitle')}
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              onClick={() => setAiOpen((v) => !v)}
              className="rounded-xl border p-1.5 transition-colors cursor-pointer"
              style={{
                background: aiOpen ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                borderColor: aiOpen ? 'var(--border-strong)' : 'var(--border-subtle)',
                color: aiOpen ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
              }}
              title="Toggle Companion AI"
            >
              <PanelRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Main Surface */}
        <main
          className="min-h-0 flex-1 overflow-y-auto px-4 pt-5 sm:px-6 lg:px-8 lg:pt-6"
          style={{
            paddingBottom: 'calc(1.75rem + env(safe-area-inset-bottom))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          {surface === 'overview' && <OverviewSurface />}
          {surface === 'tasks' && <TasksSurface />}
          {surface === 'calendar' && <CalendarSurface />}
          {surface === 'pomodoro' && <PomodoroSurface />}
          {surface === 'memo' && <MemoSurface />}
        </main>
      </div>

      {/* Right Companion Drawer */}
      <CompanionDrawer />
    </div>
  );
}
