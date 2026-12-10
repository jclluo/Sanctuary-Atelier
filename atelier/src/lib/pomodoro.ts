import type { MusicTrack, PomodoroLog, PomodoroPhase, PomodoroState, WorkbenchSettings } from '@/types';

export const PRESETS = {
  '25': { focusSec: 1500, shortSec: 300, longSec: 900, rounds: 4, longEvery: 4, labelEn: '25 / 5 min · 4 rounds', labelZh: '25 / 5 分 · 4 轮' },
  '50': { focusSec: 3000, shortSec: 600, longSec: 1800, rounds: 4, longEvery: 4, labelEn: '50 / 10 min · 4 rounds', labelZh: '50 / 10 分 · 4 轮' },
  '15': { focusSec: 900, shortSec: 180, longSec: 900, rounds: 6, longEvery: 3, labelEn: '15 / 3 min · 6 rounds', labelZh: '15 / 3 分 · 6 轮' },
  '90': { focusSec: 5400, shortSec: 1200, longSec: 1800, rounds: 2, longEvery: 2, labelEn: '90 / 20 min · 2 rounds', labelZh: '90 / 20 分 · 2 轮' },
} as const;

export const MUSIC_TRACKS: MusicTrack[] = [
  { id: 'amber-reading-lamp', title: 'Amber Reading Lamp', zh: '琥珀台灯', bpm: 76, key: 'D major', secs: 125.3, lead: 'Felt Piano & Warm Pad' },
  { id: 'bathyal-tide', title: 'Bathyal Tide', zh: '深潮', bpm: 72, key: 'E minor', secs: 138.5, lead: 'Sub Bass & Brushed Kit' },
  { id: 'brass-gears', title: 'Brass Gears', zh: '黄铜齿轮', bpm: 84, key: 'G major', secs: 125.6, lead: 'Rhodes & Tick-Tock Perc' },
  { id: 'candlelight-pages', title: 'Candlelight Pages', zh: '烛光书页', bpm: 78, key: 'F major', secs: 129.2, lead: 'Nylon Guitar & Airy Pad' },
  { id: 'indigo-observatory', title: 'Indigo Observatory', zh: '靛紫观星台', bpm: 80, key: 'A major', secs: 128.0, lead: 'Juno Pad & Pluck' },
  { id: 'moonlit-swell', title: 'Moonlit Swell', zh: '月下涌浪', bpm: 74, key: 'C minor', secs: 133.0, lead: 'Glass Marimba & Strings' },
  { id: 'pelagic-drift', title: 'Pelagic Drift', zh: '远洋漂流', bpm: 70, key: 'A minor', secs: 138.5, lead: 'Drifting Pad & Singing Bowls' },
  { id: 'rain-on-glass', title: 'Rain on Glass', zh: '玻璃雨声', bpm: 76, key: 'Bb major', secs: 130.1, lead: 'Rain Texture & Keys' },
  { id: 'sunflower-hour', title: 'Sunflower Hour', zh: '向日葵时刻', bpm: 82, key: 'C major', secs: 122.5, lead: 'Upright Piano & Flute' },
  { id: 'twin-star-lullaby', title: 'Twin Star Lullaby', zh: '双星摇篮曲', bpm: 68, key: 'F# minor', secs: 130.0, lead: 'Music Box & Choir Pad' },
  { id: 'velvet-folio', title: 'Velvet Folio', zh: '绒面书册', bpm: 80, key: 'Eb major', secs: 125.5, lead: 'Muted Strings & Celesta' },
];


export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function dayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function offsetDayKey(deltaDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + deltaDays);
  return dayKey(d);
}

/**
 * INV-2: A timer is a timestamp, not a countdown.
 * Remaining time is always derived from startedAt, pausedAt, accruedPauseMs.
 */
export function getRemainingMs(pomo: PomodoroState, nowMs: number = Date.now()): number {
  if (pomo.status === 'idle') return pomo.plannedSec * 1000;
  const ref = pomo.status === 'paused' ? pomo.pausedAt : nowMs;
  const elapsed = Math.max(0, ref - pomo.startedAt - pomo.accruedPauseMs);
  return Math.max(0, pomo.plannedSec * 1000 - elapsed);
}

