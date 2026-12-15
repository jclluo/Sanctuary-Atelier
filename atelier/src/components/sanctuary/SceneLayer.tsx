import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

// Keep the outgoing artwork mounted only while it supplies the background for the dissolve.
export function SceneLayer({
  active,
  kind,
  covered = false,
  children,
}: {
  active: boolean;
  covered?: boolean;
  kind: 'room' | 'pose' | 'banner' | 'frame';
  children: ReactNode;
}) {
  const [retained, setRetained] = useState(active);
  const layer = useRef<HTMLDivElement>(null);
  const previous = useRef(active);
  const interrupted = useRef<number | null>(null);
  const pose = kind === 'pose';
  const banner = kind === 'banner';
  useLayoutEffect(() => {
    const el = layer.current;
    if (!el) return;
    if (covered) {
      previous.current = active;
      interrupted.current = null;
      setRetained(active);
      return;
    }
    if (previous.current === active) return;
    previous.current = active;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRetained(active);
      return;
    }
    if (active) setRetained(true);
    const from = interrupted.current;
    interrupted.current = null;
    const still = { opacity: 1, transform: 'none', filter: 'none' };
    // Alternate paintings share a camera. Crossfade them without moving the scenery.
    const frames = kind === 'frame'
      ? active ? [{ opacity: from ?? 0 }, still] : [still, still]
      : pose
      ? active
        ? [{ opacity: from ?? 0, transform: 'translateY(3px)', filter: 'blur(2px)' }, still]
        : [
            { ...still, opacity: from ?? 1 },
            { opacity: 0, transform: 'translateY(-2px)', filter: 'blur(2px)' },
          ]
      : active
        ? [{ opacity: from ?? 0, transform: 'scale(1.035)' }, still]
        : [still, { opacity: 1, transform: 'scale(1.018)' }];
    const animation = el.animate(frames, {
      duration: pose ? (active ? 500 : 300) : kind === 'frame' ? 520 : 850,
      delay: pose && active ? 165 : 0,
      easing: !pose || active ? 'cubic-bezier(.25,.62,.25,1)' : 'ease-in-out',
      fill: 'both',
    });
    animation.onfinish = () => {
      if (active) animation.cancel();
      else setRetained(false);
    };
    return () => {
      // Reverse a partially completed dissolve at the current mix, even on rapid clicks.
      if (animation.playState === 'running') {
        const progress = animation.effect?.getComputedTiming().progress ?? 0;
        const start = from ?? (active ? 0 : 1);
        interrupted.current = start + ((active ? 1 : 0) - start) * progress;
      }
      animation.cancel();
    };
  }, [active, pose, covered, kind]);
  if (!active && !retained) return null;
  return (
    <div
      ref={layer}
      data-layer={kind}
      data-current-room={active}
      inert={!active || banner}
      className="absolute inset-0"
      style={{
        zIndex: pose ? 20 : banner ? (active ? -3 : -4) : active ? 2 : 1,
        pointerEvents: pose || banner || !active ? 'none' : undefined,
      }}
    >
      {children}
    </div>
  );
}
