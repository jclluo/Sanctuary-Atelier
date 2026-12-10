import { useEffect, useRef } from 'react';

export interface LibraryAtmosphereCanvasProps {
  width?: number;
  height?: number;
  speed?: number;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  twinkleFreq: number;
  alpha: number;
  inBeam: boolean;
}

interface SteamPuff {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  r0: number;
  drift: number;
  phase: number;
}

/**
 * Ambient morning atmosphere for Claude's Library C:
 * - Soft breathing diagonal golden sunbeam shafts from the open French courtyard arch
 * - Floating sunlit champagne-gold dust motes twinkling inside the sunbeams
 * - Delicate curling steam rising from the porcelain teacup on the walnut desk
 */
export function LibraryAtmosphereCanvas({
  width = 1024,
  height = 572,
  speed = 1,
}: LibraryAtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = 2;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Seed 54 warm sunlit dust motes concentrated along the diagonal sunbeam from the open French arch
    const motes: DustMote[] = Array.from({ length: 54 }, (_, i) => {
      const inBeam = i < 40;
      const u = Math.random();
      const x = inBeam
        ? 310 + u * 430 + (Math.random() - 0.5) * 90
        : 120 + Math.random() * 820;
      const y = inBeam
        ? 380 - u * 230 + (Math.random() - 0.5) * 110
        : 60 + Math.random() * 430;
      return {
        x,
        y,
        r: inBeam ? 0.8 + Math.random() * 1.45 : 0.6 + Math.random() * 0.95,
        vx: -2.2 + Math.random() * 4.4,
        vy: -2.6 + Math.random() * 3.8,
        phase: Math.random() * Math.PI * 2,
        twinkleFreq: 0.7 + Math.random() * 1.6,
        alpha: inBeam ? 0.38 + Math.random() * 0.42 : 0.16 + Math.random() * 0.2,
        inBeam,
      };
    });

    // Teacup steam emitter at (434, 356)
    const steam: SteamPuff[] = Array.from({ length: 11 }, (_, i) => ({
      x: 434 + (Math.random() - 0.5) * 5,
      y: 355 - (i / 11) * 44,
      age: (i / 11) * 3.2,
      maxAge: 2.8 + Math.random() * 1.1,
      r0: 3.2 + Math.random() * 2.2,
      drift: (Math.random() - 0.5) * 6,
      phase: Math.random() * Math.PI * 2,
    }));

    let simT = 0;
    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05) * speed;
      last = now;
      if (!reducedMotion) simT += dt;

      ctx.clearRect(0, 0, width, height);

      // 1) Gentle breathing diagonal morning sunbeam shafts pouring through the open French arch
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const beamBreath = 0.82 + Math.sin(simT * 0.42) * 0.18;
      const shafts = [
        { x0: 575, y0: 110, x1: 360, y1: 425, w: 72, a: 0.075 },
        { x0: 645, y0: 140, x1: 435, y1: 470, w: 94, a: 0.068 },
        { x0: 760, y0: 95, x1: 590, y1: 435, w: 68, a: 0.055 },
      ];
      for (const s of shafts) {
        const grd = ctx.createLinearGradient(s.x0, s.y0, s.x1, s.y1);
        grd.addColorStop(0.0, `rgba(255, 242, 204, ${(s.a * beamBreath).toFixed(4)})`);
        grd.addColorStop(0.55, `rgba(255, 232, 178, ${(s.a * 0.65 * beamBreath).toFixed(4)})`);
        grd.addColorStop(1.0, 'rgba(255, 226, 162, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.moveTo(s.x0 - s.w * 0.35, s.y0);
        ctx.lineTo(s.x0 + s.w * 0.55, s.y0);
        ctx.lineTo(s.x1 + s.w * 0.9, s.y1);
        ctx.lineTo(s.x1 - s.w * 0.65, s.y1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 2) Twinkling sunlit golden dust motes
      for (const m of motes) {
        if (!reducedMotion) {
          m.x += (m.vx + Math.sin(simT * 0.65 + m.phase) * 2.1) * dt;
          m.y += (m.vy + Math.cos(simT * 0.52 + m.phase) * 1.6) * dt;
          if (m.x < 80) m.x = 920;
          if (m.x > 940) m.x = 110;
          if (m.y < 36) m.y = 490;
          if (m.y > 510) m.y = 65;
        }
        const tw = 0.45 + 0.55 * Math.sin(simT * m.twinkleFreq + m.phase);
        const a = m.alpha * tw;
        const grd = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 2.8);
        grd.addColorStop(0, `rgba(255, 248, 220, ${a.toFixed(3)})`);
        grd.addColorStop(0.45, `rgba(255, 224, 152, ${(a * 0.55).toFixed(3)})`);
        grd.addColorStop(1, 'rgba(255, 215, 130, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3) Soft rising tea steam above the bone-china teacup at (434, 355)
      for (const p of steam) {
        if (!reducedMotion) {
          p.age += dt;
          if (p.age >= p.maxAge) {
            p.age = 0;
            p.x = 434 + (Math.random() - 0.5) * 4.5;
            p.y = 355;
            p.drift = (Math.random() - 0.5) * 6;
          }
        }
        const u = p.age / p.maxAge;
        const py = 355 - u * 44;
        const px = p.x + Math.sin(u * 4.2 + p.phase) * (2.5 + u * 4.5) + p.drift * u * 0.5;
        const rad = p.r0 * (0.7 + u * 2.1);
        const a = Math.sin(u * Math.PI) * 0.22;
        const grd = ctx.createRadialGradient(px, py, 0, px, py, rad);
        grd.addColorStop(0, `rgba(255, 252, 244, ${a.toFixed(3)})`);
        grd.addColorStop(1, 'rgba(255, 250, 240, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [width, height, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 select-none"
      style={{ width, height }}
    />
  );
}

export default LibraryAtmosphereCanvas;
