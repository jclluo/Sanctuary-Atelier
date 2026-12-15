import { lazy, memo, Suspense } from 'react';
import { skyFrames, type SkyScene } from '@/lib/rooms';

const SkyAtmosphere = lazy(() => import('./SkyAtmosphere'));

export const SkyArt = memo(function SkyArt({
  scene,
  pose,
  reaction = 0,
}: {
  scene: SkyScene;
  pose: number;
  reaction?: number;
}) {
  return (
    <div className="sky-art" aria-hidden="true">
      <img src={'/assets/scenes/' + skyFrames[scene][pose]} alt="" draggable={false} />
      <Suspense fallback={null}>
        <SkyAtmosphere scene={scene} pose={pose} reaction={reaction} />
      </Suspense>
    </div>
  );
});
