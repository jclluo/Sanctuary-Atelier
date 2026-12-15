export type Lang = 'en' | 'zh';
export type Theme = 'dark' | 'light';
export type Palette = 'claude' | 'whale' | 'atlas' | 'snow';
export type AppMode = 'atelier' | 'sanctuary';
export type Surface = 'overview' | 'tasks' | 'calendar' | 'pomodoro' | 'memo';
export type CompanionId = 'claude' | 'deepseek';
export type AIProvider = 'ollama' | 'openai' | 'anthropic' | 'gemini';
export type Expression = 'normal' | 'smiling' | 'blushing' | 'pouting';
export type SanctuaryScene = 'claude-desk' | 'claude-reading' | 'whale-bedroom' | 'cloud-atlas' | 'first-snow';

export type TaskStatus = 'todo' | 'doing' | 'done' | 'archived';
export type Priority = 0 | 1 | 2 | 3;

export interface Task {
  id: string;
  parentId: string | null;
  title: string;
  notes: string;
  status: TaskStatus;
  priority: Priority;
  due: string; // YYYY-MM-DD or ''
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
  version: number;
}

export type EventColor = 'brass' | 'vermilion' | 'sage' | 'abyss';

export interface CalEvent {
  id: string;
  title: string;
  notes: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM or '' (all day)
  endTime: string; // HH:MM or ''
  allDay: boolean;
  location: string;
  color: EventColor;
  uid?: string;
  src?: 'manual' | 'ics' | 'ai';
  createdAt: number;
  version: number;
}

export type PomodoroPhase = 'focus' | 'short_break' | 'long_break';
export type PomodoroStatus = 'idle' | 'running' | 'paused';

export interface PomodoroState {
  status: PomodoroStatus;
  phase: PomodoroPhase;
  plannedSec: number;
  startedAt: number;
  pausedAt: number;
  accruedPauseMs: number;
  taskId: string;
  round: number;
}

export interface PomodoroLog {
  id: string;
  day: string; // YYYY-MM-DD
  minutes: number;
  taskId: string;
  taskTitle: string;
  completedAt: number;
}

export type AIActionOp =
  | 'add_task'
  | 'complete_task'
  | 'delete_task'
  | 'add_event'
  | 'start_pomodoro';

export type AIActionStatus = 'pending' | 'applied' | 'dismissed' | 'failed' | 'reverted';

export interface AIActionProposal {
  id: string;
  op: AIActionOp;
  args: {
    title?: string;
    due?: string;
    priority?: number;
    match?: string;
    date?: string;
    time?: string;
    minutes?: number;
  };
  status: AIActionStatus;
  summary: string;
  error?: string;
  createdAt: number;
  appliedEntityId?: string;
  previousTaskSnapshot?: Task;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'sys';
  text: string;
  companion?: CompanionId;
  actions?: AIActionProposal[];
  createdAt: number;
}

export interface MusicTrack {
  slot: number;
  id: string;
  title: string;
  zh: string;
  bpm: number;
  key: string;
  secs: number;
  lead: string;
}

export type AmbientSoundId = 'rain' | 'thunder' | 'forest' | 'waves' | 'hearth' | 'night';

export type AmbientLevels = Record<AmbientSoundId, number>;

export interface MusicSettings {
  trackIndex: number; // Persistent MusicTrack.slot, independent of playlist order.
  volume: number; // 0-100
  syncWithFocus: boolean;
  shuffle: boolean;
  ambient: AmbientLevels;
}

export interface WorkbenchSettings {
  lang: Lang;
  theme: Theme;
  palette: Palette;
  companion: CompanionId;
  sanctuaryScene: SanctuaryScene;
  aiProvider: AIProvider;
  ollamaUrl: string;
  aiModel: string;
  aiApiBaseUrl: string;
  aiApiKey: string;
  aiApiModel: string;
  aiAutoApply: boolean;
  preset: '25' | '50' | '15' | '90' | 'custom';
  focusSec: number;
  shortSec: number;
  longSec: number;
  rounds: number;
  longEvery: number;
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  focusLock: boolean;
  autoRoamEnabled: boolean;
  autoRoamMinMinutes: number;
  autoRoamMaxMinutes: number;
  music: MusicSettings;
}

export interface WorkbenchData {
  schemaVersion: 2;
  rev?: number;
  tasks: Task[];
  events: CalEvent[];
  pomo: PomodoroState;
  pomoLogs: PomodoroLog[];
  memo: string;
  aiMessages: AIMessage[];
  aiAudit: AIActionProposal[];
  settings: WorkbenchSettings;
}