export function formatMMSS(ms: number): string {
  const sec = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${pad2(m)}:${pad2(s)}`;
}

export function createIdlePomodoro(
  phase: PomodoroPhase,
  plannedSec: number,
  taskId: string,
  round: number,
): PomodoroState {
  return {
    status: 'idle',
    phase,
    plannedSec,
    startedAt: 0,
    pausedAt: 0,
    accruedPauseMs: 0,
    taskId,
    round,
  };
}

export function advancePomodoroPhase(
  pomo: PomodoroState,
  settings: WorkbenchSettings,
  nowMs: number = Date.now(),
): { next: PomodoroState; completedCycle: boolean } {
  if (pomo.phase === 'focus') {
    const isLong = pomo.round % settings.longEvery === 0;
    const nextPhase: PomodoroPhase = isLong ? 'long_break' : 'short_break';
    const nextSec = isLong ? settings.longSec : settings.shortSec;
    return {
      next: {
        status: 'running',
        phase: nextPhase,
        plannedSec: nextSec,
        startedAt: nowMs,
        pausedAt: 0,
        accruedPauseMs: 0,
        taskId: pomo.taskId,
        round: pomo.round,
      },
      completedCycle: false,
    };
  }
  const nextRound = pomo.round + 1;
  if (nextRound > settings.rounds) {
    return {
      next: createIdlePomodoro('focus', settings.focusSec, pomo.taskId, 1),
      completedCycle: true,
    };
  }
  return {
    next: createIdlePomodoro('focus', settings.focusSec, pomo.taskId, nextRound),
    completedCycle: false,
  };
}

export function computeFocusStats(logs: PomodoroLog[]): {
  todayMinutes: number;
  todaySessions: number;
  streakDays: number;
  last7Days: { day: string; label: string; minutes: number; sessions: number }[];
} {
  const today = dayKey();
  const byDay = new Map<string, { minutes: number; sessions: number }>();
  for (const l of logs) {
    const cur = byDay.get(l.day) ?? { minutes: 0, sessions: 0 };
    cur.minutes += l.minutes;
    cur.sessions += 1;
    byDay.set(l.day, cur);
  }
  const todayEntry = byDay.get(today) ?? { minutes: 0, sessions: 0 };

  let streak = 0;
  for (let offset = 0; offset < 365; offset++) {
    const k = offsetDayKey(-offset);
    const entry = byDay.get(k);
    if (entry && entry.minutes > 0) {
      streak++;
    } else if (offset === 0) {
      // Today hasn't finished a session yet; check if yesterday kept the streak alive
      continue;
    } else {
      break;
    }
  }

  const last7Days: { day: string; label: string; minutes: number; sessions: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = dayKey(d);
    const entry = byDay.get(k) ?? { minutes: 0, sessions: 0 };
    last7Days.push({
      day: k,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      minutes: entry.minutes,
      sessions: entry.sessions,
    });
  }

  return {
    todayMinutes: todayEntry.minutes,
    todaySessions: todayEntry.sessions,
    streakDays: streak,
    last7Days,
  };
}

let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  try {
    if (!sharedAudioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function playCompletionChime(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const notes = [587.33, 880, 1174.66]; // D5 - A5 - D6 warm brass bell triad
  notes.forEach((freq, i) => {
    const t0 = ctx.currentTime + i * 0.16;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.9);
  });
}

export function playClockTick(whenSec: number, high: boolean): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + whenSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = high ? 2400 : 1800;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(0.045, t0 + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + 0.06);
}

export function playIrisChime(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  [523.25, 783.99, 1046.5].forEach((f, i) => {
    const t0 = ctx.currentTime + i * 0.09;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.09 / (i + 1), t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 1.6);
  });
}

export function sendDesktopNotification(title: string, body: string): void {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}
