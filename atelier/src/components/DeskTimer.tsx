import { useWorkbench } from '@/context/WorkbenchContext';
import { useRemainingMs } from '@/lib/clock';
import { formatMMSS } from '@/lib/pomodoro';

export function DeskTimer({ adjust }: { adjust?: () => void }) {
  const w = useWorkbench();
  const { pomo: p, settings } = w.data;
  const remainingMs = useRemainingMs(p);
  const zh = settings.lang === 'zh';
  const focus = p.phase === 'focus';

  const phase = focus
    ? zh
      ? '专注'
      : 'Focus'
    : p.phase === 'short_break'
      ? zh
        ? '短休息'
        : 'Short break'
      : zh
        ? '长休息'
        : 'Long break';
  const left = Math.max(0, Math.min(1, remainingMs / (1000 * p.plannedSec)));
  const content = (
    <>
      {' '}
      <svg viewBox="0 0 212 212" aria-hidden="true">
        <defs>
          <linearGradient id="arc" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="var(--arc-start)" />
            <stop offset="1" stopColor="var(--arc-end)" />
          </linearGradient>
        </defs>
        <circle cx="106" cy="106" r="96" fill="none" stroke="var(--border-default)" strokeWidth="4" />
        <circle
          className="lit"
          cx="106"
          cy="106"
          r="96"
          fill="none"
          stroke={focus ? 'url(#arc)' : 'var(--accent-sage)'}
          strokeWidth="4"
          pathLength="1"
          strokeDasharray={left + ' 1'}
          strokeLinecap="round"
          transform="rotate(-90 106 106)"
        />
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            d={i % 5 ? 'M106 19v3' : 'M106 18v6'}
            transform={'rotate(' + i * 6 + ' 106 106)'}
            stroke="currentColor"
            strokeWidth="1.15"
            opacity={i % 5 ? 0.26 : 0.62}
          />
        ))}
        <circle cx="106" cy="10" r="4" fill="white" transform={'rotate(' + 360 * left + ' 106 106)'} />
      </svg>
      <span>
        <b>{formatMMSS(remainingMs)}</b>
        <small>
          {p.status === 'paused' ? (zh ? '已暂停' : 'Paused') : phase} · {p.round}/{settings.rounds}
        </small>
      </span>
    </>
  );
  return adjust ? (
    <button
      className="dial"
      aria-label={(zh ? '调整计时器' : 'Adjust timer') + ' ' + formatMMSS(remainingMs)}
      onClick={adjust}
    >
      {content}
    </button>
  ) : (
    <div className="dial focus-dial" role="timer">
      {content}
    </div>
  );
}
