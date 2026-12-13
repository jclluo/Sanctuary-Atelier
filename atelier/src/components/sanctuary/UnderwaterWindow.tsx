import { useEffect, useRef } from 'react';
import { getCachedImage, loadCachedImage } from '@/lib/sceneAssets';

export interface UnderwaterWindowProps {
  /** Base URL path to the extracted 2.5D layer folder (contains water_bg.png, whale.png, jelly_0..5.png) */
  layersBasePath?: string;
  /** Center X on the 1024x572 stage (default 656) */
  cx?: number;
  /** Center Y on the 1024x572 stage (default 186.5) */
  cy?: number;
  /** Diameter of the circular canvas in px (default 340) */
  size?: number;
  /** Global animation speed multiplier (default 1.0) */
  speed?: number;
  /** Optional className */
  className?: string;
}

interface JellyConfig {
  file: string;
  x: number;
  y: number;
  w: number;
  h: number;
  phase: number;
  driftAmpY: number;
  driftAmpX: number;
  driftSpeed: number;
  pulseSpeed: number;
  glowAlpha: number;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
  isBubble: boolean;
}

interface Fish {
  ox: number;
  oy: number;
  len: number;
  phase: number;
}

interface FishSchool {
  baseY: number;
  speed: number;
  dir: 1 | -1;
  startX: number;
  alpha: number;
  fish: Fish[];
}

// One ocean timeline for the dashboard preview and the full room.
let oceanStart: number | undefined;
const WHALE_META = { file: 'whale.png', w: 152, h: 74 };

const JELLIES_META: JellyConfig[] = [
  {
    file: 'jelly_0.png',
    x: 103,
    y: 161,
    w: 44,
    h: 56,
    phase: 0.2,
    driftAmpY: 6.5,
    driftAmpX: 2.8,
    driftSpeed: 0.36,
    pulseSpeed: 1.05,
    glowAlpha: 0.22,
  },
  {
    file: 'jelly_1.png',
    x: 69,
    y: 186,
    w: 30,
    h: 42,
    phase: 1.8,
    driftAmpY: 5.5,
    driftAmpX: 2.2,
    driftSpeed: 0.31,
    pulseSpeed: 0.96,
    glowAlpha: 0.16,
  },
  {
    file: 'jelly_2.png',
    x: 108,
    y: 215,
    w: 37,
    h: 31,
    phase: 3.3,
    driftAmpY: 4.8,
    driftAmpX: 2.4,
    driftSpeed: 0.39,
    pulseSpeed: 1.14,
    glowAlpha: 0.15,
  },
  {
    file: 'jelly_3.png',
    x: 57,
    y: 228,
    w: 39,
    h: 31,
    phase: 4.7,
    driftAmpY: 4.2,
    driftAmpX: 1.8,
    driftSpeed: 0.29,
    pulseSpeed: 1.02,
    glowAlpha: 0.13,
  },
  {
    file: 'jelly_4.png',
    x: 79,
    y: 249,
    w: 35,
    h: 33,
    phase: 2.5,
    driftAmpY: 3.8,
    driftAmpX: 1.6,
    driftSpeed: 0.26,
    pulseSpeed: 0.92,
    glowAlpha: 0.1,
  },
  {
    file: 'jelly_5.png',
    x: 55,
    y: 170,
    w: 24,
    h: 24,
    phase: 5.4,
    driftAmpY: 3.5,
    driftAmpX: 1.5,
    driftSpeed: 0.33,
    pulseSpeed: 1.08,
    glowAlpha: 0.09,
  },
];

/**
 * Hybrid 2.5D Painterly Underwater Window (Plan B + Plan A lighting/caustics).
 *
 * Preserves 100% of the high-res original painted artwork (ocean surface waves,
 * humpback whale, 6 translucent jellyfish, deep-sea rock bed) while animating:
 * - Real-time horizontal refraction ripple on the painted ocean ceiling waves
 * - Subtle multi-strip body/tail undulation & caustic dorsal shimmer on the painted whale
 * - Independent breathing pulse, vertical drift, and flowing tentacle shear on each painted jellyfish
 * - Volumetric god rays, shimmering caustic web, distant silver fish, underwater dust motes & micro-bubbles
 */
