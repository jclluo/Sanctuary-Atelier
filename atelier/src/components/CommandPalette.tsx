import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  Download,
  FileText,
  Globe,
  LayoutDashboard,
  Moon,
  Music,
  Play,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Users,
  Waves,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { t } from '@/lib/i18n';

interface CmdItem {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette() {
  const {
    data,
    cmdOpen,
    setCmdOpen,
    mode,
    setMode,
    setSurface,
    setSettingsOpen,
    startOrResumePomo,
    pausePomo,
    musicToggle,
    updateSettings,
    setCompanion,
    setSanctuaryScene,
    exportBackupJson,
    addTask,
    pushToast,
  } = useWorkbench();

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const lang = data.settings.lang;
  const activePalette = data.settings.sanctuaryScene === 'whale-bedroom' ? 'whale' : 'claude';

  useEffect(() => {
    if (cmdOpen) {
      setQuery('');
      setSelected(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [cmdOpen]);

  const items = useMemo<CmdItem[]>(() => {
    const isZh = lang === 'zh';
    const nextLightName =
      activePalette === 'whale'
        ? data.settings.theme === 'dark'
          ? t(lang, 'themeWhaleLight')
          : t(lang, 'themeWhaleDark')
        : data.settings.theme === 'dark'
          ? t(lang, 'themeLight')
          : t(lang, 'themeDark');

    const base: CmdItem[] = [
      {
        id: 'mode',
        label:
          mode === 'atelier'
            ? isZh
              ? '切换到实景圣殿模式（Living Sanctuary）'
              : 'Enter Living Sanctuary Mode'
            : isZh
              ? '返回书斋模式（Atelier）'
              : 'Return to Atelier Mode',
        hint: 'Ctrl+Shift+S',
        icon: <Sparkles className="h-4 w-4" />,
        run: () => setMode(mode === 'atelier' ? 'sanctuary' : 'atelier'),
      },
      {
        id: 'room-palette',
        label:
          activePalette === 'claude'
            ? isZh
              ? '步入潮汐卧室（切换深海冰川配色）'
              : 'Walk to Tide Room (Whale Palette)'
            : isZh
              ? '回到 Claude 的书桌（切换曜石黄铜配色）'
              : "Walk to Claude's Library (Claude Palette)",
        hint: activePalette === 'claude' ? 'Whale' : 'Claude',
        icon: activePalette === 'claude' ? <Waves className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />,
        run: () => setSanctuaryScene(activePalette === 'claude' ? 'whale-bedroom' : 'claude-desk'),
      },
      {
        id: 'theme',
        label: isZh
          ? `切换光线：${nextLightName}`
          : `Switch Lighting to ${nextLightName}`,
        hint: data.settings.theme === 'dark' ? 'Light' : 'Dark',
        icon: data.settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        run: () => updateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' }),
      },
      {
        id: 'overview',
        label: isZh ? '前往：总览工作室' : 'Go to Studio Overview',
        icon: <LayoutDashboard className="h-4 w-4" />,
        run: () => {
          setMode('atelier');
          setSurface('overview');
        },
      },
      {
        id: 'tasks',
        label: isZh ? '前往：待办树' : 'Go to Tasks Tree',
        icon: <CheckSquare className="h-4 w-4" />,
        run: () => {
          setMode('atelier');
          setSurface('tasks');
        },
      },
      {
        id: 'calendar',
        label: isZh ? '前往：日历（月/周/日）' : 'Go to Calendar (Month / Week / Day)',
        icon: <Calendar className="h-4 w-4" />,
        run: () => {
          setMode('atelier');
          setSurface('calendar');
        },
      },
      {
        id: 'pomodoro',
        label: isZh ? '前往：专注番茄钟' : 'Go to Focus Chronograph',
        icon: <Timer className="h-4 w-4" />,
        run: () => {
          setMode('atelier');
          setSurface('pomodoro');
        },
      },
      {
        id: 'memo',
        label: isZh ? '前往：手账备忘录' : 'Go to Archival Memo',
        icon: <FileText className="h-4 w-4" />,
        run: () => {
          setMode('atelier');
          setSurface('memo');
        },
      },
      {
        id: 'pomo-toggle',
        label:
          data.pomo.status === 'running'
            ? isZh
              ? '暂停当前专注计时'
              : 'Pause active Pomodoro'
            : isZh
              ? '开始 / 继续专注计时'
              : 'Start / Resume Pomodoro',
        icon: <Play className="h-4 w-4" />,
        run: () => (data.pomo.status === 'running' ? pausePomo() : startOrResumePomo()),
      },
      {
        id: 'music',
        label: isZh ? '播放 / 暂停 Lofi 背景音乐' : 'Play / Pause Lofi Music',
        icon: <Music className="h-4 w-4" />,
        run: musicToggle,
      },
      {
        id: 'companion',
        label:
          data.settings.companion === 'claude'
            ? isZh
              ? '切换 AI 伙伴为 DeepSeek（深海档案馆员）'
              : 'Switch Companion to DeepSeek'
            : isZh
              ? '切换 AI 伙伴为 Claude（古典图书馆员）'
              : 'Switch Companion to Claude',
        icon: <Users className="h-4 w-4" />,
        run: () => setCompanion(data.settings.companion === 'claude' ? 'deepseek' : 'claude'),
      },
      {
        id: 'lang',
        label: isZh ? 'Switch Language to English' : '切换界面语言为中文',
        icon: <Globe className="h-4 w-4" />,
        run: () => updateSettings({ lang: lang === 'en' ? 'zh' : 'en' }),
      },
      {
        id: 'export',
        label: isZh ? '导出工作台 JSON 备份' : 'Export JSON Backup',
        icon: <Download className="h-4 w-4" />,
        run: exportBackupJson,
      },
      {
        id: 'settings',
        label: isZh ? '打开设置与数据管理' : 'Open Settings & Backup',
        icon: <Settings className="h-4 w-4" />,
        run: () => setSettingsOpen(true),
      },
    ];

    const q = query.trim().toLowerCase();
    const filtered = q ? base.filter((item) => item.label.toLowerCase().includes(q)) : base;
    if (q) {
      filtered.unshift({
        id: 'quick-add-task',
        label: isZh ? `快速创建待办：「${query.trim()}」` : `Create task: "${query.trim()}"`,
        hint: 'Enter',
        icon: <Plus className="h-4 w-4" />,
        run: () => {
          addTask({ title: query.trim(), priority: 1 });
          pushToast(isZh ? `已添加待办「${query.trim()}」` : `Added task "${query.trim()}"`, 'ok');
        },
      });
    }
    return filtered;
  }, [
    activePalette,
    addTask,
    data.pomo.status,
    data.settings.companion,
    data.settings.theme,
    exportBackupJson,
    lang,
    mode,
    musicToggle,
    pausePomo,
    pushToast,
    query,
    setCompanion,
    setMode,
    setSanctuaryScene,
    setSettingsOpen,
    setSurface,
    startOrResumePomo,
    updateSettings,
  ]);

  if (!cmdOpen) return null;

  const exec = (item: CmdItem) => {
    item.run();
    setCmdOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-[13vh] backdrop-blur-md"
      onClick={() => setCmdOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-modal="true"
        className="w-full max-w-lg overflow-hidden rounded-2xl border animate-fade-up"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-default)',
          boxShadow: 'var(--shadow-float)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 border-b px-4 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-brass)' }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setCmdOpen(false);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelected((s) => Math.min(items.length - 1, s + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelected((s) => Math.max(0, s - 1));
              } else if (e.key === 'Enter' && items[selected]) {
                e.preventDefault();
                exec(items[selected]);
              }
            }}
            placeholder={
              lang === 'zh'
                ? '输入命令、切换房间与主题，或直接创建待办…'
                : 'Type a command, switch rooms, or craft a new task…'
            }
            className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
            style={{ color: 'var(--ink-primary)' }}
          />
          <kbd
            className="rounded-md border px-1.5 py-0.5 font-mono-num text-[10px]"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--ink-muted)',
            }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.map((item, i) => {
            const active = i === selected;
            return (
              <button
                key={item.id}
                onMouseEnter={() => setSelected(i)}
                onClick={() => exec(item)}
                className="relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13.5px] transition-colors cursor-pointer"
                style={{
                  background: active ? 'var(--accent-brass-soft)' : 'transparent',
                  color: active ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                }}
              >
                <span
                  className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full transition-opacity"
                  style={{
                    background: 'var(--accent-brass)',
                    opacity: active ? 1 : 0,
                  }}
                />
                <span className="flex items-center gap-3">
                  <span style={{ color: active ? 'var(--accent-brass)' : 'var(--ink-muted)' }}>
                    {item.icon}
                  </span>
                  <span className={active ? 'font-medium' : ''}>{item.label}</span>
                </span>
                {item.hint && (
                  <kbd
                    className="rounded-md border px-1.5 py-0.5 font-mono-num text-[10px]"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    {item.hint}
                  </kbd>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
