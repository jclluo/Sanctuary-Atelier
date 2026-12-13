import { parseISO } from 'date-fns';
import { tList } from './i18n';
import type { CalEvent, EventColor, Lang } from '@/types';

export const weekOptions = { weekStartsOn: 1 } as const;
export function dayIndex(date: Date) {
  return (date.getDay() + 7 - weekOptions.weekStartsOn) % 7;
}
export function weekdays(lang: Lang) {
  const list = tList(lang, 'weekdaysShort');
  return [...list.slice(weekOptions.weekStartsOn), ...list.slice(0, weekOptions.weekStartsOn)];
}
export const eventColors: Record<EventColor, string> = {
  brass: '#e5ab58',
  vermilion: '#ed7862',
  sage: '#53bc9f',
  abyss: '#64adf5',
};
const styles = {
  hero: { weekday: 'long', month: 'long', day: 'numeric' },
  short: { month: 'short', day: 'numeric' },
  full: { year: 'numeric', weekday: 'long', month: 'long', day: 'numeric' },
  agenda: { weekday: 'long', month: 'short', day: 'numeric' },
  month: { year: 'numeric', month: 'long' },
  weekday: { weekday: 'short' },
  time: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
} as const;
const formats = new Map<string, Intl.DateTimeFormat>();
export function displayDate(input: Date | string | number, lang: Lang, style: keyof typeof styles = 'short') {
  const key = lang + style;
  let formatter = formats.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', styles[style]);
    formats.set(key, formatter);
  }
  return formatter.format(typeof input === 'string' ? parseISO(input) : input);
}
export function clock24(date: Date | number) {
  return displayDate(date, 'en', 'time');
}
export function byTime(a: CalEvent, b: CalEvent) {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
}
export function nextAppointment(events: CalEvent[], today: string, now: string) {
  return events
    .filter((e) => !e.allDay && e.time && (e.date > today || (e.date === today && e.time >= now)))
    .sort(byTime)[0];
}
