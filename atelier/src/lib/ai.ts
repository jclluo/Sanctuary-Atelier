import type {
  AIActionOp,
  AIActionProposal,
  AIMessage,
  CalEvent,
  CompanionId,
  Lang,
  PomodoroState,
  Task,
} from '@/types';
import { dayKey, formatMMSS, getRemainingMs, offsetDayKey } from '@/lib/pomodoro';
import { newId } from '@/lib/uuid';

export const DEFAULT_MODELS = [
  { id: 'huihui_ai/qwen3-vl-abliterated:8b-instruct', label: 'qwen3-vl (8B · fast)' },
  { id: 'deepseek-v4:latest', label: 'deepseek-v4 (9B · thinking)' },
];

const DOW_ZH = ['日', '一', '二', '三', '四', '五', '六'];

function buildContext(
  tasks: Task[],
  events: CalEvent[],
  pomo: PomodoroState,
  todayMinutes: number,
  todaySessions: number,
): string {
  const tk = dayKey();
  const openTasks = tasks
    .filter((t) => t.status !== 'done' && t.status !== 'archived')
    .slice(0, 30)
    .map(
      (t) =>
        `- ${t.title}${t.due ? ` (due ${t.due})` : ''}${t.priority ? ` [P${t.priority}]` : ''}${t.status === 'doing' ? ' [IN PROGRESS]' : ''}`,
    );
  const todayEv = events
    .filter((e) => e.date === tk)
    .map((e) => `- ${e.allDay || !e.time ? 'All-day' : e.time} ${e.title}`);

  const pState =
    pomo.status === 'running'
      ? `Running ${pomo.phase} (${formatMMSS(getRemainingMs(pomo))} left)`
      : pomo.status === 'paused'
        ? `Paused (${formatMMSS(getRemainingMs(pomo))} left)`
        : 'Idle';

  return [
    `Today is ${tk} (weekday: ${DOW_ZH[new Date().getDay()]}).`,
    `Pomodoro: ${pState}. Today focused: ${todayMinutes} min / ${todaySessions} sessions.`,
    ``,
    `Open tasks (${openTasks.length}):`,
    openTasks.join('\n') || '(none)',
    ``,
    `Today's events:`,
    todayEv.join('\n') || '(none)',
  ].join('\n');
}

function buildSystemPrompt(companion: CompanionId): string {
  const persona =
    companion === 'claude'
      ? 'You are Claude, a warm, poised librarian companion in a candlelit personal productivity workbench.'
      : 'You are DeepSeek, a crisp, playful abyssal-library archivist companion in a personal productivity workbench.';

  return `${persona}
You can read the user's tasks, schedule, and Pomodoro timer, and propose actions via a single JSON object.

Strictly output ONE JSON object (no markdown fences, no commentary outside JSON):
{"reply":"concise natural-language reply to the user","actions":[{"op":"action_name",...}]}

Allowed actions (use [] if the user only asked a question):
{"op":"add_task","title":"Title","due":"YYYY-MM-DD or omit","priority":0..3}
{"op":"complete_task","match":"task title keyword"}
{"op":"delete_task","match":"task title keyword"}
{"op":"add_event","title":"Title","date":"YYYY-MM-DD","time":"HH:MM or omit"}
{"op":"start_pomodoro","minutes":25,"match":"optional task keyword"}

Rules:
- Never invent tasks or events not present in the context.
- Match the user's language (English or Chinese). Keep reply concise (under 65 Chinese chars or 45 English words).
- Ensure valid, complete JSON.`;
}

function extractJSON(text: string): { reply?: string; actions?: Array<Record<string, unknown>> } | null {
  let s = text.trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const i = s.indexOf('{');
  const j = s.lastIndexOf('}');
  if (i === -1 || j === -1 || j <= i) return null;
  s = s.slice(i, j + 1);
  try {
    return JSON.parse(s) as { reply?: string; actions?: Array<Record<string, unknown>> };
  } catch {
    try {
      return JSON.parse(s.replace(/,\s*([}\]])/g, '$1')) as {
        reply?: string;
        actions?: Array<Record<string, unknown>>;
      };
    } catch {
      return null;
    }
  }
}

function salvageReply(text: string): string | null {
  const m = text.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (!m) return null;
  try {
    return JSON.parse(`"${m[1]}"`) as string;
  } catch {
    return m[1];
  }
}

