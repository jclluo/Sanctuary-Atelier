import { useLayoutEffect, useRef, useState } from 'react';
import { addDays, addMonths, getDaysInMonth, parseISO, startOfMonth } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Lang } from '@/types';
import { t } from '@/lib/i18n';
import { dayKey } from '@/lib/pomodoro';
import { dayIndex, displayDate, weekdays } from '@/lib/calendar';

export function MonthGrid({
  lang,
  value,
  onPick,
  marked,
}: {
  lang: Lang;
  value: string;
  onPick: (value: string) => void;
  marked?: Set<string>;
}) {
  const today = dayKey(new Date());
  const [cursor, setCursor] = useState(() => parseISO(value || today));
  const month = startOfMonth(cursor);
  const key = dayKey(cursor);
  const active = useRef<HTMLButtonElement>(null);
  const moving = useRef(false);
  useLayoutEffect(() => {
    if (moving.current) {
      active.current?.focus({ preventScroll: true });
      moving.current = false;
    }
  }, [cursor]);
  return (
    <div className="month-picker">
      <div className="month-heading">
        <button
          type="button"
          aria-label={t(lang, 'prevMonth')}
          onClick={() => setCursor(addMonths(cursor, -1))}
        >
          <ChevronLeft size={15} />
        </button>
        <button
          type="button"
          aria-label={lang === 'zh' ? '返回今天' : 'Go to today'}
          onClick={() => setCursor(new Date())}
          aria-live="polite"
        >
          {displayDate(month, lang, 'month')}
        </button>
        <button
          type="button"
          aria-label={t(lang, 'nextMonth')}
          onClick={() => setCursor(addMonths(cursor, 1))}
        >
          <ChevronRight size={15} />
        </button>
      </div>
      <div className="date-grid" role="group" aria-label={displayDate(month, lang, 'month')}>
        {weekdays(lang).map((name, i) => (
          <span key={i}>{name.slice(0, 1)}</span>
        ))}
        {Array.from({ length: getDaysInMonth(month) }, (_, i) => {
          const date = addDays(month, i),
            iso = dayKey(date),
            current = key === iso;
          return (
            <button
              key={iso}
              type="button"
              ref={current ? active : null}
              tabIndex={current ? 0 : -1}
              style={i === 0 ? { gridColumnStart: dayIndex(month) + 1 } : undefined}
              data-marked={marked?.has(iso)}
              data-cursor={current}
              aria-label={displayDate(date, lang, 'full')}
              aria-current={today === iso ? 'date' : undefined}
              aria-pressed={value === iso}
              onKeyDown={(e) => {
                const days: Record<string, number> = {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -7,
                  ArrowDown: 7,
                  Home: -dayIndex(date),
                  End: 6 - dayIndex(date),
                };
                if (!(e.key in days) && !['PageUp', 'PageDown'].includes(e.key)) return;
                e.preventDefault();
                e.stopPropagation();
                moving.current = true;
                setCursor(
                  e.key in days ? addDays(date, days[e.key]) : addMonths(date, e.key === 'PageUp' ? -1 : 1),
                );
              }}
              onClick={() => onPick(iso)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
