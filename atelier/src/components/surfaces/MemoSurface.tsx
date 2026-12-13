import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Feather, Loader2, PlusSquare } from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { t } from '@/lib/i18n';

export function MemoSurface() {
  const { data, setMemo, addTask, pushToast, saveState, retrySave } = useWorkbench();
  const [preview, setPreview] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const lang = data.settings.lang;

  const stats = useMemo(() => {
    const trimmed = data.memo.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return { words, chars: data.memo.length };
  }, [data.memo]);

  const promoteLineToTask = () => {
    const ta = taRef.current;
    let candidate = '';
    if (ta) {
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      if (end > start) {
        candidate = data.memo.slice(start, end).trim();
      } else {
        const before = data.memo.lastIndexOf('\n', start - 1) + 1;
        const afterIdx = data.memo.indexOf('\n', start);
        candidate = data.memo.slice(before, afterIdx === -1 ? data.memo.length : afterIdx).trim();
      }
    }
    candidate = candidate.replace(/^[-*#>\s]+/, '').trim();
    if (!candidate) return;
    addTask({ title: candidate, priority: 1 });
    pushToast(lang === 'zh' ? `已转为待办：「${candidate}」` : `Promoted to task: "${candidate}"`, 'ok');
  };

  return (
    <div className="mx-auto flex min-h-full max-w-4xl flex-col gap-4 pb-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl" style={{ color: 'var(--ink-primary)' }}>
            {t(lang, 'memoHeading')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {lang === 'zh'
              ? `${stats.chars} 字符 · ${data.memo.split('\n').length} 行`
              : `${stats.words} words · ${data.memo.split('\n').length} lines`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={promoteLineToTask}
            className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
          >
            <PlusSquare className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
            {t(lang, 'memoSendTask')}
          </button>

          <button
            onClick={() => setPreview((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            style={{
              background: preview ? 'var(--accent-brass-soft)' : 'var(--bg-elevated)',
              borderColor: preview ? 'var(--border-strong)' : 'var(--border-default)',
              color: preview ? 'var(--accent-brass-bright)' : 'var(--ink-primary)',
            }}
          >
            {preview ? <Feather className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {preview ? t(lang, 'memoEdit') : t(lang, 'memoPreview')}
          </button>
        </div>
      </div>

      <div className="atelier-card flex min-h-[460px] flex-1 flex-col overflow-hidden rounded-2xl">
        <div
          className="flex items-center justify-between border-b px-5 py-2.5 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            background: 'var(--bg-surface)',
            color: 'var(--ink-muted)',
          }}
        >
          {saveState.status === 'saving' ? (
            <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--accent-brass)' }}>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {lang === 'zh' ? '正在保存…' : 'Saving…'}
            </span>
          ) : saveState.status === 'retrying' || saveState.status === 'error' ? (
            <button
              type="button"
              onClick={retrySave}
              className="inline-flex items-center gap-1.5 font-medium underline-offset-2 hover:underline cursor-pointer"
              style={{ color: 'var(--accent-vermilion)' }}
              title={saveState.error}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {lang === 'zh' ? '未保存，正在重试…' : 'Not saved, retrying…'}
            </button>
          ) : saveState.status === 'corrupt' ? (
            <span
              className="inline-flex items-center gap-1.5 font-medium"
              style={{ color: 'var(--accent-vermilion)' }}
              title={saveState.error}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {lang === 'zh' ? '数据文件异常，已暂停保存' : 'Disk file corrupt — save paused'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--accent-sage)' }}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t(lang, 'memoSaved')}
            </span>
          )}
          <span className="font-mono-num text-[11px]">{t(lang, 'wordsCount', { w: stats.words, c: stats.chars })}</span>
        </div>

        {preview ? (
          <div className="flex-1 space-y-3 overflow-y-auto px-9 py-7 text-[15px] leading-relaxed" style={{ color: 'var(--ink-primary)' }}>
            {!data.memo.trim() ? (
              <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
                <span className="text-lg opacity-45" style={{ color: 'var(--accent-brass)' }}>
                  ❧
                </span>
                <p className="font-display text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                  {t(lang, 'memoPlaceholder')}
                </p>
              </div>
            ) : (
              data.memo.split('\n').map((line, idx) => {
                if (line.startsWith('# ')) {
                  return (
                    <h2
                      key={idx}
                      className="font-display border-b pb-1.5 pt-2 text-2xl"
                      style={{ color: 'var(--accent-brass-bright)', borderColor: 'var(--border-subtle)' }}
                    >
                      {line.slice(2)}
                    </h2>
                  );
                }
                if (line.startsWith('## ')) {
                  return (
                    <h3 key={idx} className="font-display pt-1 text-xl" style={{ color: 'var(--ink-primary)' }}>
                      {line.slice(3)}
                    </h3>
                  );
                }
                if (line.startsWith('- ') || line.startsWith('* ')) {
                  return (
                    <div key={idx} className="flex items-start gap-2.5 pl-2">
                      <span className="mt-0.5 text-xs" style={{ color: 'var(--accent-brass)' }}>
                        ◆
                      </span>
                      <span>{line.slice(2)}</span>
                    </div>
                  );
                }
                if (!line.trim()) return <div key={idx} className="h-2" />;
                return (
                  <p key={idx} style={{ color: 'var(--ink-primary)' }}>
                    {line}
                  </p>
                );
              })
            )}
          </div>
        ) : (
          <textarea
            ref={taRef}
            value={data.memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder={t(lang, 'memoPlaceholder')}
            className="ruled-paper flex-1 resize-none bg-transparent py-4 pl-16 pr-8 text-[15px] outline-none placeholder:text-[var(--ink-muted)]"
            style={{ color: 'var(--ink-primary)' }}
          />
        )}
      </div>
    </div>
  );
}