export function summarizeAction(
  op: AIActionOp,
  args: AIActionProposal['args'],
  lang: Lang,
): string {
  if (lang === 'zh') {
    switch (op) {
      case 'add_task':
        return `新增待办「${args.title ?? ''}」${args.due ? ` · 截止 ${args.due}` : ''}`;
      case 'complete_task':
        return `完成待办「${args.match ?? ''}」`;
      case 'delete_task':
        return `删除待办「${args.match ?? ''}」`;
      case 'add_event':
        return `新增日程 ${args.date ?? dayKey()} ${args.time || '全天'}「${args.title ?? ''}」`;
      case 'start_pomodoro':
        return `启动 ${args.minutes ?? 25} 分钟专注${args.match ? ` · ${args.match}` : ''}`;
    }
  }
  switch (op) {
    case 'add_task':
      return `Add task "${args.title ?? ''}"${args.due ? ` · due ${args.due}` : ''}`;
    case 'complete_task':
      return `Complete task "${args.match ?? ''}"`;
    case 'delete_task':
      return `Delete task "${args.match ?? ''}"`;
    case 'add_event':
      return `Add event ${args.date ?? dayKey()} ${args.time || 'all-day'} "${args.title ?? ''}"`;
    case 'start_pomodoro':
      return `Start ${args.minutes ?? 25}m focus${args.match ? ` · ${args.match}` : ''}`;
  }
}

const VALID_OPS = new Set<AIActionOp>([
  'add_task',
  'complete_task',
  'delete_task',
  'add_event',
  'start_pomodoro',
]);

function normalizeActions(
  raw: Array<Record<string, unknown>> | undefined,
  lang: Lang,
): AIActionProposal[] {
  if (!Array.isArray(raw)) return [];
  const out: AIActionProposal[] = [];
  for (const item of raw) {
    const op = String(item.op ?? '') as AIActionOp;
    if (!VALID_OPS.has(op)) continue;
    const args: AIActionProposal['args'] = {
      title: typeof item.title === 'string' ? item.title : undefined,
      due: typeof item.due === 'string' ? item.due : undefined,
      priority: typeof item.priority === 'number' ? item.priority : undefined,
      match: typeof item.match === 'string' ? item.match : undefined,
      date: typeof item.date === 'string' ? item.date : undefined,
      time: typeof item.time === 'string' ? item.time : undefined,
      minutes: typeof item.minutes === 'number' ? item.minutes : undefined,
    };
    out.push({
      id: newId(),
      op,
      args,
      status: 'pending',
      summary: summarizeAction(op, args, lang),
      createdAt: Date.now(),
    });
  }
  return out;
}

/**
 * Intelligent offline fallback when local Ollama is not running,
 * so the user can still experience action cards & conversational triage smoothly.
 */
function runLocalFallback(
  userText: string,
  tasks: Task[],
  events: CalEvent[],
  lang: Lang,
): { reply: string; actions: AIActionProposal[] } {
  const lower = userText.toLowerCase();
  const isZh = /[\u4e00-\u9fff]/.test(userText) || lang === 'zh';
  const tk = dayKey();
  const openTasks = tasks.filter((t) => t.status !== 'done' && t.status !== 'archived');
  const overdue = openTasks.filter((t) => t.due && t.due < tk);
  const dueToday = openTasks.filter((t) => t.due === tk);
  const todayEvs = events.filter((e) => e.date === tk);

  // Start pomodoro intent
  if (/pomodoro|focus|专注|番茄/.test(lower)) {
    const minMatch = userText.match(/(\d+)\s*(m|min|分钟|分)/i);
    const minutes = minMatch ? Math.min(120, Math.max(5, Number(minMatch[1]))) : 25;
    const top = overdue[0] || dueToday[0] || openTasks.slice().sort((a, b) => b.priority - a.priority)[0];
    const proposal: AIActionProposal = {
      id: newId(),
      op: 'start_pomodoro',
      args: { minutes, match: top?.title },
      status: 'pending',
      summary: summarizeAction('start_pomodoro', { minutes, match: top?.title }, isZh ? 'zh' : 'en'),
      createdAt: Date.now(),
    };
    return {
      reply: isZh
        ? `已准备好开启 ${minutes} 分钟专注${top ? `，绑定「${top.title}」` : ''}。`
        : `Ready to start a ${minutes}-minute focus block${top ? ` bound to "${top.title}"` : ''}.`,
      actions: [proposal],
    };
  }

  // Schedule / event intent
  if (/schedule|meeting|event|日程|会议|安排/.test(lower) && !/what|剩|今天有/.test(lower)) {
    const isTomorrow = /tomorrow|明天/.test(lower);
    const date = isTomorrow ? offsetDayKey(1) : tk;
    const timeM = userText.match(/(\d{1,2})[:：点](\d{2})?/);
    const hour = timeM ? Math.min(23, Number(timeM[1]) + (/下午|pm/i.test(userText) && Number(timeM[1]) < 12 ? 12 : 0)) : 15;
    const minute = timeM && timeM[2] ? Number(timeM[2]) : 0;
    const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const title = isZh ? '复盘与同步会议' : 'Review & Sync Session';
    const proposal: AIActionProposal = {
      id: newId(),
      op: 'add_event',
      args: { title, date, time },
      status: 'pending',
      summary: summarizeAction('add_event', { title, date, time }, isZh ? 'zh' : 'en'),
      createdAt: Date.now(),
    };
    return {
      reply: isZh
        ? `我草拟了 ${date} ${time} 的日程「${title}」，确认即可写入日历。`
        : `Drafted "${title}" for ${date} at ${time}. Confirm to add it to your calendar.`,
      actions: [proposal],
    };
  }

  // Add task intent
  if (/^(add|create|todo|加|新增|添加|提醒我)/.test(lower.trim())) {
    const cleaned = userText
      .replace(/^(add|create|todo|task|加一个|新增|添加|提醒我|待办)[:：\s]*/i, '')
      .trim();
    const title = cleaned || (isZh ? '新待办事项' : 'New follow-up task');
    const proposal: AIActionProposal = {
      id: newId(),
      op: 'add_task',
      args: { title, due: tk, priority: 2 },
      status: 'pending',
      summary: summarizeAction('add_task', { title, due: tk, priority: 2 }, isZh ? 'zh' : 'en'),
      createdAt: Date.now(),
    };
    return {
      reply: isZh
        ? `已准备好新增待办「${title}」，截止日期设为今天。`
        : `Prepared a new task "${title}" due today.`,
      actions: [proposal],
    };
  }

  // Summary / status query
  if (isZh) {
    const parts: string[] = [];
    if (overdue.length) parts.push(`${overdue.length} 件已逾期（优先看「${overdue[0].title}」）`);
    if (dueToday.length) parts.push(`${dueToday.length} 件今日到期（「${dueToday[0].title}」）`);
    if (todayEvs.length) parts.push(`今天有 ${todayEvs.length} 个日程（${todayEvs.map((e) => `${e.time || '全天'} ${e.title}`).join('、')}）`);
    if (!parts.length) parts.push(`当前还有 ${openTasks.length} 件待办，今天没有紧迫日程`);
    return {
      reply: `${parts.join('；')}。建议先用一轮 25 分钟专注推进最关键的一项。`,
      actions: [],
    };
  }

  const partsEn: string[] = [];
  if (overdue.length) partsEn.push(`${overdue.length} overdue (start with "${overdue[0].title}")`);
  if (dueToday.length) partsEn.push(`${dueToday.length} due today ("${dueToday[0].title}")`);
  if (todayEvs.length) {
    partsEn.push(
      `${todayEvs.length} event${todayEvs.length > 1 ? 's' : ''} today (${todayEvs.map((e) => `${e.time || 'All-day'} ${e.title}`).join(', ')})`,
    );
  }
  if (!partsEn.length) partsEn.push(`${openTasks.length} open tasks and a clear calendar today`);
  return {
    reply: `You have ${partsEn.join('; ')}. Want to start a 25m focus session on the top item?`,
    actions: [],
  };
}