export function UnderwaterWindow({
  layersBasePath = './window_layers',
  cx = 656,
  cy = 186.5,
  size = 340,
  speed = 1,
  className = '',
}: UnderwaterWindowProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(3, Math.max(1.6, (window.innerWidth / 1024) * window.devicePixelRatio));
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const S = size;
    const scaleFactor = S / 340;
    const base = layersBasePath.replace(/\/$/, '');

    // Deterministic underwater dust motes + gently rising micro-bubbles
    const motes: DustMote[] = Array.from({ length: 48 }, (_, i) => {
      const s1 = ((i * 9301 + 49297) % 233280) / 233280;
      const s2 = ((i * 4253 + 17293) % 233280) / 233280;
      const s3 = ((i * 7919 + 31337) % 233280) / 233280;
      const isBubble = i < 18;
      return {
        x: S * (0.08 + s1 * 0.84),
        y: s2 * S,
        r: isBubble ? 0.65 + s3 * 1.25 : 0.45 + s3 * 0.85,
        vx: isBubble ? 0 : (s1 - 0.5) * 2.4,
        vy: isBubble ? -(3.8 + s3 * 6.5) : -(0.9 + s3 * 1.6),
        phase: s2 * Math.PI * 2,
        alpha: isBubble ? 0.14 + s3 * 0.24 : 0.08 + s3 * 0.14,
        isBubble,
      };
    });

    const schools: FishSchool[] = [
      {
        baseY: S * 0.36,
        speed: 6.2,
        dir: 1,
        startX: S * 0.18,
        alpha: 0.24,
        fish: [
          { ox: 0, oy: 0, len: 4.8, phase: 0.0 },
          { ox: -8, oy: 3.5, len: 4.0, phase: 1.0 },
          { ox: -14, oy: -2.5, len: 4.4, phase: 2.1 },
          { ox: -22, oy: 1.8, len: 3.5, phase: 3.2 },
        ],
      },
      {
        baseY: S * 0.44,
        speed: 4.8,
        dir: -1,
        startX: S * 0.72,
        alpha: 0.17,
        fish: [
          { ox: 0, oy: 0, len: 3.8, phase: 0.6 },
          { ox: 7, oy: 2.6, len: 3.3, phase: 1.8 },
          { ox: 13, oy: -2.0, len: 3.5, phase: 2.9 },
        ],
      },
    ];

    let waterBgImg: HTMLImageElement | null = getCachedImage(`${base}/water_bg.png`);
    let whaleImg: HTMLImageElement | null = getCachedImage(`${base}/${WHALE_META.file}`);
    const jellyImgs: (HTMLImageElement | null)[] = JELLIES_META.map((j) => getCachedImage(`${base}/${j.file}`));
    let cancelled = false;

    const ready = Promise.allSettled([
      waterBgImg
        ? Promise.resolve()
        : loadCachedImage(`${base}/water_bg.png`).then((img) => {
            if (!cancelled) waterBgImg = img;
          }),
      whaleImg
        ? Promise.resolve()
        : loadCachedImage(`${base}/${WHALE_META.file}`).then((img) => {
            if (!cancelled) whaleImg = img;
          }),
      ...JELLIES_META.map((j, idx) =>
        jellyImgs[idx]
          ? Promise.resolve()
          : loadCachedImage(`${base}/${j.file}`).then((img) => {
              if (!cancelled) jellyImgs[idx] = img;
            }),
      ),
    ]);

    function drawPaintedBackdropWithWaveRipple(t: number) {
      if (!ctx) return;
      if (!waterBgImg) {
        const g = ctx.createRadialGradient(S * 0.5, S * 0.08, 10, S * 0.5, S * 0.5, S * 0.58);
        g.addColorStop(0, '#2a6f8f');
        g.addColorStop(0.55, '#0d2233');
        g.addColorStop(1, '#07131e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, S, S);
        return;
      }

      // Draw full painted backdrop first
      ctx.drawImage(waterBgImg, 0, 0, S, S);

      // Apply subtle real-time horizontal refraction wave across the painted upper surface ripples (y = 0..125)
      const waveZoneH = Math.round(126 * scaleFactor);
      const stripH = 2;
      const srcScaleY = waterBgImg.naturalHeight / S;
      const srcW = waterBgImg.naturalWidth;
      for (let y = 0; y < waveZoneH; y += stripH) {
        const normY = y / waveZoneH;
        const envelope = Math.pow(1 - normY, 1.35);
        const dx =
          (Math.sin(t * 1.05 + y * 0.14) * 3.0 + Math.sin(t * 0.72 - y * 0.07) * 1.8) *
          envelope *
          scaleFactor;
        ctx.drawImage(waterBgImg, 0, y * srcScaleY, srcW, (stripH + 0.6) * srcScaleY, dx, y, S, stripH + 0.6);
      }
    }

    function drawVolumetricLighting(t: number) {
      if (!ctx) return;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Soft god rays aligned with the original painting's upper light shafts
      const rays = [
        { topX: S * 0.47, w: 38, slant: -28, phase: 0.0, alpha: 0.095 },
        { topX: S * 0.57, w: 54, slant: -14, phase: 1.8, alpha: 0.115 },
        { topX: S * 0.66, w: 34, slant: 6, phase: 3.4, alpha: 0.085 },
        { topX: S * 0.39, w: 28, slant: -44, phase: 4.9, alpha: 0.065 },
      ];
      for (const ray of rays) {
        const sway = Math.sin(t * 0.38 + ray.phase) * 17 * scaleFactor;
        const pulse = 1.14 + 0.68 * Math.sin(t * 0.49 + ray.phase * 1.3);
        const xTop = ray.topX + sway;
        const xBot = xTop + ray.slant * scaleFactor + sway * 1.15;
        const g = ctx.createLinearGradient(xTop, 0, xBot, S * 0.84);
        g.addColorStop(0.0, `rgba(170, 236, 255, ${(ray.alpha * pulse).toFixed(3)})`);
        g.addColorStop(0.38, `rgba(82, 178, 212, ${(ray.alpha * 0.55 * pulse).toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(13, 34, 51, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(xTop - ray.w * 0.32, 0);
        ctx.lineTo(xTop + ray.w * 0.32, 0);
        ctx.lineTo(xBot + ray.w * 1.15, S * 0.88);
        ctx.lineTo(xBot - ray.w * 1.15, S * 0.88);
        ctx.closePath();
        ctx.fill();
      }

      // Shimmering caustic light patches rippling under the surface waves
      for (let i = 0; i < 6; i++) {
        const cxC = S * (0.26 + i * 0.11) + Math.sin(t * 0.42 + i * 1.6) * 14 * scaleFactor;
        const cyC = S * (0.1 + (i % 2) * 0.07) + Math.cos(t * 0.33 + i * 2.1) * 6 * scaleFactor;
        const rx = (22 + (i % 3) * 10) * scaleFactor;
        const ry = (5.5 + (i % 2) * 2.5) * scaleFactor;
        const a = 0.15 + 0.085 * Math.sin(t * 1.05 + i * 2.0);
        const g = ctx.createRadialGradient(cxC, cyC, 0.5, cxC, cyC, rx);
        g.addColorStop(0, `rgba(205, 244, 255, ${a.toFixed(3)})`);
        g.addColorStop(0.6, `rgba(90, 185, 218, ${(a * 0.4).toFixed(3)})`);
        g.addColorStop(1, 'rgba(42, 111, 143, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cxC, cyC, rx, ry, -0.05 + Math.sin(t * 0.25 + i) * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // The turn happens outside the aperture. The return pass is farther away.
    const skin = document.createElement('canvas');
    const { w, h } = WHALE_META;
    skin.width = w * 3;
    skin.height = h * 3;
    const paint = skin.getContext('2d');
    paint?.scale(3, 3);
    function drawPaintedWhale(t: number) {
      if (!ctx || !paint || !whaleImg) return;
      const phase = (t + 16) % 86;
      const far = phase >= 48;
      const u = far ? (phase - 48) / 38 : phase / 48;
      const depth = Math.sin(u * Math.PI);
      const size = far ? 0.56 + 0.12 * depth : 0.83 + 0.21 * depth;
      const x = far ? -60 + 460 * u : 422 - 504 * u;
      const y = (far ? 151 : 204) + Math.sin(u * Math.PI * 2 + 0.9) * 19 + Math.sin(t * 1.1) * 1.8;
      const beat = t * 1.14;
      paint.clearRect(0, 0, w, h);
      paint.drawImage(whaleImg, 0, 0, w, h);
      // Keep the moving surface reflection inside the painted silhouette.
      paint.save();
      paint.globalCompositeOperation = 'source-atop';
      paint.scale(1, 0.36);
      const glint = w * (0.36 + 0.32 * Math.sin(t * 0.52));
      const sheen = paint.createRadialGradient(glint, 35, 0, glint, 35, 48);
      sheen.addColorStop(0, 'rgba(117,220,246,.35)');
      sheen.addColorStop(1, 'rgba(44,144,200,0)');
      paint.fillStyle = sheen;
      paint.fillRect(0, 0, w, 105);
      paint.restore();

      ctx.save();
      ctx.scale(scaleFactor, scaleFactor);
      ctx.translate(x, y);
      ctx.scale(far ? -size : size, size);
      ctx.rotate(-0.068 * Math.cos(u * Math.PI * 2 + 0.9) + 0.025 * Math.sin(beat));
      ctx.globalAlpha = far ? 0.56 : 0.93;
      for (let i = 0; i < 76; i++) {
        const p = i / 75;
        const tail = Math.max(0, (p - 0.32) / 0.68);
        const flex = Math.sin(beat - p * 4.2) * tail * tail * 10 + Math.sin(beat - p * 3) * p * 2;
        ctx.drawImage(skin, i * 6, 0, 6.75, skin.height, i * 2 - w / 2, flex - h / 2, 2.25, h);
      }
      ctx.restore();
    }

    function drawPaintedJellyfish(j: JellyConfig, img: HTMLImageElement, t: number) {
      if (!ctx) return;
      const cycle = t * j.pulseSpeed * 1.84 + j.phase;
      // Fast contraction followed by a longer relaxation and a delayed upward kick.
      const pulse = Math.pow(0.5 + 0.5 * Math.cos(cycle), 2);
      const kick = Math.sin(cycle - 0.6);
      const bobY = (Math.sin(t * j.driftSpeed + j.phase) * j.driftAmpY * 2.25 - kick * 2.8) * scaleFactor;
      const driftX =
        (Math.cos(t * j.driftSpeed * 0.61 + j.phase) * j.driftAmpX * 3.4 + kick * 1.8) * scaleFactor;
      const tilt = Math.sin(t * 0.42 + j.phase) * 0.135;

      const cxJ = (j.x + j.w * 0.5) * scaleFactor + driftX;
      const cyJ = (j.y + j.h * 0.32) * scaleFactor + bobY;
      const w = j.w * scaleFactor;
      const h = j.h * scaleFactor;

      // Subtle bell squash-and-stretch breathing
      const sx = 1.055 - pulse * 0.17;
      const sy = 0.97 + pulse * 0.107;

      ctx.save();
      ctx.translate(cxJ, cyJ);
      ctx.rotate(tilt);

      // Soft breathing bioluminescent glow behind bell
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const glowR = w * 0.8;
      const ga = j.glowAlpha * (0.86 + 1.25 * pulse);
      const halo = ctx.createRadialGradient(w * 0.16, -h * 0.09, 1, w * 0.16, -h * 0.09, glowR);
      halo.addColorStop(0, `rgba(170, 236, 255, ${ga.toFixed(3)})`);
      halo.addColorStop(1, 'rgba(42, 111, 143, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(w * 0.16, -h * 0.09, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Multi-strip vertical draw: top 38% (bell) pulses cleanly, bottom 62% (tentacles) sways gracefully
      const strips = 24;
      const shSrc = img.naturalHeight / strips;
      const dh = (h * sy) / strips;

      const topY = -h * 0.32 * sy;

      for (let s = 0; s < strips; s++) {
        const p = s / (strips - 1);
        const tentacleMask = Math.max(0, (p - 0.34) / 0.66);
        const drawW = w * (sx + (1 - sx) * tentacleMask);
        const swayX =
          (Math.sin(cycle - p * 5.4) * 0.11 + Math.cos(t * 1.24 - p * 4) * 0.06) *
          w *
          tentacleMask *
          tentacleMask;
        ctx.drawImage(
          img,
          0,
          s * shSrc,
          img.naturalWidth,
          shSrc * (1 + 0.28 / dh),
          -drawW * 0.5 + swayX,
          topY + s * dh,
          drawW,
          dh + 0.28,
        );
      }

      ctx.restore();
    }

    function drawFishSchools(t: number) {
      if (!ctx) return;
      ctx.save();
      for (const sc of schools) {
        const span = S + 110;
        const travel = (t * sc.speed) % span;
        const baseX =
          sc.dir === 1 ? -55 + ((sc.startX + travel) % span) : S + 55 - ((S - sc.startX + travel) % span);
        for (const f of sc.fish) {
          const fx = baseX + f.ox;
          const fy = sc.baseY + f.oy + Math.sin(t * 1.3 + f.phase) * 1.8;
          ctx.save();
          ctx.translate(fx, fy);
          if (sc.dir === -1) ctx.scale(-1, 1);
          ctx.fillStyle = `rgba(176, 228, 246, ${sc.alpha})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, f.len * 0.58, f.len * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-f.len * 0.52, 0);
          ctx.lineTo(-f.len * 0.92, -f.len * 0.24);
          ctx.lineTo(-f.len * 0.92, f.len * 0.24);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    function drawMotesAndBubbles(t: number) {
      if (!ctx) return;
      ctx.save();
      for (const m of motes) {
        const y = (((m.y + t * m.vy) % S) + S) % S;
        const x =
          (((m.x + t * m.vx + Math.sin(t * (m.isBubble ? 0.75 : 0.4) + m.phase) * (m.isBubble ? 3.2 : 5.0)) %
            S) +
            S) %
          S;
        const edgeFade = Math.min(1, y / 26, (S - y) / 26);
        const twinkle = m.isBubble ? 1 : 0.65 + 0.35 * Math.sin(t * 1.3 + m.phase);
        const a = m.alpha * edgeFade * twinkle;
        ctx.fillStyle = `rgba(195, 240, 255, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, m.r * scaleFactor, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function render(t: number) {
      if (!ctx) return;
      ctx.clearRect(0, 0, S, S);
      ctx.save();
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
      ctx.clip();

      drawPaintedBackdropWithWaveRipple(t);
      drawVolumetricLighting(t);
      drawPaintedWhale(t);
      drawFishSchools(t);
      JELLIES_META.forEach((j, idx) => {
        const img = jellyImgs[idx];
        if (img) drawPaintedJellyfish(j, img, t);
      });
      drawMotesAndBubbles(t);

      ctx.restore();
    }

    let rafId = 0;
    oceanStart ??= performance.now();
    const start = oceanStart;
    if (reducedMotion) {
      void ready.then(() => {
        if (!cancelled) render(0);
      });
      return () => {
        cancelled = true;
      };
    }
    let last = -Infinity;
    const tick = (now: number) => {
      if (!document.hidden && now - last >= 1000 / 40 - 1) {
        last = now;
        render(((now - start) * speed) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [layersBasePath, size, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{
        position: 'absolute',
        left: `${cx - size / 2}px`,
        top: `${cy - size / 2}px`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        pointerEvents: 'none',
      }}
    />
  );
}
export default UnderwaterWindow;
