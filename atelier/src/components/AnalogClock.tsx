import { useEffect, useState } from 'react';

interface AnalogClockProps {
  size?: number;
  className?: string;
}

export function AnalogClock({ size = 34, className = '' }: AnalogClockProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const sec = now.getSeconds();
  const min = now.getMinutes() + sec / 60;
  const hour = (now.getHours() % 12) + min / 60;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -24 48 48"
      className={className}
      aria-label="Live analog clock"
    >
      {/* Outer machined bezel */}
      <circle
        r="22.4"
        fill="var(--bg-surface)"
        stroke="var(--border-default)"
        strokeWidth="1.2"
      />
      {/* Inner hairline chapter ring */}
      <circle
        r="19.8"
        fill="none"
        stroke="var(--accent-brass)"
        strokeOpacity="0.28"
        strokeWidth="0.6"
      />
      {/* Hour indices */}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
        const a = (i / 12) * Math.PI * 2;
        const major = i % 3 === 0;
        const r0 = major ? 14.8 : 17.1;
        const r1 = 19.3;
        return (
          <line
            key={i}
            x1={Math.sin(a) * r0}
            y1={-Math.cos(a) * r0}
            x2={Math.sin(a) * r1}
            y2={-Math.cos(a) * r1}
            stroke={major ? 'var(--accent-brass)' : 'var(--ink-muted)'}
            strokeOpacity={major ? 0.95 : 0.45}
            strokeWidth={major ? 1.55 : 0.85}
            strokeLinecap="round"
          />
        );
      })}
      {/* Hour hand */}
      <line
        x1="0"
        y1="3"
        x2="0"
        y2="-10.5"
        stroke="var(--ink-primary)"
        strokeWidth="2.1"
        strokeLinecap="round"
        transform={`rotate(${hour * 30})`}
      />
      {/* Minute hand */}
      <line
        x1="0"
        y1="3.8"
        x2="0"
        y2="-14.8"
        stroke="var(--ink-secondary)"
        strokeWidth="1.35"
        strokeLinecap="round"
        transform={`rotate(${min * 6})`}
      />
      {/* Sweeping second hand — oxblood in Claude, warm lantern amber in Whale */}
      <g transform={`rotate(${sec * 6})`}>
        <line
          x1="0"
          y1="5.2"
          x2="0"
          y2="-16.4"
          stroke="var(--accent-vermilion)"
          strokeWidth="0.95"
          strokeLinecap="round"
        />
        <circle cy="5.2" r="1.15" fill="var(--accent-vermilion)" />
      </g>
      {/* Center jewel */}
      <circle r="2.2" fill="var(--accent-brass)" />
      <circle r="0.85" fill="var(--bg-surface)" />
    </svg>
  );
}
