import { lazy, Suspense, useLayoutEffect, useState } from 'react';
import { WorkbenchProvider, useWorkbench } from '@/context/WorkbenchContext';
import { AtelierLayout } from '@/components/AtelierLayout';
import { CommandPalette } from '@/components/CommandPalette';
import { ZenFocusOverlay } from '@/components/surfaces/PomodoroSurface';

const SanctuaryView = lazy(async () => ({
  default: (await import('@/components/sanctuary/SanctuaryView')).SanctuaryView,
}));
const SettingsModal = lazy(async () => ({
  default: (await import('@/components/SettingsModal')).SettingsModal,
}));

function SaveStatusBanner() {
  const { saveState, retrySave, data } = useWorkbench();
  if (saveState.status === 'saved' || saveState.status === 'saving') return null;
  const zh = data.settings.lang === 'zh';
  const isCorrupt = saveState.status === 'corrupt';
  const label = isCorrupt
    ? zh
      ? `检测到 workbench.json 损坏${saveState.quarantineFile ? `（已隔离至 ${saveState.quarantineFile}）` : ''}，已停止写入以保护备份。`
      : `workbench.json is corrupt${saveState.quarantineFile ? ` (moved to ${saveState.quarantineFile})` : ''}. Saves are paused to protect backups.`
    : zh
      ? `尚未保存到磁盘，正在重试（第 ${Math.max(1, saveState.retryCount)} 次）…`
      : `Not saved to disk — retrying (attempt ${Math.max(1, saveState.retryCount)})…`;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="pointer-events-auto fixed bottom-5 left-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium backdrop-blur-md"
      style={{
        background: 'var(--bg-glass)',
        borderColor: 'var(--accent-vermilion)',
        color: 'var(--ink-primary)',
        boxShadow: 'var(--shadow-float)',
      }}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ background: 'var(--accent-vermilion)' }}
      />
      <span className="leading-snug">{label}</span>
      {!isCorrupt && (
        <button
          type="button"
          onClick={retrySave}
          className="shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors hover:border-[var(--accent-brass)] cursor-pointer"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-default)',
            color: 'var(--ink-primary)',
          }}
        >
          {zh ? '立即重试' : 'Retry'}
        </button>
      )}
    </div>
  );
}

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

