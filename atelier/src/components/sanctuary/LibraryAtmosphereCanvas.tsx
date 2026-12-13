import type { Light } from './LibraryLight';
import { useEffect, useRef } from 'react';

export interface LibraryAtmosphereCanvasProps {
  width?: number;
  height?: number;
  speed?: number;
  light: Light;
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
  light,
}: LibraryAtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1.25, Math.min(2, (window.innerWidth / 1024) * window.devicePixelRatio));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Seed 54 warm sunlit dust motes concentrated along the diagonal sunbeam from the open French arch
    const motes: DustMote[] = Array.from({ length: 54 }, (_, i) => {
      const inBeam = i < 40;
      const u = Math.random();
      const x = inBeam ? 310 + u * 430 + (Math.random() - 0.5) * 90 : 120 + Math.random() * 820;
      const y = inBeam ? 380 - u * 230 + (Math.random() - 0.5) * 110 : 60 + Math.random() * 430;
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
      if (!reducedMotion || document.hidden) rafId = requestAnimationFrame(frame);
      if (!reducedMotion && now - last < 24) return;
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05) * speed;
      last = now;
      if (!reducedMotion) simT += dt;

      ctx.clearRect(0, 0, width, height);

      // Sun through the arches. Soft penumbrae sweep across the open book and floor.
      const sun = 0.69 + 0.26 * Math.sin(simT * 0.45) + 0.12 * Math.cos(simT * 0.71);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      function pool(x: number, y: number, w: number, h: number, angle: number, intensity: number) {
        if (!ctx) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(w, h);
        ctx.globalAlpha = Math.min(1, intensity);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        glow.addColorStop(0, light === 'day' ? '#fff3cc' : '#ffb75a');
        glow.addColorStop(0.45, 'rgba(255,220,154,.52)');
        glow.addColorStop(1, 'rgba(255,209,135,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      if (light === 'night') {
        const flicker = 0.94 + 0.04 * Math.sin(simT * 4.7) + 0.02 * Math.cos(simT * 9.4);
        pool(451, 317, 95, 97, 0, 0.26 * flicker);
        pool(451, 317, 23, 24, 0, 0.45 * flicker);
        pool(408, 367, 121, 14, -0.04, 0.4 * flicker);
      } else {
        const shift = Math.sin(simT * 0.23) * 17;
        pool(574, 159, 157, 145, 0, 0.24 * sun);
        for (const [x, y, width, alpha] of [
          [462, 249, 33, 0.21],
          [507, 243, 12, 0.16],
          [533, 251, 58, 0.19],
          [663, 219, 48, 0.16],
        ]) {
          const phase = simT * 0.41 + x;
          pool(
            x + shift,
            y,
            285,
            width,
            (light === 'golden' ? -0.37 : -0.79) + 0.04 * Math.sin(phase),
            alpha * (light === 'golden' ? 1.6 : 1) * sun * (1 + 0.41 * Math.sin(phase)),
          );
        }
        pool(371 + shift, 354, 106, 16, -0.04, 0.34 * sun);
        pool(594 + shift * 2, 433, 215, 40, -0.13, 0.27 * sun);
        pool(454, 346, 6, 6, 0, 0.48 * Math.pow(sun, 4));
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
        const a = Math.max(0, m.alpha * tw * (1 + 0.65 * sun));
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
  }, [width, height, speed, light]);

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
