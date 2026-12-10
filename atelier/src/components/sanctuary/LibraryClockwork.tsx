import type { Lang } from '@/types';

export interface LibraryClockworkProps {
  clockNow: Date;
  lang: Lang;
  onEnterReadingRoom: () => void;
}

const GEARS = [
  { x: 112, y: 225, r: 9.5, sec: 64, rev: false },
  { x: 130, y: 223, r: 8.5, sec: 52, rev: true },
  { x: 121, y: 240, r: 10.5, sec: 86, rev: false },
] as const;

/**
 * Real-time gilded astronomical wall clock overlay aligned to Library C's left limestone pier
 * (dial center at 121, 176; three slowly turning brass gears beneath; click triggers Reading Room iris).
 */
export function LibraryClockwork({
  clockNow,
  lang,
  onEnterReadingRoom,
}: LibraryClockworkProps) {
  const sec = clockNow.getSeconds();
  const min = clockNow.getMinutes() + sec / 60;
  const hr = (clockNow.getHours() % 12) + min / 60;

  return (
    <>
      {/* Slowly turning exposed antique brass gears beneath the dial */}
      {GEARS.map((g, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="pointer-events-none absolute z-[12] rounded-full"
          style={{
            left: g.x - g.r,
            top: g.y - g.r,
            width: g.r * 2,
            height: g.r * 2,
            backgroundImage: 'url(/assets/scenes/claude/library.jpg)',
            backgroundSize: '1024px 572px',
            backgroundPosition: `${-(g.x - g.r)}px ${-(g.y - g.r)}px`,
            animation: `${g.rev ? 'gearSpinRev' : 'gearSpin'} ${g.sec}s linear infinite`,
          }}
        />
      ))}

      {/* Real-time analog clock hands aligned to the gilded dial at (121, 176) */}
      <svg
        viewBox="-24 -24 48 48"
        aria-hidden="true"
        className="pointer-events-none absolute z-[13]"
        style={{ left: 97, top: 152, width: 48, height: 48 }}
      >
        <line
          x1="0"
          y1="2.2"
          x2="0"
          y2="-11.5"
          stroke="#2f1c0c"
          strokeWidth="2.1"
          strokeLinecap="round"
          transform={`rotate(${hr * 30})`}
        />
        <line
          x1="0"
          y1="3"
          x2="0"
          y2="-16.2"
          stroke="#3a220e"
          strokeWidth="1.35"
          strokeLinecap="round"
          transform={`rotate(${min * 6})`}
        />
        <line
          x1="0"
          y1="4.2"
          x2="0"
          y2="-17.5"
          stroke="#b3441e"
          strokeWidth="0.75"
          strokeLinecap="round"
          transform={`rotate(${sec * 6})`}
        />
        <circle r="2.0" fill="#e6be6a" stroke="#3a220e" strokeWidth="0.65" />
      </svg>

      {/* Clickable clock portal -> Reading Room */}
      <button
        type="button"
        onClick={onEnterReadingRoom}
        title={lang === 'zh' ? '点击天文钟进入阅读室' : 'Click astronomical clock to enter Reading Room'}
        className="absolute z-[16] cursor-pointer rounded-t-[36px] rounded-b-[18px] transition-shadow hover:shadow-[0_0_0_1.5px_rgba(235,190,104,0.85),0_0_18px_rgba(235,180,82,0.5)]"
        style={{ left: 84, top: 128, width: 74, height: 136 }}
      />
    </>
  );
}

export default LibraryClockwork;
