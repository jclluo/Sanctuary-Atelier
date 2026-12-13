import { useEffect, useRef } from 'react';

export interface TideRoomParticlesProps {
  /** Stage width in px (default 1024) */
  width?: number;
  /** Stage height in px (default 572) */
  height?: number;
  /** Global animation speed multiplier (default 1.0) */
  speed?: number;
  className?: string;
}

interface AirMote {
  x0: number;
  y0: number;
  zoneX: number;
  zoneY: number;
  zoneW: number;
  zoneH: number;
  r: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  twinkleFreq: number;
  phase: number;
  alpha: number;
  rgb: [number, number, number];
  bokeh: boolean;
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Ambient 60fps Canvas air-particle layer for the Tide Room (1024x572).
 * Uses the same lightweight procedural Canvas technique as UnderwaterWindow:
 * - Warm golden thermal dust drifting near the hanging paper lanterns & bedside orb
 * - Cool cyan-silver light motes floating inside the ocean-window beam
 * - Ultra-subtle warm breathing glow around the hanging lanterns & bedside lamp
 */
export function TideRoomParticles({
  width = 1024,
  height = 572,
  speed = 1,
  className = '',
}: TideRoomParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Always render at 2x QHD (2048x1144) so particles stay crisp even when stage scales up on desktop monitors
    const dpr = Math.max(1.25, Math.min(2, (window.innerWidth / 1024) * window.devicePixelRatio));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const motes: AirMote[] = [];

    const spawnZone = (
      count: number,
      seedOffset: number,
      zoneX: number,
      zoneY: number,
      zoneW: number,
      zoneH: number,
      palette: [number, number, number][],
      vyRange: [number, number],
      vxRange: [number, number],
      alphaRange: [number, number],
    ) => {
      for (let i = 0; i < count; i++) {
        const s = seedOffset + i * 7;
        const r1 = hash01(s + 1);
        const r2 = hash01(s + 2);
        const r3 = hash01(s + 3);
        const r4 = hash01(s + 4);
        const r5 = hash01(s + 5);
        const rgb = palette[i % palette.length];
        const radius = 0.55 + r3 * 1.35;
        motes.push({
          x0: zoneX + r1 * zoneW,
          y0: zoneY + r2 * zoneH,
          zoneX,
          zoneY,
          zoneW,
          zoneH,
          r: radius,
          vx: vxRange[0] + r4 * (vxRange[1] - vxRange[0]),
          vy: vyRange[0] + r5 * (vyRange[1] - vyRange[0]),
          swayAmp: 3.5 + r1 * 8.5,
          swayFreq: 0.25 + r2 * 0.45,
          twinkleFreq: 0.7 + r4 * 1.4,
          phase: r5 * Math.PI * 2,
          alpha: alphaRange[0] + r3 * (alphaRange[1] - alphaRange[0]),
          rgb,
          bokeh: radius > 1.35,
        });
      }
    };

    // 1) Warm golden dust around the 4 hanging paper lanterns
    spawnZone(
      24,
      100,
      235,
      24,
      245,
      265,
      [
        [255, 224, 166],
        [255, 238, 200],
        [250, 206, 138],
      ],
      [-4.2, -1.6],
      [-1.2, 1.4],
      [0.2, 0.52],
    );

    // 2) Warm amber motes near the bedside glass orb lamp & bed canopy
    spawnZone(
      14,
      300,
      18,
      265,
      215,
      205,
      [
        [255, 212, 145],
        [255, 232, 188],
      ],
      [-3.4, -1.2],
      [0.2, 1.8],
      [0.18, 0.44],
    );

    // 3) Cool cyan-silver motes drifting in the underwater window light cone
    spawnZone(
      32,
      500,
      300,
      95,
      340,
      345,
      [
        [188, 236, 255],
        [142, 214, 246],
        [218, 244, 255],
      ],
      [-2.8, -0.8],
      [-2.2, 0.6],
      [0.16, 0.45],
    );

    // 4) Faint ambient motes floating lazily over the right wooden floor
    spawnZone(
      12,
      700,
      660,
      150,
      320,
      340,
      [
        [170, 218, 242],
        [220, 232, 245],
      ],
      [-1.8, -0.5],
      [-1.0, 1.0],
      [0.1, 0.24],
    );

    const drawWarmLampBreath = (t: number) => {
      if (!ctx) return;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Reflected water light spills past the lower porthole onto the bed and floor.
      for (let i = 0; i < 6; i++) {
        const phase = t * 0.54 + i * 1.67;
        ctx.save();
        ctx.translate(442 + i * 35 + 22 * Math.sin(phase), 352 + i * 23 + 7 * Math.cos(phase));
        ctx.rotate(-0.15 + 0.06 * Math.sin(phase));
        ctx.scale(112 + i * 8, 11 + 5 * Math.cos(phase));
        ctx.globalAlpha = 0.08 + 0.06 * Math.sin(phase + 0.4);
        const water = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        water.addColorStop(0, '#83e4ff');
        water.addColorStop(1, 'rgba(65,164,224,0)');
        ctx.fillStyle = water;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }

      // Soft breathing halo around hanging paper lanterns
      const p1 = 0.68 + 0.32 * Math.sin(t * 0.55);
      const g1 = ctx.createRadialGradient(365, 118, 12, 365, 118, 148);
      g1.addColorStop(0, `rgba(255, 206, 134, ${(0.2 * p1).toFixed(4)})`);
      g1.addColorStop(0.55, `rgba(240, 168, 88, ${(0.076 * p1).toFixed(4)})`);
      g1.addColorStop(1, 'rgba(240, 168, 88, 0)');
      ctx.fillStyle = g1;
      ctx.beginPath();
      ctx.arc(365, 118, 148, 0, Math.PI * 2);
      ctx.fill();

      // Soft breathing halo around bedside glass orb lamp
      const p2 = 0.76 + 0.24 * Math.sin(t * 0.68 + 1.4);
      const g2 = ctx.createRadialGradient(78, 378, 8, 78, 378, 96);
      g2.addColorStop(0, `rgba(255, 200, 120, ${(0.185 * p2).toFixed(4)})`);
      g2.addColorStop(0.55, `rgba(235, 155, 76, ${(0.07 * p2).toFixed(4)})`);
      g2.addColorStop(1, 'rgba(235, 155, 76, 0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(78, 378, 96, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawMotes = (t: number) => {
      if (!ctx) return;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const m of motes) {
        const relY = (((m.y0 - m.zoneY + t * m.vy) % m.zoneH) + m.zoneH) % m.zoneH;
        const relX = (((m.x0 - m.zoneX + t * m.vx) % m.zoneW) + m.zoneW) % m.zoneW;
        const x = m.zoneX + relX + Math.sin(t * m.swayFreq + m.phase) * m.swayAmp;
        const y = m.zoneY + relY;

        // Smooth fade near zone boundaries so wrapping is completely invisible
        const fadeY = Math.min(1, relY / 28, (m.zoneH - relY) / 28);
        const fadeX = Math.min(1, relX / 24, (m.zoneW - relX) / 24);
        const twinkle = 0.48 + 0.52 * Math.sin(t * m.twinkleFreq + m.phase);
        const a = m.alpha * fadeX * fadeY * twinkle;
        if (a < 0.015) continue;

        const [r, g, b] = m.rgb;
        if (m.bokeh) {
          const haloR = m.r * 3.4;
          const grd = ctx.createRadialGradient(x, y, 0.2, x, y, haloR);
          grd.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(a * 0.95).toFixed(3)})`);
          grd.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(a * 0.32).toFixed(3)})`);
          grd.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(x, y, haloR, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const render = (t: number) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      drawWarmLampBreath(t);
      drawMotes(t);
    };

    if (reducedMotion) {
      render(0);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    let last = -Infinity;
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden || now - last < 24) return;
      last = now;
      const elapsedSec = ((now - start) / 1000) * speed;
      render(elapsedSec);
    };
    rafId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafId);
  }, [width, height, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
}

export default TideRoomParticles;
