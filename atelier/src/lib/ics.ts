import type { CalEvent } from '@/types';
import { newId } from '@/lib/uuid';
import { dayKey, pad2 } from '@/lib/pomodoro';

function icsUnfold(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '');
}

function icsUnescape(s: string): string {
  return s.replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}

function parseIcsDateTime(val: string): { date: string; time: string; allDay: boolean } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?$/.exec(val.trim());
  if (!m) return null;
  if (m[7] && m[4] && m[5]) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
    return {
      date: dayKey(d),
      time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
      allDay: false,
    };
  }
  const hasTime = Boolean(m[4] && m[5]);
  return {
    date: `${m[1]}-${m[2]}-${m[3]}`,
    time: hasTime ? `${m[4]}:${m[5]}` : '',
    allDay: !hasTime,
  };
}

export interface ICSImportResult {
  newEvents: CalEvent[];
  added: number;
  duplicates: number;
  invalid: number;
  recurring: number;
  total: number;
}

export function parseICSImport(text: string, existingEvents: CalEvent[]): ICSImportResult {
  const lines = icsUnfold(text).split('\n');
  const rawEvents: Array<{
    title: string;
    uid: string;
    location: string;
    notes: string;
    start: { date: string; time: string; allDay: boolean } | null;
    end: { date: string; time: string; allDay: boolean } | null;
    recurring: boolean;
  }> = [];

  let cur: (typeof rawEvents)[number] | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line === 'BEGIN:VEVENT') {
      cur = { title: '', uid: '', location: '', notes: '', start: null, end: null, recurring: false };
      continue;
    }
    if (line === 'END:VEVENT') {
      if (cur) rawEvents.push(cur);
      cur = null;
      continue;
    }
    if (!cur) continue;
    const ci = line.indexOf(':');
    if (ci < 0) continue;
    const prop = line.slice(0, ci).split(';')[0].toUpperCase();
    const val = line.slice(ci + 1);
    if (prop === 'SUMMARY') cur.title = icsUnescape(val).trim();
    else if (prop === 'UID') cur.uid = val.trim();
    else if (prop === 'LOCATION') cur.location = icsUnescape(val).trim();
    else if (prop === 'DESCRIPTION') cur.notes = icsUnescape(val).trim();
    else if (prop === 'DTSTART') cur.start = parseIcsDateTime(val);
    else if (prop === 'DTEND') cur.end = parseIcsDateTime(val);
    else if (prop === 'RRULE') cur.recurring = true;
  }

  const seen = new Set(existingEvents.map((e) => e.uid).filter(Boolean));
  const newEvents: CalEvent[] = [];
  let added = 0;
  let duplicates = 0;
  let invalid = 0;
  let recurring = 0;

  for (const ev of rawEvents) {
    if (!ev.title || !ev.start) {
      invalid++;
      continue;
    }
    if (ev.uid && seen.has(ev.uid)) {
      duplicates++;
      continue;
    }
    if (ev.uid) seen.add(ev.uid);
    if (ev.recurring) recurring++;
    newEvents.push({
      id: newId(),
      title: ev.title,
      notes: ev.notes,
      date: ev.start.date,
      time: ev.start.time,
      endTime: ev.end?.time ?? '',
      allDay: ev.start.allDay,
      location: ev.location,
      color: 'abyss',
      uid: ev.uid || undefined,
      src: 'ics',
      createdAt: Date.now(),
      version: 1,
    });
    added++;
  }

  return { newEvents, added, duplicates, invalid, recurring, total: rawEvents.length };
}

export function exportEventsToICS(events: CalEvent[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Workbench Atelier//EN',
    'CALSCALE:GREGORIAN',
  ];

  const escape = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  for (const ev of events) {
    const dateCompact = ev.date.replace(/-/g, '');
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.uid || ev.id}@workbench.local`);
    lines.push(`SUMMARY:${escape(ev.title)}`);
    if (ev.allDay || !ev.time) {
      lines.push(`DTSTART;VALUE=DATE:${dateCompact}`);
    } else {
      const tCompact = ev.time.replace(':', '') + '00';
      lines.push(`DTSTART:${dateCompact}T${tCompact}`);
      if (ev.endTime) {
        lines.push(`DTEND:${dateCompact}T${ev.endTime.replace(':', '')}00`);
      }
    }
    if (ev.location) lines.push(`LOCATION:${escape(ev.location)}`);
    if (ev.notes) lines.push(`DESCRIPTION:${escape(ev.notes)}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
