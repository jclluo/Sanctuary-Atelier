import { useState } from 'react';
import { t } from '@/lib/i18n';
import { Sheet } from './RoomBanner';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { clock24, displayDate, nextAppointment, byTime, eventColors } from '@/lib/calendar';
import { dayKey } from '@/lib/pomodoro';

export function NextEvent({ open, room = false }: { open?: (date: string) => void; room?: boolean }) {
  const { data } = useWorkbench();
  const { lang } = data.settings;
  const now = new Date(),
    today = dayKey(now);
  const next = nextAppointment(data.events, today, clock24(now));
  const [agenda, setAgenda] = useState('');
  return (
    <>
      <button
        className={'next-commitment ' + (room ? 'room-next' : 'frame desk-next')}
        onClick={() => setAgenda(next?.date || today)}
      >
        <CalendarDays size={16} />
        {next ? (
          <>
            <strong>
              {lang === 'zh' ? '下一项' : 'Next'} ·{' '}
              {next.date !== today && displayDate(next.date, lang) + ' '}
              {next.time}
            </strong>
            <span>{next.title}</span>
          </>
        ) : (
          <span>{lang === 'zh' ? '暂无后续日程 · 打开日历' : 'No upcoming events · Open agenda'}</span>
        )}
        <ChevronRight size={16} />
      </button>{' '}
      {agenda && (
        <Sheet title={displayDate(agenda, lang, 'agenda')} close={() => setAgenda('')}>
          <section className="phone-agenda">
            {data.events
              .filter((e) => e.date === agenda)
              .sort(byTime)
              .map((e) => (
                <p key={e.id} style={{ borderColor: eventColors[e.color] }}>
                  <strong>{e.time || t(lang, 'allDay')}</strong> {e.title}
                </p>
              ))}
            {!data.events.some((e) => e.date === agenda) && t(lang, 'noEventsDay')}
          </section>
          {open && (
            <button type="button" className="primary" onClick={() => open(agenda)}>
              {lang === 'zh' ? '打开完整日历' : 'Open Calendar'}
            </button>
          )}
        </Sheet>
      )}
    </>
  );
}
