import type { Light } from './LibraryLight';
import { useEffect, useRef } from 'react';

export interface LibraryWindowCanvasProps {
  /** Left offset in 1024x572 stage coordinates */
  left?: number;
  /** Top offset in 1024x572 stage coordinates */
  top?: number;
  /** Width in stage coordinates */
  width?: number;
  /** Height in stage coordinates */
  height?: number;
  speed?: number;
  light: Light;
}

interface CloudSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  alpha: number;
  puffs: Array<{ ox: number; oy: number; rx: number; ry: number }>;
}

interface BirdSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wingPhase: number;
  wingFreq: number;
  size: number;
}

/**
 * Local daylight, sunset and moonlit sky & drifting clouds behind Library C's arched French windows.
 * Rendered at 2.5x supersampling so curves and clouds remain crisp on HiDPI displays.
 */
export function LibraryWindowCanvas({
  left = 556,
  top = 14,
  width = 264,
  height = 252,
  speed = 1,
  light,
}: LibraryWindowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = 2.5;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const clouds: CloudSpec[] = [
      {
        x: 35,
        y: 52,
        w: 92,
        h: 28,
        vx: 3.1,
        alpha: 0.72,
        puffs: [
          { ox: -24, oy: 4, rx: 24, ry: 12 },
          { ox: 0, oy: -4, rx: 32, ry: 16 },
          { ox: 26, oy: 3, rx: 25, ry: 11 },
        ],
      },
      {
        x: 165,
        y: 88,
        w: 108,
        h: 32,
        vx: 2.3,
        alpha: 0.64,
        puffs: [
          { ox: -30, oy: 5, rx: 26, ry: 12 },
          { ox: -2, oy: -5, rx: 36, ry: 17 },
          { ox: 30, oy: 4, rx: 28, ry: 12 },
        ],
      },
      {
        x: 90,
        y: 138,
        w: 84,
        h: 22,
        vx: 1.7,
        alpha: 0.56,
        puffs: [
          { ox: -20, oy: 2, rx: 24, ry: 10 },
          { ox: 6, oy: -2, rx: 30, ry: 12 },
          { ox: 26, oy: 3, rx: 19, ry: 9 },
        ],
      },
      {
        x: 220,
        y: 34,
        w: 76,
        h: 22,
        vx: 3.8,
        alpha: 0.58,
        puffs: [
          { ox: -18, oy: 2, rx: 22, ry: 9 },
          { ox: 6, oy: -2, rx: 26, ry: 11 },
          { ox: 24, oy: 3, rx: 18, ry: 8 },
        ],
      },
      {
        x: 10,
        y: 182,
        w: 96,
        h: 24,
        vx: 1.3,
        alpha: 0.48,
        puffs: [
          { ox: -22, oy: 2, rx: 28, ry: 10 },
          { ox: 8, oy: -2, rx: 32, ry: 11 },
        ],
      },
    ];

    const birds: BirdSpec[] = [
      { x: -30, y: 118, vx: 13.5, vy: -1.1, wingPhase: 0, wingFreq: 6.2, size: 3.4 },
      { x: -46, y: 128, vx: 13.1, vy: -0.9, wingPhase: 1.7, wingFreq: 5.9, size: 2.8 },
    ];
    let nextBirdCooldown = 6;

    let simT = 0;
    let rafId = 0;
    let last = performance.now();

    const draw = (now: number) => {
      if (!reducedMotion || document.hidden) rafId = requestAnimationFrame(draw);
      if (!reducedMotion && now - last < 24) return;
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05) * speed;
      last = now;
      if (!reducedMotion) simT += dt;

      const skyGrd = ctx.createLinearGradient(0, 0, 0, height);
      const night = light === 'night';
      const palette = night
        ? ['#09163b', '#183363', '#526996', '#8998ad']
        : light === 'golden'
          ? ['#85739b', '#dd8d80', '#ffb875', '#ffeabd']
          : ['#6bb8ec', '#8ed0f7', '#cbeaff', '#f3f6ec'];
      palette.forEach((color, i) => skyGrd.addColorStop(i / 3, color));
      ctx.fillStyle = skyGrd;
      ctx.fillRect(0, 0, width, height);

      if (night) {
        for (let i = 0; i < 52; i++) {
          ctx.fillStyle = 'rgba(223,242,255,' + (0.58 + 0.24 * Math.sin(i + simT)) + ')';
          ctx.fillRect((i * 97) % width, (i * i * 13) % 210, i % 4 ? 0.8 : 1.55, 1.1);
        }
        ctx.save();
        ctx.shadowColor = '#b7e1ff';
        ctx.shadowBlur = 32;
        ctx.fillStyle = '#fffde6';
        ctx.beginPath();
        ctx.arc(111, 153, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const sunPulse = 0.91 + Math.sin(simT * 0.45) * 0.28 + 0.11 * Math.cos(simT * 0.71);
        const sunGrd = ctx.createRadialGradient(
          width * (light === 'golden' ? 0.42 : 0.78),
          height * (light === 'golden' ? 0.73 : 0.14),
          6,
          width * (light === 'golden' ? 0.42 : 0.78),
          height * (light === 'golden' ? 0.73 : 0.14),
          width * 0.72,
        );
        sunGrd.addColorStop(0.0, `rgba(255, 250, 224, ${(0.58 * sunPulse).toFixed(3)})`);
        sunGrd.addColorStop(0.42, `rgba(255, 241, 198, ${(0.22 * sunPulse).toFixed(3)})`);
        sunGrd.addColorStop(1.0, 'rgba(255, 240, 196, 0)');
        ctx.fillStyle = sunGrd;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.save();
      ctx.globalAlpha = night ? 0.12 : 1;
      for (const c of clouds) {
        if (!reducedMotion) {
          c.x += c.vx * dt;
          if (c.x - c.w * 0.6 > width + 24) {
            c.x = -c.w * 0.6 - 16;
          }
        }
        const driftY = Math.sin(simT * 0.35 + c.x * 0.02) * 1.4;
        for (const p of c.puffs) {
          const px = c.x + p.ox;
          const py = c.y + p.oy + driftY;
          const grd = ctx.createRadialGradient(px, py - p.ry * 0.25, p.ry * 0.12, px, py, p.rx);
          grd.addColorStop(0.0, `rgba(255, 253, 245, ${c.alpha.toFixed(3)})`);
          grd.addColorStop(0.58, `rgba(240, 248, 255, ${(c.alpha * 0.68).toFixed(3)})`);
          grd.addColorStop(1.0, 'rgba(220, 238, 252, 0)');
          ctx.save();
          ctx.translate(px, py);
          ctx.scale(1, p.ry / p.rx);
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
      if (!night && !reducedMotion) {
        if (nextBirdCooldown > 0) {
          nextBirdCooldown -= dt;
        } else {
          let allPassed = true;
          ctx.strokeStyle = 'rgba(72, 98, 122, 0.42)';
          ctx.lineWidth = 1.1;
          ctx.lineCap = 'round';
          for (const b of birds) {
            b.x += b.vx * dt;
            b.y += b.vy * dt + Math.sin(simT * 2.2 + b.wingPhase) * 0.08;
            if (b.x < width + 24) allPassed = false;
            const flap = Math.sin(simT * b.wingFreq + b.wingPhase) * b.size * 0.62;
            ctx.beginPath();
            ctx.moveTo(b.x - b.size, b.y + flap);
            ctx.quadraticCurveTo(b.x - b.size * 0.35, b.y - b.size * 0.45, b.x, b.y);
            ctx.quadraticCurveTo(b.x + b.size * 0.35, b.y - b.size * 0.45, b.x + b.size, b.y + flap);
            ctx.stroke();
          }
          if (allPassed) {
            nextBirdCooldown = 14 + Math.random() * 12;
            birds[0].x = -26;
            birds[0].y = 112 + Math.random() * 34;
            birds[1].x = -42;
            birds[1].y = birds[0].y + 9;
          }
        }
      }

      // 5) Subtle warm atmospheric horizon mist at bottom of sky opening
      const mistGrd = ctx.createLinearGradient(0, height * 0.72, 0, height);
      mistGrd.addColorStop(0, 'rgba(255, 248, 228, 0)');
      mistGrd.addColorStop(1, 'rgba(255, 245, 218, 0.32)');
      ctx.fillStyle = mistGrd;
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [width, height, speed, light]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute select-none"
      style={{ left, top, width, height }}
    />
  );
}

export default LibraryWindowCanvas;
