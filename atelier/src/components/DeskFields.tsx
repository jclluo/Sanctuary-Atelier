import { useId, useRef, useState, type ReactNode } from 'react';
import { addDays } from 'date-fns';
import { CalendarDays, ChevronDown, Clock3 } from 'lucide-react';
import { useWorkbench } from '@/context/WorkbenchContext';
import { t } from '@/lib/i18n';
import { dayKey } from '@/lib/pomodoro';
import { displayDate } from '@/lib/calendar';
import { MonthGrid } from './MonthGrid';
import type { Lang, Priority, Task } from '@/types';

type Close = () => void;
function Picker({
  label,
  caption,
  children,
  disabled = false,
  icon,
}: {
  label: string;
  caption: string;
  children: (close: Close) => ReactNode;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const [show, setShow] = useState(false);
  const close = () => {
    panel.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  };
  return (
    <div className="desk-picker">
      <button
        type="button"
        disabled={disabled}
        className="field-trigger"
        ref={trigger}
        aria-label={label + ' · ' + caption}
        aria-expanded={show}
        popoverTarget={id}
      >
        {icon}
        <span>{caption}</span>
        <ChevronDown size={14} />
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        ref={panel}
        className="field-pop"
        onToggle={(e) => {
          const open = e.currentTarget.matches(':popover-open');
          setShow(open);
          if (!open) return;
          requestAnimationFrame(() => {
            const box = panel.current,
              button = trigger.current;
            if (!box || !button || !box.matches(':popover-open')) return;
            const r = button.getBoundingClientRect();
            box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, r.left)) + 'px';
            box.style.top =
              Math.max(
                8,
                r.bottom + box.offsetHeight + 12 > innerHeight ? r.top - box.offsetHeight - 6 : r.bottom + 6,
              ) + 'px';
            const focus =
              box.querySelector<HTMLElement>('[data-cursor=true], [aria-pressed=true],input') ||
              box.querySelector('button');
            focus?.focus({ preventScroll: true });
            if (focus) box.scrollTop = Math.max(0, focus.offsetTop - box.clientHeight / 2);
          });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            e.preventDefault();
            close();
          }
          if (e.key === 'Tab') {
            const items = e.currentTarget.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]),input');
            if (e.target === items[e.shiftKey ? 0 : items.length - 1]) close();
          }
        }}
      >
        {show && children(close)}
      </div>
    </div>
  );
}

type Field = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  label?: string;
  disabled?: boolean;
};
function useField(field: Field) {
  const [local, setLocal] = useState(field.defaultValue ?? '');
  return {
    value: field.value ?? local,
    set: (s: string) => {
      setLocal(s);
      field.onChange?.(s);
    },
    lang: useWorkbench().data.settings.lang,
  };
}

export function DateField(field: Field) {
  const { lang, value, set } = useField(field);
  const zh = lang === 'zh';
  const label = field.label || (zh ? '日期' : 'Date');
  const presets = zh ? ['今天', '明天', '下周'] : ['Today', 'Tomorrow', 'Next week'];
  const days = [0, 1, 7].map((n) => dayKey(addDays(new Date(), n)));
  return (
    <>
      {field.name && <input type="hidden" name={field.name} value={value} />}
      <Picker
        label={label}
        caption={
          value ? presets[days.indexOf(value)] || displayDate(value, lang) : zh ? '选择日期' : 'Pick date'
        }
        icon={<CalendarDays size={15} />}
      >
        {(close) => {
          function pick(iso: string) {
            set(iso);
            close();
          }
          return (
            <>
              <div className="preset-dates">
                {days.map((day, i) => (
                  <button type="button" key={day} onClick={() => pick(day)}>
                    {presets[i]}
                  </button>
                ))}
              </div>
              <MonthGrid value={value} lang={lang} onPick={pick} />
              {!field.required && (
                <button type="button" className="clear-field" onClick={() => pick('')}>
                  {zh ? '清除日期' : 'Clear date'}
                </button>
              )}
            </>
          );
        }}
      </Picker>
    </>
  );
}

