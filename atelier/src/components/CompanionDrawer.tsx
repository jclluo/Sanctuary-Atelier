import { dayKey } from '@/lib/pomodoro';
import { clock24 } from '@/lib/calendar';
import { useEffect, useRef, useState } from 'react';
import {
  Check,
  History,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import type { AIActionProposal } from '@/types';
import { t } from '@/lib/i18n';

export function CompanionDrawer() {
  const {
    data,
    focusStats,
    aiOpen,
    setAiOpen,
    aiBusy,
    ollamaOnline,
    aiApiKeyConfigured,
    expression,
    triggerExpression,
    sendChat,
    applyAction,
    dismissAction,
    undoAction,
    clearChat,
    setCompanion,
    updateSettings,
    setMode,
  } = useWorkbench();

  const [tab, setTab] = useState<'chat' | 'audit'>('chat');
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const lang = data.settings.lang;
  const comp = data.settings.companion;
  const compName = comp === 'claude' ? t(lang, 'companionClaude') : t(lang, 'companionDeepseek');
  const compRole = comp === 'claude' ? t(lang, 'companionClaudeRole') : t(lang, 'companionDeepseekRole');
  const portraitSrc = `/assets/portraits/${comp}/${expression}.jpg`;
  const today = dayKey();
  const due = data.tasks.filter(task => task.due === today && task.status !== 'done' && task.status !== 'archived').length;
  const agenda = data.events.filter(event => event.date === today).length;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [data.aiMessages, aiBusy, tab]);

  if (!aiOpen) return null;

  const submit = () => {
    if (!draft.trim() || aiBusy) return;
    const text = draft.trim();
    setDraft('');
    void sendChat(text);
  };

  const renderActionCard = (msgId: string, act: AIActionProposal) => {
    const isPending = act.status === 'pending';
    const isApplied = act.status === 'applied';
    const isFailed = act.status === 'failed';
    const isReverted = act.status === 'reverted';
    const isDismissed = act.status === 'dismissed';

    return (
      <div
        key={act.id}
        className="mt-2 rounded-xl border border-l-[3px] p-2.5 text-xs transition-all"
        style={{
          background: isApplied
            ? 'var(--accent-sage-soft)'
            : isFailed
              ? 'var(--accent-vermilion-soft)'
              : 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          borderLeftColor: isPending
            ? 'var(--accent-brass)'
            : isApplied
              ? 'var(--accent-sage)'
              : isFailed
                ? 'var(--accent-vermilion)'
                : 'var(--border-default)',
          opacity: isDismissed || isReverted ? 0.62 : 1,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span
              className="font-mono-num inline-block rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider"
              style={{ background: 'var(--bg-subtle)', color: 'var(--accent-brass)' }}
            >
              {act.op}
            </span>
            <p className="mt-1 font-medium leading-snug" style={{ color: 'var(--ink-primary)' }}>
              {act.summary}
            </p>
            {act.error && (
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--accent-vermilion)' }}>
                {act.error}
              </p>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-1.5">
          {isPending && (
            <>
              <button
                onClick={() => applyAction(msgId, act.id)}
                className="atelier-btn-primary flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                <Check className="h-3 w-3" /> {t(lang, 'aiApply')}
              </button>
              <button
                onClick={() => dismissAction(msgId, act.id)}
                className="rounded-lg border px-2.5 py-1 text-[11px] transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                style={{ borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
              >
                {t(lang, 'aiDismiss')}
              </button>
            </>
          )}
          {isApplied && (
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: 'var(--accent-sage)' }}>
                <Check className="h-3 w-3" /> {t(lang, 'aiApplied')}
              </span>
              <button
                onClick={() => undoAction(msgId, act.id)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <RotateCcw className="h-3 w-3" /> {t(lang, 'aiUndo')}
              </button>
            </div>
          )}
          {isReverted && (
            <span className="text-[11px] italic" style={{ color: 'var(--ink-muted)' }}>
              {t(lang, 'aiReverted')}
            </span>
          )}
          {isDismissed && (
            <span className="text-[11px] italic" style={{ color: 'var(--ink-muted)' }}>
              {t(lang, 'aiDismiss')}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Translucent backdrop when Companion opens as a slide-over sheet on iPad / narrow screens */}
      <div
        className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] xl:hidden"
        onClick={() => setAiOpen(false)}
        aria-hidden="true"
      />
      <aside
        className="fixed inset-y-0 right-0 z-40 flex h-full w-[min(86vw,320px)] shrink-0 flex-col border-l shadow-2xl xl:static xl:z-10 xl:w-[304px] xl:shadow-none 2xl:w-[344px]"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'inset 1px 0 0 var(--surface-highlight)',
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
      {/* Companion Portrait Header */}
      <div className="relative overflow-hidden border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <div
          className="relative h-28 w-full cursor-pointer overflow-hidden xl:h-36"
          onClick={() => triggerExpression(expression === 'blushing' ? 'smiling' : 'blushing', 2200)}
          title={lang === 'zh' ? '点击互动' : 'Click to interact'}
        >
          <img
            src={portraitSrc}
            alt={compName}
            className="h-full w-full object-cover object-top transition-transform duration-500 hover:scale-[1.03]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to top, var(--bg-elevated) 5%, var(--portrait-scrim-mid) 54%, var(--portrait-scrim-top) 100%)',
            }}
          />

          {/* Top controls over portrait */}
          <div className="absolute left-3 right-3 top-2.5 flex items-center justify-end">

            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMode('sanctuary');
                }}
                className="rounded-lg border p-1.5 backdrop-blur-md transition-colors hover:border-[var(--accent-brass)] cursor-pointer"
                style={{
                  background: 'var(--sanctuary-glass)',
                  borderColor: 'var(--sanctuary-border)',
                  color: 'var(--sanctuary-ink)',
                }}
                title={t(lang, 'enterSanctuary')}
              >
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setAiOpen(false);
                }}
                className="rounded-lg border p-1.5 backdrop-blur-md transition-colors hover:border-[var(--accent-brass)] cursor-pointer"
                style={{
                  background: 'var(--sanctuary-glass)',
                  borderColor: 'var(--sanctuary-border)',
                  color: 'var(--sanctuary-ink)',
                }}
                aria-label={lang === 'zh' ? '关闭助手' : 'Close companion'}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Companion Name & Status */}
          <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between">
            <div>
              <div className="font-display text-xl leading-none" style={{ color: 'var(--ink-primary)' }}>
                {compName}
              </div>
              <div className="mt-1 text-[10.5px] tracking-wide" style={{ color: 'var(--ink-muted)' }}>
                {compRole}
              </div>
            </div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium backdrop-blur-sm"
              style={{
                background: 'var(--bg-glass)',
                borderColor: 'var(--border-subtle)',
                color: ollamaOnline ? 'var(--accent-sage)' : 'var(--accent-brass)',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: ollamaOnline ? 'var(--accent-sage)' : 'var(--accent-brass)' }}
              />
              {data.settings.aiProvider === 'ollama'
                ? ollamaOnline
                  ? t(lang, 'aiOllamaOnline')
                  : t(lang, 'aiOllamaOffline')
                : aiApiKeyConfigured
                  ? ollamaOnline
                    ? data.settings.aiProvider === 'anthropic'
                      ? 'Anthropic API'
                      : data.settings.aiProvider === 'gemini'
                        ? 'Gemini API'
                        : 'OpenAI API'
                    : lang === 'zh'
                      ? 'API 离线'
                      : 'API offline'
                  : t(lang, 'aiApiKeyMissing')}
            </span>
          </div>
        </div>
        <div className="companion-switch">
            <div
              className="flex rounded-lg border p-0.5 backdrop-blur-md"
              style={{ background: 'var(--sanctuary-glass)', borderColor: 'var(--sanctuary-border)' }}
            >
              {(['claude', 'deepseek'] as const).map((id) => (
                <button
                  key={id}
                  aria-pressed={comp === id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCompanion(id);
                  }}
                  className="rounded-md px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer"
                  style={{
                    background: comp === id ? 'var(--accent-brass)' : 'transparent',
                    color: comp === id ? 'var(--ink-on-accent)' : 'var(--sanctuary-ink)',
                  }}
                >
                  {id === 'claude' ? 'Claude' : 'DeepSeek'}
                </button>
              ))}
            </div>
        </div>
        {/* Sub-toolbar: Chat / Audit tabs + Confirm mode toggle */}
        <div className="flex items-center justify-between px-3 py-2 text-xs">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setTab('chat')}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium transition-colors cursor-pointer"
              style={{
                background: tab === 'chat' ? 'var(--accent-brass-soft)' : 'transparent',
                color: tab === 'chat' ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
              }}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {t(lang, 'aiChatTab')}
            </button>
            <button
              onClick={() => setTab('audit')}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium transition-colors cursor-pointer"
              style={{
                background: tab === 'audit' ? 'var(--accent-brass-soft)' : 'transparent',
                color: tab === 'audit' ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
              }}
            >
              <History className="h-3.5 w-3.5" />
              {t(lang, 'aiAuditTab', { n: data.aiAudit.length })}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => updateSettings({ aiAutoApply: !data.settings.aiAutoApply })}
              className="flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              style={{
                background: data.settings.aiAutoApply ? 'var(--accent-brass-soft)' : 'var(--bg-surface)',
                borderColor: data.settings.aiAutoApply ? 'var(--border-strong)' : 'var(--border-subtle)',
                color: data.settings.aiAutoApply ? 'var(--accent-brass-bright)' : 'var(--ink-muted)',
              }}
              title={data.settings.aiAutoApply ? t(lang, 'aiAutoApply') : t(lang, 'aiConfirmMode')}
            >
              {data.settings.aiAutoApply ? <Zap className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
              <span>{data.settings.aiAutoApply ? 'Auto' : 'Confirm'}</span>
            </button>

            <button
              onClick={clearChat}
              className="rounded-lg p-1 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
              title={t(lang, 'aiClear')}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      {tab === 'audit' ? (
        <div className="flex-1 space-y-2 overflow-y-auto p-3.5">
          {data.aiAudit.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <span className="text-lg opacity-40" style={{ color: 'var(--accent-brass)' }}>
                ◇
              </span>
              <p className="font-display text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? '尚未有 AI 工具调用审计记录。' : 'No audited AI tool calls yet.'}
              </p>
            </div>
          ) : (
            data.aiAudit.map((item) => (
              <div
                key={`${item.id}-${item.status}`}
                className="rounded-xl border p-3 text-xs"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-brass)' }}>
                    {item.op}
                  </span>
                  <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    {item.status} · {clock24(item.createdAt)}
                  </span>
                </div>
                <p className="mt-1 leading-snug" style={{ color: 'var(--ink-primary)' }}>
                  {item.summary}
                </p>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {data.aiMessages.length === 0 && (
              <div
                className="rounded-2xl rounded-bl-sm border p-4 text-xs leading-relaxed"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                {comp === 'claude' ? t(lang, 'aiGreetingClaude') : t(lang, 'aiGreetingDeepseek')}
                <p className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  {lang === 'zh'
                    ? `今天 · ${due} 项到期 · ${agenda} 个日程 · 专注 ${focusStats.todayMinutes} 分钟`
                    : `Today · ${due} due · ${agenda} events · ${focusStats.todayMinutes} min focused`}
                </p>
              </div>
            )}

            {data.aiMessages.map((msg) => {
              if (msg.role === 'sys') {
                return (
                  <div
                    key={msg.id}
                    className="rounded-lg px-2.5 py-1.5 text-center font-mono-num text-[10.5px]"
                    style={{ background: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
                  >
                    · {msg.text}
                  </div>
                );
              }
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[92%] px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser ? 'rounded-2xl rounded-br-sm font-medium' : 'rounded-2xl rounded-bl-sm'
                    }`}
                    style={
                      isUser
                        ? {
                            background: 'var(--btn-primary-bg, var(--accent-brass))',
                            color: 'var(--ink-on-accent)',
                            boxShadow: 'var(--btn-primary-shadow)',
                          }
                        : {
                            background: 'var(--bg-surface)',
                            color: 'var(--ink-primary)',
                            border: '1px solid var(--border-subtle)',
                            boxShadow: 'inset 0 1px 0 var(--surface-highlight)',
                          }
                    }
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-1.5 space-y-1.5">
                        {msg.actions.map((act) => renderActionCard(msg.id, act))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {aiBusy && (
              <div
                className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border px-3.5 py-2.5 text-xs"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
              >
                <span className="h-1.5 w-1.5 animate-bounce rounded-full" style={{ background: 'var(--accent-brass)' }} />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full" style={{ background: 'var(--accent-brass)', animationDelay: '120ms' }} />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full" style={{ background: 'var(--accent-brass)', animationDelay: '240ms' }} />
              </div>
            )}
          </div>

          {/* Quick prompts + Input */}
          <div className="space-y-2 border-t p-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap gap-1.5">
              {([t(lang, 'aiQuick1'), t(lang, 'aiQuick2'), t(lang, 'aiQuick3')] as const).map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => void sendChat(prompt)}
                  className="rounded-lg border px-2 py-1 text-[10.5px] transition-all hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div
              className="flex items-end gap-2 rounded-xl border p-2 transition-colors focus-within:border-[var(--border-strong)]"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                boxShadow: 'inset 0 1px 0 var(--surface-highlight)',
              }}
            >
              <textarea
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submit();
                  }
                }}
                placeholder={t(lang, 'aiPlaceholder', { name: compName })}
                className="w-full resize-none bg-transparent text-xs leading-relaxed outline-none placeholder:text-[var(--ink-muted)]"
                style={{ color: 'var(--ink-primary)' }}
              />
              <button
                onClick={submit}
                disabled={aiBusy || !draft.trim()}
                className="atelier-btn-primary flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-opacity disabled:opacity-35 cursor-pointer"
                aria-label={t(lang, 'aiSend')}
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
      </aside>
    </>
  );
}