// Keep both trees alive only for the crossing. The desk and the interactive
// scene share the same 1024 x 572 coordinates, even on a cropped phone banner.
function Workspace() {
  const { mode, data, surface } = useWorkbench();
  const [settled, setSettled] = useState(mode);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const crossing = mode !== settled;
  const entering = mode === 'sanctuary';

  useLayoutEffect(() => {
    if (!crossing || !layer) return;
    const stage = layer.querySelector<HTMLElement>('[data-sanctuary-stage]');
    const desk = document.querySelector<HTMLElement>('.desk');
    const banner = desk?.querySelector<HTMLElement>('.dashboard .banner');
    const art = banner?.querySelector<HTMLElement>('[data-current-room="true"] .room-stage');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!stage || reduced || !stage.animate) {
      setSettled(mode);
      return;
    }
    const animations: Animation[] = [];
    let active = true;
    const finish = () => {
      if (active) setSettled(mode);
    };
    const frame = requestAnimationFrame(() => {
      const direction = entering ? 'normal' : 'reverse';
      const timing: KeyframeAnimationOptions = {
        duration: entering ? 790 : 640,
        easing: entering ? 'cubic-bezier(.33,0,.15,1)' : 'cubic-bezier(.25,0,.62,1)',
        direction,
        fill: 'both',
      };
      const bounds = banner?.getBoundingClientRect();
      const src = art?.getBoundingClientRect();
      const dst = stage.getBoundingClientRect();
      if (
        desk &&
        banner &&
        src &&
        art &&
        bounds &&
        src.width &&
        bounds.bottom > 0 &&
        data.settings.sanctuaryScene !== 'claude-reading'
      ) {
        const transform = (rect: DOMRect) =>
          'translate(' + rect.x + 'px,' + rect.y + 'px) scale(' + rect.width / 1024 + ')';
        const top = Math.max(0, bounds.top);
        const bottom = bounds.bottom - parseFloat(getComputedStyle(banner).paddingBottom);
        const height = Math.max(1, bottom - top);
        // The vertical feather follows the visible banner. The horizontal
        // feather follows the moving stage so it never reveals a hard seam.
        const crop = 'linear-gradient(180deg, transparent, black 13%, black 79%, transparent)';
        const edge =
          'linear-gradient(90deg, transparent, black 14%, black), linear-gradient(0deg, transparent, black 10%, black)';
        animations.push(
          desk.animate([{ opacity: 1 }, { offset: 0.48, opacity: 0 }, { opacity: 0 }], timing),
          // Move the outgoing canvas in sync during the short crossfade.
          art.animate(
            [
              { opacity: 1, transform: 'translate(0px, 0px) scale(' + src.width / 1024 + ')' },
              { offset: 0.14, opacity: 0 },
              {
                opacity: 0,
                transform:
                  'translate(' +
                  (dst.x - src.x) +
                  'px,' +
                  (dst.y - src.y) +
                  'px) scale(' +
                  dst.width / 1024 +
                  ')',
              },
            ],
            timing,
          ),
          layer.animate(
            [
              {
                maskSize: '100% ' + height * 1.25 + 'px',
                maskPosition: '0px ' + (top - height * 0.13) + 'px',
                opacity: 0,
              },
              { offset: 0.12, opacity: 1 },
              {
                maskSize: '100% ' + innerHeight * 1.7 + 'px',
                maskPosition: '0px ' + -innerHeight * 0.3 + 'px',
                opacity: 1,
              },
            ].map((frame) => ({ ...frame, maskImage: crop, maskRepeat: 'no-repeat' })),
            timing,
          ),
          stage.animate(
            [
              { transform: transform(src), maskPosition: '0px 0px, 0px 100%', boxShadow: 'none' },
              { offset: 0.72, maskPosition: '0px 0px, 0px 100%' },
              {
                transform: transform(dst),
                maskPosition: '-300px 0px, 0px 0%',
                boxShadow: getComputedStyle(stage).boxShadow,
              },
            ].map((frame) => ({
              ...frame,
              maskImage: edge,
              maskSize: '200% 100%, 100% 200%',
              maskComposite: 'intersect',
              maskRepeat: 'no-repeat',
            })),
            timing,
          ),
        );
        for (const el of layer.querySelectorAll('.living-bar, [data-room-tools]')) {
          animations.push(el.animate([{ opacity: 0 }, { offset: 0.65, opacity: 0 }, { opacity: 1 }], timing));
        }
      } else {
        animations.push(layer.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, duration: 250 }));
      }
      void Promise.all(animations.map((a) => a.finished)).then(finish, finish);
    });
    window.addEventListener('resize', finish);
    return () => {
      active = false;
      window.removeEventListener('resize', finish);
      cancelAnimationFrame(frame);
      animations.forEach((a) => a.cancel());
    };
  }, [crossing, mode, entering, layer, data.settings.sanctuaryScene, surface]);

  return (
    <>
      {(!entering || crossing) && (
        <div className="h-full" inert={crossing}>
          <AtelierLayout />
        </div>
      )}
      {(entering || crossing) && (
        <Suspense fallback={null}>
          <div
            ref={setLayer}
            className="absolute inset-0 z-10"
            inert={crossing}
            style={{ opacity: crossing && entering ? 0 : 1 }}
          >
            <SanctuaryView />
          </div>
        </Suspense>
      )}
    </>
  );
}

function SceneLoadingVeil() {
  const { sceneTransition } = useWorkbench();
  if (!sceneTransition) return null;
  return (
    <div
      className="scene-loading-veil"
      data-active={sceneTransition.active ? 'true' : 'false'}
      data-loading={sceneTransition.loading ? 'true' : 'false'}
      data-target={sceneTransition.targetPalette}
      aria-hidden="true"
    />
  );
}

function WorkbenchShell() {
  const { settingsOpen } = useWorkbench();
  return (
    <>
      <div className="h-full bg-[var(--sanctuary-backdrop)]">
        <Workspace />
      </div>
      <div className="room-threshold-veil" aria-hidden="true" />
      <SceneLoadingVeil />
      <CommandPalette />
      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal />
        </Suspense>
      )}
      <ZenFocusOverlay />
      <SaveStatusBanner />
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