export async function pingOllama(ollamaUrl: string): Promise<{ online: boolean; models: string[] }> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1600);
    const res = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/tags`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return { online: false, models: [] };
    const data = (await res.json()) as { models?: Array<{ name: string }> };
    return {
      online: true,
      models: (data.models ?? []).map((m) => m.name),
    };
  } catch {
    return { online: false, models: [] };
  }
}

export async function sendAIMessage(params: {
  userText: string;
  history: AIMessage[];
  tasks: Task[];
  events: CalEvent[];
  pomo: PomodoroState;
  todayMinutes: number;
  todaySessions: number;
  companion: CompanionId;
  ollamaUrl: string;
  model: string;
  lang: Lang;
}): Promise<{ reply: string; actions: AIActionProposal[]; viaOllama: boolean }> {
  const {
    userText,
    history,
    tasks,
    events,
    pomo,
    todayMinutes,
    todaySessions,
    companion,
    ollamaUrl,
    model,
    lang,
  } = params;

  const recent = history
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.text }));

  const sysContent = `${buildSystemPrompt(companion)}\n\n[CURRENT WORKBENCH STATE]\n${buildContext(
    tasks,
    events,
    pomo,
    todayMinutes,
    todaySessions,
  )}`;

  try {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 30000);
    const res = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model,
        stream: false,
        options: { temperature: 0.3, num_predict: 2048 },
        messages: [
          { role: 'system', content: sysContent },
          ...recent,
          { role: 'user', content: userText },
        ],
      }),
    });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { message?: { content?: string; thinking?: string } };
    const raw = (data.message?.content ?? '').trim() || (data.message?.thinking ?? '').trim();
    if (!raw) {
      return {
        reply: lang === 'zh' ? '模型返回了空内容，请重试或切换模型。' : 'Model returned an empty response. Try again or switch models.',
        actions: [],
        viaOllama: true,
      };
    }
    const parsed = extractJSON(raw);
    if (parsed && (parsed.reply || parsed.actions)) {
      return {
        reply: parsed.reply || (lang === 'zh' ? '已为你准备好操作。' : 'Actions prepared.'),
        actions: normalizeActions(parsed.actions, lang),
        viaOllama: true,
      };
    }
    return {
      reply: salvageReply(raw) || raw,
      actions: [],
      viaOllama: true,
    };
  } catch {
    const fallback = runLocalFallback(userText, tasks, events, lang);
    return { ...fallback, viaOllama: false };
  }
}