function TimeOptions({
  value,
  onPick,
  optional,
  lang,
}: {
  value: string;
  onPick: (s: string) => void;
  optional: boolean;
  lang: Lang;
}) {
  const [hour, minute] = (value || '10:00').split(':');
  const [h, setH] = useState(hour),
    [m, setM] = useState(minute);
  const zh = lang === 'zh';
  return (
    <>
      <div className="time-columns">
        {[h, m].map((v, i) => (
          <div key={i}>
            <strong>{i ? (zh ? '分钟' : 'Minute') : zh ? '小时' : 'Hour'}</strong>
            <div
              role="group"
              aria-label={i ? (zh ? '分钟' : 'Minute') : zh ? '小时' : 'Hour'}
              ref={(el) => {
                if (el && !el.dataset.ready) {
                  el.dataset.ready = 'true';
                  el.scrollTop = Math.max(0, Number(v) * 32 - 64);
                }
              }}
            >
              {Array.from({ length: i ? 60 : 24 }, (_, n) => {
                const id = String(n).padStart(2, '0');
                const update = i ? setM : setH;
                return (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={id === v}
                    tabIndex={v === id ? 0 : -1}
                    onClick={() => update(id)}
                    onKeyDown={(e) => {
                      if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
                      e.preventDefault();
                      const next =
                        e.key === 'ArrowUp'
                          ? e.currentTarget.previousElementSibling
                          : e.currentTarget.nextElementSibling;
                      if (next instanceof HTMLButtonElement) {
                        next.focus();
                        next.click();
                      }
                    }}
                  >
                    {id}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="time-foot">
        {optional && (
          <button type="button" onClick={() => onPick('')}>
            {zh ? '清除' : 'Clear'}
          </button>
        )}
        <button type="button" onClick={() => onPick(h + ':' + m)}>
          {zh ? '确定' : 'Set'} · {h}:{m}
        </button>
      </div>
    </>
  );
}
export function TimeField(field: Field) {
  const { value, set, lang } = useField(field);
  return (
    <>
      {field.name && <input type="hidden" name={field.name} value={value} />}
      <Picker
        disabled={field.disabled}
        label={field.label || (lang === 'zh' ? '时间' : 'Time')}
        caption={value || '––:––'}
        icon={<Clock3 size={15} />}
      >
        {(close) => (
          <TimeOptions
            value={value}
            lang={lang}
            optional={!field.required}
            onPick={(s) => {
              set(s);
              close();
            }}
          />
        )}
      </Picker>
    </>
  );
}

export function ChoiceField({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: [string, string][];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <Picker label={label} caption={options.find((o) => o[0] === value)?.[1] || label}>
      {(close) => (
        <div className="desk-options">
          {options.map(([id, title]) => (
            <button
              type="button"
              key={id}
              aria-pressed={id === value}
              onClick={() => {
                onChange(id);
                close();
              }}
            >
              {title}
            </button>
          ))}
        </div>
      )}
    </Picker>
  );
}
export function TaskPicker() {
  const { data, bindPomoTask } = useWorkbench();
  const lang = data.settings.lang;
  const current = data.pomo.taskId || '';
  const open = data.tasks.filter(
    (task) => task.id === current || !['archived', 'done'].includes(task.status),
  );
  return (
    <ChoiceField
      label={t(lang, 'boundTask')}
      value={current}
      onChange={bindPomoTask}
      options={[
        ['', t(lang, 'noBoundTask')],
        ...open.map((task: Task): [string, string] => [task.id, task.title]),
      ]}
    />
  );
}
export function priorityLabel(lang: Lang, p: Priority) {
  return t(lang, (['priorityNone', 'priorityLow', 'priorityMed', 'priorityHigh'] as const)[p]);
}
export function PriorityField({
  value,
  defaultValue = 1,
  name,
  onChange,
}: {
  value?: Priority;
  defaultValue?: Priority;
  name?: string;
  onChange?: (p: Priority) => void;
}) {
  const lang = useWorkbench().data.settings.lang;
  const [local, setLocal] = useState(defaultValue);
  const active = value ?? local;
  return (
    <div role="group" aria-label={lang === 'zh' ? '优先级' : 'Priority'} className="priorities">
      {name && <input type="hidden" value={active} name={name} />}
      {([0, 1, 2, 3] as const).map((p) => (
        <button
          type="button"
          key={p}
          aria-pressed={active === p}
          onClick={() => {
            setLocal(p);
            onChange?.(p);
          }}
        >
          {priorityLabel(lang, p)}
        </button>
      ))}
    </div>
  );
}
