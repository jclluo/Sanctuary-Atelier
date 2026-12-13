import { BookOpen, RotateCcw } from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { useRemainingMs } from '@/lib/clock';
import { formatMMSS } from '@/lib/pomodoro';
import type { Lang } from '@/types';

export function LibraryClockwork({
  lang,
  compact,
  onEnterReadingRoom,
}: {
  lang: Lang;
  compact: boolean;
  onEnterReadingRoom: () => void;
}) {
  const { data, pausePomo, startOrResumePomo, resetPomo } = useWorkbench();
  const { pomo } = data;
  const remainingMs = useRemainingMs(pomo);
  const zh = lang === 'zh';
  const running = pomo.status === 'running';
  const action = running
    ? zh
      ? '暂停计时'
      : 'Pause timer'
    : pomo.status === 'paused'
      ? zh
        ? '继续计时'
        : 'Resume timer'
      : zh
        ? '开始计时'
        : 'Start timer';
  const time = formatMMSS(remainingMs);
  const fraction = Math.max(0, Math.min(1, remainingMs / Math.max(1000, pomo.plannedSec * 1000)));
  const studs = [
    { name: zh ? '重置计时' : 'Reset timer', icon: RotateCcw, action: resetPomo },
    { name: zh ? '进入阅读室' : 'Enter Reading Room', icon: BookOpen, action: onEnterReadingRoom },
  ];
  return (
    <div
      data-room-tools
      className="absolute z-[26]"
      style={{ left: 92, top: 143, width: 60, height: 96 }}
    >
      <button
        type="button"
        className="block cursor-pointer rounded-[50%] focus-visible:outline-amber-100 motion-safe:transition-transform hover:scale-105 focus-visible:scale-105"
        title={action}
        aria-label={action + ' · ' + time}
        onClick={running ? pausePomo : startOrResumePomo}
      >
        <svg width="60" height="70" viewBox="-30 -30 60 60" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <radialGradient id="enamel" cx=".55" cy=".4" r=".61">
              <stop stopColor="#fff9dc" />
              <stop offset=".67" stopColor="#f7deb0" />
              <stop offset=".88" stopColor="#d9ae70" />
              <stop offset="1" stopColor="#70401e" />
            </radialGradient>
            <linearGradient id="ormolu" x2=".6" y2="1">
              <stop stopColor="#76431c" />
              <stop offset=".36" stopColor="#ffdc8f" />
              <stop offset=".62" stopColor="#946129" />
              <stop offset="1" stopColor="#48260e" />
            </linearGradient>
          </defs>
          <circle r="29" stroke="#623919" strokeWidth=".75" fill="url(#ormolu)" />
          <circle r="26.6" fill="url(#enamel)" stroke="#613615" />
          <circle r="24.3" fill="none" stroke="#89521e" opacity=".36" strokeWidth="1.8" />
          <circle
            r="24.3"
            fill="none"
            stroke={running ? '#a64118' : '#905019'}
            strokeWidth="1.65"
            transform="rotate(-90)"
            pathLength="100"
            strokeDasharray={fraction * 100 + ' 100'}
          />
          {Array.from({ length: 60 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + i * 6 + ')'}
              d={i % 5 ? 'M0 -22.3v1.1' : 'M0 -22.6v2.5'}
              stroke="#714520"
              strokeWidth={i % 5 ? 0.37 : 0.85}
            />
          ))}
          <path
            d="M0 -18L2 -14 0 -10 -2 -14ZM-4 -14H-10M4 -14H10"
            fill="#98521f"
            stroke="#98521f"
            strokeWidth=".6"
          />
          <text
            textAnchor="middle"
            y="5"
            fontFamily="Georgia, serif"
            fontWeight="bold"
            fontSize="14"
            textLength="37"
            lengthAdjust="spacingAndGlyphs"
            fill="#401f10"
          >
            {compact ? '◆' : time}
          </text>
          <path fill="#673310" d={running ? 'M-3 9h2v6h-2zM1 9h2v6H1z' : 'M-2.5 8.5L3.5 12 -2.5 15.5Z'} />
        </svg>
      </button>
      {studs.map(({ name, icon: Icon, action }, i) => (
        <button
          type="button"
          key={name}
          aria-label={name}
          title={name}
          onClick={action}
          className="absolute flex cursor-pointer items-center justify-center rounded-full motion-safe:transition-transform hover:scale-110 focus-visible:scale-110"
          style={{
            top: 70,
            left: 6 + 24 * i,
            width: 24,
            height: 24,
            background: 'radial-gradient(circle at 40% 30%,#986236,#45260f 65%,#321809)',
            color: '#ffe3a3',
            border: '1.5px solid #c59246',
            boxShadow: '0 1px 3px #421e0acc,inset 0 0 0 1px #41200c,inset 0 0 0 1.6px #edae59',
          }}
        >
          <Icon size={12} strokeWidth={1.9} />
        </button>
      ))}
    </div>
  );
}
