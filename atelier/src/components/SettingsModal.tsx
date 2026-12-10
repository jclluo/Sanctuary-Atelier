import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Copy,
  Download,
  Globe,
  Lock,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  Waves,
  Wifi,
  X,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { DEFAULT_MODELS } from '@/lib/ai';
import { t } from '@/lib/i18n';

export function SettingsModal() {
  const {
    data,
    settingsOpen,
    setSettingsOpen,
    updateSettings,
    ollamaOnline,
    ollamaModels,
    exportBackupJson,
    importBackupJson,
    loadDemoData,
    clearWorkspaceData,
    pushToast,
  } = useWorkbench();

  const fileRef = useRef<HTMLInputElement>(null);
  const [netInfo, setNetInfo] = useState<{ lanEnabled: boolean; port: number; urls: string[] } | null>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    let active = true;
    void fetch('/api/network-info', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { lanEnabled?: boolean; port?: number; urls?: string[] } | null) => {
        if (!active || !json) return;
        setNetInfo({
          lanEnabled: Boolean(json.lanEnabled),
          port: typeof json.port === 'number' ? json.port : 5173,
          urls: Array.isArray(json.urls) ? json.urls : [],
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [settingsOpen]);

  if (!settingsOpen) return null;

  const s = data.settings;
  const lang = s.lang;
  const activePalette = s.sanctuaryScene === 'whale-bedroom' ? 'whale' : 'claude';

  const activeThemeName =
    activePalette === 'whale'
      ? s.theme === 'dark'
        ? t(lang, 'themeWhaleDark')
        : t(lang, 'themeWhaleLight')
      : s.theme === 'dark'
        ? t(lang, 'themeDark')
        : t(lang, 'themeLight');

  const modelOptions = Array.from(
    new Set([...DEFAULT_MODELS.map((m) => m.id), ...ollamaModels, s.aiModel]),
  );

  const toggleNotifications = async () => {
    if (!s.notificationsEnabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      updateSettings({ notificationsEnabled: perm === 'granted' });
    } else {
      updateSettings({ notificationsEnabled: !s.notificationsEnabled });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-modal="true"
        className="w-full max-w-xl overflow-hidden rounded-2xl border animate-fade-up"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-default)',
          boxShadow: 'var(--shadow-float)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="font-display text-xl" style={{ color: 'var(--ink-primary)' }}>
              {t(lang, 'settingsTitle')}
            </h2>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {activeThemeName}
            </p>
          </div>
          <button
            onClick={() => setSettingsOpen(false)}
            className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[76vh] space-y-6 overflow-y-auto px-6 py-5 text-sm">
          {/* Room Atmosphere (Palette) — 2 visual specimen cards */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <label className="atelier-eyebrow" style={{ color: 'var(--ink-muted)' }}>
                {t(lang, 'paletteLabel')}
              </label>
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? '随所在房间自动切换' : 'Follows your active room'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(
                [
                  {
                    id: 'claude' as const,
                    title: t(lang, 'paletteClaude'),
                    desc:
                      s.theme === 'dark'
                        ? t(lang, 'themeDark')
                        : t(lang, 'themeLight'),
                    icon: <Sparkles className="h-3.5 w-3.5" />,
                    swatches:
                      s.theme === 'dark'
                        ? ['#0a090b', '#e5aa3b', '#ee6f5a']
                        : ['#f1eee7', '#8a5508', '#b33020'],
                  },
                  {
                    id: 'whale' as const,
                    title: t(lang, 'paletteWhale'),
                    desc:
                      s.theme === 'dark'
                        ? t(lang, 'themeWhaleDark')
                        : t(lang, 'themeWhaleLight'),
                    icon: <Waves className="h-3.5 w-3.5" />,
                    swatches:
                      s.theme === 'dark'
                        ? ['#050b13', '#54c8ec', '#f0a04b']
                        : ['#ebf1f6', '#086588', '#9d4f06'],
                  },
                ] as const
              ).map((p) => {
                const selected = activePalette === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => updateSettings({ palette: p.id })}
                    className="group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all cursor-pointer"
                    style={{
                      background: selected ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                      borderColor: selected ? 'var(--border-strong)' : 'var(--border-subtle)',
                      boxShadow: selected ? 'inset 0 1px 0 var(--surface-highlight)' : 'none',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="flex items-center gap-1.5 text-xs font-semibold"
                        style={{ color: selected ? 'var(--accent-brass-bright)' : 'var(--ink-primary)' }}
                      >
                        <span style={{ color: selected ? 'var(--accent-brass)' : 'var(--ink-muted)' }}>
                          {p.icon}
                        </span>
                        {p.title}
                      </span>
                      <span className="flex items-center gap-1" aria-hidden="true">
                        {p.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-3 w-3 rounded-full border"
                            style={{ background: hex, borderColor: 'var(--border-default)' }}
                          />
                        ))}
                      </span>
                    </div>
                    <div className="mt-2 font-display text-xs italic" style={{ color: 'var(--ink-secondary)' }}>
                      {p.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lighting (Dark / Light) & Language */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="atelier-eyebrow mb-2 block" style={{ color: 'var(--ink-muted)' }}>
                {t(lang, 'themeLabel')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['dark', 'light'] as const).map((th) => (
                  <button
                    key={th}
                    onClick={() => updateSettings({ theme: th })}
                    className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer"
                    style={{
                      background: s.theme === th ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                      borderColor: s.theme === th ? 'var(--border-strong)' : 'var(--border-subtle)',
                      color: s.theme === th ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                    }}
                  >
                    {th === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                    <span>
                      {th === 'dark'
                        ? lang === 'zh'
                          ? '暗夜'
                          : 'Dark'
                        : lang === 'zh'
                          ? '日间'
                          : 'Light'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="atelier-eyebrow mb-2 block" style={{ color: 'var(--ink-muted)' }}>
                {t(lang, 'langLabel')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['en', 'zh'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => updateSettings({ lang: l })}
                    className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer"
                    style={{
                      background: s.lang === l ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                      borderColor: s.lang === l ? 'var(--border-strong)' : 'var(--border-subtle)',
                      color: s.lang === l ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                    }}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>{l === 'en' ? 'English' : '中文'}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Local AI / Ollama */}
          <div
            className="space-y-3 rounded-xl border p-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <span className="atelier-eyebrow" style={{ color: 'var(--ink-secondary)' }}>
                Local Ollama AI
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  background: ollamaOnline ? 'var(--accent-sage-soft)' : 'var(--accent-brass-soft)',
                  color: ollamaOnline ? 'var(--accent-sage)' : 'var(--accent-brass)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: ollamaOnline ? 'var(--accent-sage)' : 'var(--accent-brass)' }}
                />
                {ollamaOnline ? t(lang, 'aiOllamaOnline') : t(lang, 'aiOllamaOffline')}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {t(lang, 'ollamaEndpoint')}
                </label>
                <input
                  value={s.ollamaUrl}
                  onChange={(e) => updateSettings({ ollamaUrl: e.target.value })}
                  className="w-full rounded-lg border bg-transparent px-3 py-1.5 font-mono-num text-xs outline-none focus:border-[var(--accent-brass)]"
                  style={{ borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {t(lang, 'aiModelLabel')}
                </label>
                <select
                  value={s.aiModel}
                  onChange={(e) => updateSettings({ aiModel: e.target.value })}
                  className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-brass)]"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {modelOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between pt-1 text-xs">
              <span style={{ color: 'var(--ink-secondary)' }}>
                {t(lang, 'aiAutoApply')} ({lang === 'zh' ? '关闭时先展示确认卡片' : 'off = show confirmable diff cards'})
              </span>
              <input
                type="checkbox"
                checked={s.aiAutoApply}
                onChange={(e) => updateSettings({ aiAutoApply: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent-brass)]"
              />
            </label>
          </div>

          {/* Audio, Notifications & Focus Lock */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              onClick={() => updateSettings({ soundEnabled: !s.soundEnabled })}
              className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              style={{
                background: 'var(--bg-surface)',
                borderColor: s.soundEnabled ? 'var(--border-strong)' : 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <span className="flex items-center gap-2">
                <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
                {t(lang, 'soundChime')}
              </span>
              <span className="font-mono-num text-[11px] font-semibold" style={{ color: s.soundEnabled ? 'var(--accent-sage)' : 'var(--ink-muted)' }}>
                {s.soundEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              onClick={() => void toggleNotifications()}
              className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              style={{
                background: 'var(--bg-surface)',
                borderColor: s.notificationsEnabled ? 'var(--border-strong)' : 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <span className="flex items-center gap-2">
                <Bell className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
                {t(lang, 'desktopNotif')}
              </span>
              <span className="font-mono-num text-[11px] font-semibold" style={{ color: s.notificationsEnabled ? 'var(--accent-sage)' : 'var(--ink-muted)' }}>
                {s.notificationsEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              onClick={() => updateSettings({ focusLock: !s.focusLock })}
              className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs transition-colors hover:border-[var(--border-strong)] sm:col-span-2 cursor-pointer"
              style={{
                background: s.focusLock ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                borderColor: s.focusLock ? 'var(--border-strong)' : 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <span className="flex items-center gap-2 text-left">
                <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-brass)' }} />
                <span>
                  <span className="font-medium">{t(lang, 'focusLockLabel')}</span>
                  <span className="ml-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {t(lang, 'focusLockSub')}
                  </span>
                </span>
              </span>
              <span className="font-mono-num ml-2 shrink-0 text-[11px] font-semibold" style={{ color: s.focusLock ? 'var(--accent-brass-bright)' : 'var(--ink-muted)' }}>
                {s.focusLock ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Character Auto-Roam (5–10 min default interval) */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:col-span-2"
              style={{
                background: 'var(--bg-surface)',
                borderColor: s.autoRoamEnabled ? 'var(--border-strong)' : 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <button
                type="button"
                onClick={() => updateSettings({ autoRoamEnabled: !s.autoRoamEnabled })}
                className="flex flex-1 items-center gap-2 text-left cursor-pointer"
              >
                <Waves className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-brass)' }} />
                <span>
                  <span className="font-medium">{t(lang, 'autoRoamLabel')}</span>
                  <span className="ml-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {t(lang, 'autoRoamSub', {
                      min: s.autoRoamMinMinutes,
                      max: s.autoRoamMaxMinutes,
                    })}
                  </span>
                </span>
              </button>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={s.autoRoamMinMinutes}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(60, Number(e.target.value) || 5));
                    updateSettings({
                      autoRoamMinMinutes: v,
                      autoRoamMaxMinutes: Math.max(v, s.autoRoamMaxMinutes),
                    });
                  }}
                  aria-label="Min roam minutes"
                  className="w-11 rounded-lg border bg-transparent px-1.5 py-0.5 text-center font-mono-num text-xs outline-none focus:border-[var(--accent-brass)]"
                  style={{ borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
                />
                <span style={{ color: 'var(--ink-muted)' }}>–</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={s.autoRoamMaxMinutes}
                  onChange={(e) => {
                    const v = Math.max(s.autoRoamMinMinutes, Math.min(120, Number(e.target.value) || 10));
                    updateSettings({ autoRoamMaxMinutes: v });
                  }}
                  aria-label="Max roam minutes"
                  className="w-11 rounded-lg border bg-transparent px-1.5 py-0.5 text-center font-mono-num text-xs outline-none focus:border-[var(--accent-brass)]"
                  style={{ borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
                />
                <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>m</span>
                <button
                  type="button"
                  onClick={() => updateSettings({ autoRoamEnabled: !s.autoRoamEnabled })}
                  className="font-mono-num ml-1 rounded-md px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer"
                  style={{
                    background: s.autoRoamEnabled ? 'var(--accent-sage-soft)' : 'var(--bg-subtle)',
                    color: s.autoRoamEnabled ? 'var(--accent-sage)' : 'var(--ink-muted)',
                  }}
                >
                  {s.autoRoamEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>

          {/* Network & iPad Access */}
          <div
            className="space-y-2.5 rounded-xl border p-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="atelier-eyebrow flex items-center gap-1.5" style={{ color: 'var(--ink-secondary)' }}>
                <Wifi className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
                {t(lang, 'lanSectionTitle')}
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  background: netInfo?.lanEnabled ? 'var(--accent-sage-soft)' : 'var(--bg-subtle)',
                  color: netInfo?.lanEnabled ? 'var(--accent-sage)' : 'var(--ink-muted)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: netInfo?.lanEnabled ? 'var(--accent-sage)' : 'var(--ink-muted)' }}
                />
                {netInfo?.lanEnabled ? t(lang, 'lanActiveBadge') : t(lang, 'lanLocalOnlyBadge')}
              </span>
            </div>

            {netInfo?.lanEnabled ? (
              <div className="space-y-2">
                {netInfo.urls.length > 0 ? (
                  <div className="space-y-1.5">
                    {netInfo.urls.map((url) => (
                      <div
                        key={url}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}
                      >
                        <span className="font-mono-num truncate text-xs font-medium" style={{ color: 'var(--accent-brass-bright)' }}>
                          {url}
                        </span>
                        <button
                          onClick={() => {
                            if (navigator.clipboard?.writeText) {
                              void navigator.clipboard.writeText(url);
                            } else {
                              const ta = document.createElement('textarea');
                              ta.value = url;
                              ta.style.position = 'fixed';
                              ta.style.opacity = '0';
                              document.body.appendChild(ta);
                              ta.select();
                              try { document.execCommand('copy'); } catch { /* ignore */ }
                              document.body.removeChild(ta);
                            }
                            pushToast(lang === 'zh' ? `已复制 ${url}` : `Copied ${url}`, 'ok');
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          <Copy className="h-3 w-3" />
                          {lang === 'zh' ? '复制' : 'Copy'}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh'
                    ? '在同 Wi-Fi 的 iPad Safari 打开上方地址，点「分享 → 添加到主屏幕」即可像独立 App 一样全屏运行。'
                    : 'Open the URL above in Safari on your iPad (same Wi-Fi), then tap Share → Add to Home Screen for a standalone fullscreen app.'}
                </p>
              </div>
            ) : (
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh'
                  ? '右键任务栏托盘的 Atelier 图标勾选「Allow LAN Access」，或运行 pnpm dev:lan 开启局域网同步访问。'
                  : 'Right-click the Atelier tray icon and enable "Allow LAN Access", or run pnpm dev:lan to connect from your iPad on the same Wi-Fi.'}
              </p>
            )}
          </div>

          {/* Backup & Portability */}
          <div className="space-y-3">
            <div className="atelier-eyebrow" style={{ color: 'var(--ink-muted)' }}>
              {t(lang, 'backupTitle')}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={exportBackupJson}
                className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
                {t(lang, 'exportJson')}
              </button>

              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
              >
                <Upload className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
                {t(lang, 'importJson')}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (importBackupJson(String(reader.result))) setSettingsOpen(false);
                  };
                  reader.readAsText(file, 'utf-8');
                  e.target.value = '';
                }}
              />

              <button
                onClick={() => {
                  loadDemoData();
                  setSettingsOpen(false);
                }}
                className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t(lang, 'loadDemo')}
              </button>

              <button
                onClick={() => {
                  clearWorkspaceData();
                  setSettingsOpen(false);
                }}
                className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors hover:border-[var(--accent-vermilion)] cursor-pointer"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--accent-vermilion)' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t(lang, 'clearAll')}
              </button>
            </div>
            <p className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              <RotateCcw className="h-3 w-3 shrink-0" />
              {lang === 'zh'
                ? '所有数据实时保存在浏览器本地，可随时导出 JSON 备份迁移。'
                : 'Stored locally in your browser with schema v2; export JSON anytime for backup or migration.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
