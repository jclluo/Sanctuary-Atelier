import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Moon,
  Plug,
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
import { API_PRESETS, DEFAULT_MODELS, getSuggestedApiModels } from '@/lib/ai';
import { t } from '@/lib/i18n';
import type { AIProvider } from '@/types';

export function SettingsModal() {
  const {
    data,
    settingsOpen,
    setSettingsOpen,
    updateSettings,
    ollamaOnline,
    ollamaModels,
    aiApiKeyConfigured,
    saveAiApiKey,
    testAI,
    exportBackupJson,
    importBackupJson,
    loadDemoData,
    clearWorkspaceData,
    pushToast,
  } = useWorkbench();

  const fileRef = useRef<HTMLInputElement>(null);
  const [netInfo, setNetInfo] = useState<{ lanEnabled: boolean; port: number; urls: string[] } | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [savingApiKey, setSavingApiKey] = useState(false);
  const [testingAI, setTestingAI] = useState(false);
  const [testNote, setTestNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [fetchedApiModels, setFetchedApiModels] = useState<string[]>([]);

  useEffect(() => {
    if (!settingsOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', close);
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
      window.removeEventListener('keydown', close);
      active = false;
    };
  }, [settingsOpen, setSettingsOpen]);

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
    new Set([...DEFAULT_MODELS.map((m) => m.id), ...ollamaModels, s.aiModel].filter((m) => m.trim().length > 0)),
  );

  const apiModelSuggestions =
    s.aiProvider === 'ollama'
      ? []
      : Array.from(
          new Set([
            ...getSuggestedApiModels(s.aiProvider, s.aiApiBaseUrl),
            ...fetchedApiModels,
            ...(s.aiApiModel.trim() ? [s.aiApiModel.trim()] : []),
          ]),
        );

  const handleSelectProvider = (next: AIProvider) => {
    setTestNote(null);
    setFetchedApiModels([]);
    if (next === 'ollama') {
      updateSettings({ aiProvider: 'ollama' });
      return;
    }
    const preset = API_PRESETS.find((p) => p.provider === next);
    const shouldReplaceDefaults =
      s.aiProvider === 'ollama' ||
      API_PRESETS.some((p) => p.baseUrl === s.aiApiBaseUrl && p.provider !== next);
    updateSettings({
      aiProvider: next,
      ...(preset && shouldReplaceDefaults
        ? { aiApiBaseUrl: preset.baseUrl, aiApiModel: preset.model }
        : {}),
    });
  };

  const handleSaveApiKey = async () => {
    const trimmed = apiKeyDraft.trim();
    if (!trimmed) return;
    setSavingApiKey(true);
    const res = await saveAiApiKey(trimmed);
    setSavingApiKey(false);
    if (res.ok) {
      setApiKeyDraft('');
      setShowApiKey(false);
      pushToast(lang === 'zh' ? 'API Key 已保存在本地服务端' : 'API key saved on local server', 'ok');
    } else {
      pushToast(res.error || (lang === 'zh' ? '保存 API Key 失败' : 'Failed to save API key'), 'warn');
    }
  };

  const handleClearApiKey = async () => {
    setSavingApiKey(true);
    const res = await saveAiApiKey('');
    setSavingApiKey(false);
    if (res.ok) {
      setApiKeyDraft('');
      pushToast(lang === 'zh' ? '已清除服务端 API Key' : 'Cleared server API key', 'info');
    } else {
      pushToast(res.error || (lang === 'zh' ? '清除 API Key 失败' : 'Failed to clear API key'), 'warn');
    }
  };

  const handleTestConnection = async () => {
    setTestingAI(true);
    setTestNote(null);
    const res = await testAI(apiKeyDraft.trim() || undefined);
    setTestingAI(false);
    if (res.online) {
      if (s.aiProvider !== 'ollama' && res.models && res.models.length > 0) {
        setFetchedApiModels(res.models);
      }
      const countText =
        res.models && res.models.length > 0
          ? lang === 'zh'
            ? `连接成功 · 发现 ${res.models.length} 个模型`
            : `Connected · ${res.models.length} models found`
          : lang === 'zh'
            ? '连接成功'
            : 'Connected';
      setTestNote({ ok: true, text: countText });
    } else {
      setTestNote({
        ok: false,
        text: res.error || (lang === 'zh' ? '无法连接，请检查配置' : 'Connection failed'),
      });
    }
  };

  const aiStatusLabel =
    s.aiProvider === 'ollama'
      ? ollamaOnline
        ? t(lang, 'aiOllamaOnline')
        : t(lang, 'aiOllamaOffline')
      : aiApiKeyConfigured
        ? ollamaOnline
          ? t(lang, 'aiApiReady')
          : lang === 'zh'
            ? 'API 未连通'
            : 'API offline'
        : t(lang, 'aiApiKeyMissing');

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

          {/* AI Backend (Local Ollama or Remote API) */}
          <div
            className="space-y-3 rounded-xl border p-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="atelier-eyebrow" style={{ color: 'var(--ink-secondary)' }}>
                {t(lang, 'aiSectionTitle')}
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
                {aiStatusLabel}
              </span>
            </div>

            {/* Provider Mode Selector */}
            <div>
              <label className="mb-1.5 block text-xs" style={{ color: 'var(--ink-muted)' }}>
                {t(lang, 'aiProviderLabel')}
              </label>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {(
                  [
                    ['ollama', lang === 'zh' ? '本地 Ollama' : 'Local Ollama'],
                    ['openai', 'OpenAI / Compat'],
                    ['anthropic', 'Anthropic'],
                    ['gemini', 'Gemini'],
                  ] as const
                ).map(([pid, label]) => {
                  const active = s.aiProvider === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => handleSelectProvider(pid)}
                      className="rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all cursor-pointer"
                      style={{
                        background: active ? 'var(--accent-brass-soft)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent-brass)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {s.aiProvider === 'ollama' ? (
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
                    {modelOptions.length === 0 ? (
                      <option value="">
                        {lang === 'zh' ? '自动选择首个 Ollama 模型' : 'Auto-select first Ollama model'}
                      </option>
                    ) : (
                      modelOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* One-click Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {lang === 'zh' ? '快捷预设：' : 'Presets:'}
                  </span>
                  {API_PRESETS.map((preset) => {
                    const matched =
                      s.aiProvider === preset.provider &&
                      s.aiApiBaseUrl.trim().replace(/\/+$/, '') === preset.baseUrl;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setTestNote(null);
                          setFetchedApiModels([]);
                          updateSettings({
                            aiProvider: preset.provider,
                            aiApiBaseUrl: preset.baseUrl,
                            aiApiModel: preset.model,
                          });
                        }}
                        className="rounded-md border px-2 py-0.5 text-[11px] transition-colors hover:border-[var(--accent-brass)] cursor-pointer"
                        style={{
                          background: matched ? 'var(--accent-brass-soft)' : 'var(--bg-elevated)',
                          borderColor: matched ? 'var(--accent-brass)' : 'var(--border-subtle)',
                          color: matched ? 'var(--accent-brass-bright)' : 'var(--ink-secondary)',
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {t(lang, 'aiApiBaseUrl')}
                    </label>
                    <input
                      value={s.aiApiBaseUrl}
                      onChange={(e) => updateSettings({ aiApiBaseUrl: e.target.value })}
                      placeholder="https://api.openai.com/v1"
                      className="w-full rounded-lg border bg-transparent px-3 py-1.5 font-mono-num text-xs outline-none focus:border-[var(--accent-brass)]"
                      style={{ borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {t(lang, 'aiApiModel')}
                    </label>
                    <input
                      list="atelier-api-models"
                      value={s.aiApiModel}
                      onChange={(e) => updateSettings({ aiApiModel: e.target.value })}
                      placeholder="gpt-4o-mini / deepseek-chat / gemini-2.5-flash"
                      className="w-full rounded-lg border bg-transparent px-3 py-1.5 font-mono-num text-xs outline-none focus:border-[var(--accent-brass)]"
                      style={{ borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
                    />
                    <datalist id="atelier-api-models">
                      {apiModelSuggestions.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {t(lang, 'aiApiKey')}
                    </label>
                    {aiApiKeyConfigured && (
                      <span className="text-[10.5px] font-medium" style={{ color: 'var(--accent-sage)' }}>
                        {lang === 'zh' ? '已保存在本地服务端' : 'Stored on server'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showApiKey ? 'text' : 'password'}
                        value={apiKeyDraft}
                        onChange={(e) => setApiKeyDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && apiKeyDraft.trim()) {
                            e.preventDefault();
                            void handleSaveApiKey();
                          }
                        }}
                        placeholder={
                          aiApiKeyConfigured
                            ? lang === 'zh'
                              ? '••••••••（输入新密钥并保存可覆盖）'
                              : '•••••••• (enter new key to replace)'
                            : s.aiProvider === 'anthropic'
                              ? 'sk-ant-...'
                              : s.aiProvider === 'gemini'
                                ? 'AIza...'
                                : 'sk-...'
                        }
                        autoComplete="off"
                        spellCheck={false}
                        className="w-full rounded-lg border bg-transparent py-1.5 pl-3 pr-9 font-mono-num text-xs outline-none focus:border-[var(--accent-brass)]"
                        style={{ borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                        style={{ color: 'var(--ink-muted)' }}
                        aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                      >
                        {showApiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={savingApiKey || !apiKeyDraft.trim()}
                      onClick={() => void handleSaveApiKey()}
                      className="shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-[var(--accent-brass)] disabled:opacity-50 cursor-pointer"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {lang === 'zh' ? '保存' : 'Save'}
                    </button>
                    {aiApiKeyConfigured && (
                      <button
                        type="button"
                        disabled={savingApiKey}
                        onClick={() => void handleClearApiKey()}
                        className="shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-[var(--accent-vermilion)] disabled:opacity-50 cursor-pointer"
                        style={{
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        {lang === 'zh' ? '清除' : 'Clear'}
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                    {lang === 'zh'
                      ? '密钥仅保存在本机 data/secrets.json（或环境变量），不会写入 workbench.json 或返回给局域网设备。'
                      : 'Stored server-side in data/secrets.json (or env vars); never written to workbench.json or returned over GET.'}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                disabled={testingAI}
                onClick={() => void handleTestConnection()}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-[var(--accent-brass)] disabled:opacity-60 cursor-pointer"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--ink-primary)',
                }}
              >
                <Plug className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
                <span>{testingAI ? t(lang, 'aiTesting') : t(lang, 'aiTestConnection')}</span>
              </button>
              {testNote && (
                <span
                  className="text-[11px] font-medium"
                  style={{ color: testNote.ok ? 'var(--accent-sage)' : 'var(--accent-vermilion)' }}
                >
                  {testNote.text}
                </span>
              )}
            </div>

            <label className="flex cursor-pointer items-center justify-between border-t pt-2.5 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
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

