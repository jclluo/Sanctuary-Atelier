import { skyFrames } from './rooms';
import type { SanctuaryScene } from '@/types';

const decodedCache = new Map<string, HTMLImageElement>();
const inflightLoads = new Map<string, Promise<HTMLImageElement | null>>();

const SCENE_CORE_ASSETS: Record<SanctuaryScene, readonly string[]> = {
  'cloud-atlas': ['/assets/scenes/' + skyFrames['cloud-atlas'][0]],
  'first-snow': ['/assets/scenes/' + skyFrames['first-snow'][0]],
  'claude-desk': [
    '/assets/scenes/claude/library.jpg',
    '/assets/scenes/claude/library_fg_mask.png',
    '/assets/scenes/claude/rig/A_body.png',
    '/assets/scenes/claude/rig/A_blink_skin.png',
    '/assets/portraits/claude/normal.jpg',
    '/assets/portraits/claude/smiling.jpg',
  ],
  'whale-bedroom': [
    '/assets/scenes/whale/bedroom.jpg',
    '/assets/scenes/whale/bedroom_fg_mask.png',
    '/assets/scenes/whale/window_layers/water_bg.png',
    '/assets/scenes/whale/window_layers/whale.png',
    '/assets/scenes/whale/window_layers/jelly_0.png',
    '/assets/scenes/whale/window_layers/jelly_1.png',
    '/assets/scenes/whale/window_layers/jelly_2.png',
    '/assets/scenes/whale/window_layers/jelly_3.png',
    '/assets/scenes/whale/window_layers/jelly_4.png',
    '/assets/scenes/whale/window_layers/jelly_5.png',
    '/assets/scenes/whale/rig/A_body.png',
    '/assets/scenes/whale/rig/A_tail.png',
    '/assets/scenes/whale/rig/A_blink_skin.png',
    '/assets/scenes/whale/rig/A_bangs.png',
    '/assets/portraits/deepseek/normal.jpg',
    '/assets/portraits/deepseek/smiling.jpg',
  ],
  'claude-reading': [
    '/assets/scenes/reading-bg.webp',
    '/assets/scenes/reading-eye.png',
    '/assets/scenes/reading-mapA.webp',
    '/assets/scenes/reading-mapB.webp',
  ],
};

const SCENE_SECONDARY_ASSETS: Record<SanctuaryScene, readonly string[]> = {
  'claude-desk': [
    '/assets/scenes/claude/rig/B_body.png',
    '/assets/scenes/claude/rig/B_blink_skin.png',
    '/assets/scenes/claude/rig/C_body.png',
    '/assets/scenes/claude/rig/C_blink_skin.png',
    '/assets/portraits/claude/blushing.jpg',
    '/assets/portraits/claude/pouting.jpg',
    '/assets/portraits/claude/reading.jpg',
  ],
  'whale-bedroom': [
    '/assets/scenes/whale/rig/C_body.png',
    '/assets/scenes/whale/rig/C_tail.png',
    '/assets/scenes/whale/rig/C_blink_skin.png',
    '/assets/scenes/whale/rig/C_bangs.png',
    '/assets/scenes/whale/rig/C_legL.png',
    '/assets/scenes/whale/rig/C_legR.png',
    '/assets/scenes/whale/rig/D_body.png',
    '/assets/scenes/whale/rig/D_tail.png',
    '/assets/scenes/whale/rig/D_blink_skin.png',
    '/assets/scenes/whale/rig/D_bangs.png',
    '/assets/portraits/deepseek/blushing.jpg',
    '/assets/portraits/deepseek/pouting.jpg',
  ],
  'cloud-atlas': skyFrames['cloud-atlas'].slice(1).map((file) => '/assets/scenes/' + file),
  'first-snow': skyFrames['first-snow'].slice(1).map((file) => '/assets/scenes/' + file),
  'claude-reading': [],
};

export function getCachedImage(src: string): HTMLImageElement | null {
  return decodedCache.get(src) ?? null;
}

export function loadCachedImage(src: string): Promise<HTMLImageElement | null> {
  const cached = decodedCache.get(src);
  if (cached) return Promise.resolve(cached);

  const existing = inflightLoads.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    const finish = (ok: boolean) => {
      inflightLoads.delete(src);
      if (ok && img.naturalWidth > 0) {
        decodedCache.set(src, img);
        resolve(img);
      } else {
        resolve(null);
      }
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        void img.decode().then(
          () => finish(true),
          () => finish(true),
        );
      } else {
        finish(true);
      }
    };
    img.onerror = () => finish(false);
    img.src = src;
  });

  inflightLoads.set(src, promise);
  return promise;
}

export function areSceneAssetsReady(scene: SanctuaryScene): boolean {
  return SCENE_CORE_ASSETS[scene].every((src) => decodedCache.has(src));
}

export async function preloadSceneAssets(scene: SanctuaryScene, timeoutMs = 2400): Promise<void> {
  const core = SCENE_CORE_ASSETS[scene];
  const allLoaded = Promise.all(core.map((src) => loadCachedImage(src))).then(() => undefined);
  await Promise.race([
    allLoaded,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, timeoutMs);
    }),
  ]);
  // Kick off secondary poses and portraits quietly in the background
  for (const src of SCENE_SECONDARY_ASSETS[scene]) {
    void loadCachedImage(src);
  }
}

export function warmCompanionAssets(activeScene: SanctuaryScene): () => void {
  const run = () => {
    for (const src of SCENE_CORE_ASSETS[activeScene]) void loadCachedImage(src);
    // Keep the original pair warm for a swap. The sky rooms need just their own extra poses.
    const next = activeScene === 'whale-bedroom' ? SCENE_CORE_ASSETS['claude-desk']
      : activeScene === 'claude-desk' || activeScene === 'claude-reading' ? SCENE_CORE_ASSETS['whale-bedroom']
      : SCENE_SECONDARY_ASSETS[activeScene];
    for (const src of next) void loadCachedImage(src);
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(run, { timeout: 2500 });
    return () => win.cancelIdleCallback?.(id);
  }
  const timer = window.setTimeout(run, 1600);
  return () => window.clearTimeout(timer);
}
