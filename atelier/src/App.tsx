import { WorkbenchProvider, useWorkbench } from '@/context/WorkbenchContext';
import { AtelierLayout } from '@/components/AtelierLayout';
import { SanctuaryView } from '@/components/sanctuary/SanctuaryView';
import { CommandPalette } from '@/components/CommandPalette';
import { SettingsModal } from '@/components/SettingsModal';
import { ZenFocusOverlay } from '@/components/surfaces/PomodoroSurface';

function ToastStack() {
  const { toasts } = useWorkbench();
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="atelier-card pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-medium backdrop-blur-md animate-fade-up"
          style={{
            background: 'var(--bg-glass)',
            borderColor:
              toast.tone === 'ok'
                ? 'var(--accent-sage)'
                : toast.tone === 'warn'
                  ? 'var(--accent-vermilion)'
                  : 'var(--border-strong)',
            color: 'var(--ink-primary)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              background:
                toast.tone === 'ok'
                  ? 'var(--accent-sage)'
                  : toast.tone === 'warn'
                    ? 'var(--accent-vermilion)'
                    : 'var(--accent-brass)',
            }}
          />
          <span>{toast.text}</span>
        </div>
      ))}
    </div>
  );
}

function WorkbenchShell() {
  const { mode } = useWorkbench();
  return (
    <>
      {mode === 'atelier' ? <AtelierLayout /> : <SanctuaryView />}
      <div className="room-threshold-veil" aria-hidden="true" />
      <CommandPalette />
      <SettingsModal />
      <ZenFocusOverlay />
      <ToastStack />
    </>
  );
}

export function App() {
  return (
    <WorkbenchProvider>
      <WorkbenchShell />
    </WorkbenchProvider>
  );
}

export default App;
