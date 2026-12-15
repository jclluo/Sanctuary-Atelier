import { useEffect, useRef } from 'react';
import type { SkyScene } from '@/lib/rooms';

type Brush = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function halo(g: Brush, x: number, y: number, r: number, color: string, strength: number) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color + '00');
  g.globalAlpha = strength;
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function meteor(g: Brush, x: number, y: number, progress: number) {
  if (progress < 0 || progress > 1) return;
  const head = x - progress * 185;
  const h = y + progress * 82;
  const grad = g.createLinearGradient(head, h, head + 93, h - 41);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.16, '#e6c4ffbf');
  grad.addColorStop(1, '#93adff00');
  const a = Math.sin(progress * Math.PI);
  g.globalAlpha = a;
  g.strokeStyle = grad;
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(head, h);
  g.lineTo(head + 93, h - 41);
  g.stroke();
  halo(g, head, h, 7, '#e6c4ff', a);
}

function starlight(g: Brush, time: number, pose: number, sinceTap: number) {
  g.globalCompositeOperation = 'lighter';
  const flicker = Math.sin(time * 1.85) * 0.04 + Math.sin(time * 4.3) * 0.014;
  halo(g, 203, 284, 89, '#ff962c', 0.13 + flicker);
  // Steam from the cup, advected sideways as it rises.
  for (let i = 0; i < 3; i++) {
    const u = (time / 4 + i / 3) % 1;
    halo(
      g,
      246 + Math.sin(time * 1.8 + i * 2) * 5 * u,
      341 - 26 * u,
      3 + 6 * u,
      '#ffe5cb',
      0.15 * Math.sin(Math.PI * u),
    );
  }
  for (let i = 0; i < 52; i++) {
    const x = 326 + ((i * 137.19) % 630);
    const y = 18 + ((i * i * 37.7) % 166);
    if ((x > 822 && y > 103) || (pose === 2 && x > 763 && y > 151)) continue;
    const v = Math.max(0, Math.sin(time * (0.9 + (i % 5) * 0.22) + i * 17)) ** 5;
    g.globalAlpha = 0.18 + 0.8 * v;
    g.fillStyle = i % 4 ? '#fff2e2' : '#a7dfff';
    g.fillRect(x - 0.55, y - 0.55, 1.1, 1.1);
    if (i % 4) continue;
    g.fillRect(x - 0.35, y - 3 * v, 0.7, 6 * v);
    g.fillRect(x - 2 * v, y - 0.35, 4 * v, 0.7);
    halo(g, x, y, 6, '#c3dcff', v * 0.46);
  }
  meteor(g, 713, 48, ((time + 9) % 16) / 1.4);
  meteor(g, 657, 64, sinceTap);
  meteor(g, 816, 39, sinceTap - 0.36);
  meteor(g, 573, 51, sinceTap - 0.83);
  if (pose === 0) {
    // A drifting dream trail synchronized to a slow sleeping cadence.
    for (let i = 0; i < 3; i++) {
      const u = (time / 5 + i * 0.12) % 1;
      g.globalAlpha = Math.sin(Math.PI * u) ** 3 * 0.64;
      g.fillStyle = '#ffe7c2';
      g.beginPath();
      g.arc(413 + Math.sin(u * 8) * 4 + u * 15, 302 - u * 41, 1.6 - i * 0.38, 0, tau);
      g.fill();
    }
  }
}

function ripple(g: Brush, x: number, y: number, progress: number, size: number) {
  g.lineWidth = 0.7;
  g.strokeStyle = '#ffefce';
  g.globalAlpha = 0.62 * (1 - progress);
  g.beginPath();
  const radius = 5 + size * Math.sqrt(progress);
  g.ellipse(x, y, radius, radius * 0.132, 0, 0, tau);
  g.stroke();
}

function moonlight(g: Brush, time: number, pose: number, sinceTap: number) {
  g.globalCompositeOperation = 'lighter';
  // The tail breaks the water near the right step. In the pool pose the lantern does.
  const x = [787, 767, 426][pose];
  const y = [519, 518, 518][pose];
  for (let i = 0; i < 3; i++) {
    ripple(g, x, y, (time / 6 + i / 3) % 1, 66);
    ripple(g, 175, 526, (time / 7 + i / 3) % 1, 62);
    const progress = (sinceTap - i * 0.3) / 2.2;
    if (progress >= 0 && progress < 1) ripple(g, x, y, progress, 104);
  }
  halo(g, 175, 511, 40, '#ffbe51', 0.29 + 0.13 * Math.sin(time * 2.9));
  if (pose === 0) halo(g, 624, 226, 58, '#ffce70', 0.25 + 0.13 * Math.sin(time * 2));
  if (pose === 2) halo(g, 428, 501, 55, '#ffc45e', 0.3 + 0.12 * Math.sin(time * 2));
  // Light catches short, moving facets along the moon's reflection.
  for (let i = 0; i < 54; i++) {
    const px = 294 + Math.sin(i * 317) * (i * 1.25 + 3);
    const py = 397 + i * 4.45 + 1.6 * Math.sin(time * 1.6 + i);
    g.globalAlpha = 0.48 * Math.max(0, Math.sin(time * 2.4 + i * 52));
    g.fillStyle = '#fff8ca';
    g.fillRect(px, py, 3 + (i % 9), 0.72);
  }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 18; i++) {
    const u = (i * 0.618 + time / (14 + (i % 9))) % 1;
    const sway = time * 1.35 + i * 2.5;
    const px = 551 + ((i * 171.4) % 455) - u * 317 + 29 * Math.sin(sway);
    const py = -25 + u * 610 + Math.cos(sway * 2) * 5;
    g.globalAlpha = Math.sin(Math.PI * u) * 0.84;
    g.fillStyle = i % 2 ? '#fff9fb' : '#ffd8de';
    g.beginPath();
    g.ellipse(px, py, 2.1 + (i % 3), 0.45 + Math.abs(Math.cos(sway)) * 1.15, -0.6 + 0.8 * Math.cos(sway), 0, tau);
    g.fill();
  }
}

// Upper lid and lash endpoints in the original 1672 x 941 paintings.
// Each face has its own tilt, including the far eye on three-quarter views.
type Eye = [x: number, y: number, radius: number, depth: number, angle: number];
const eyes: Record<SkyScene, Eye[][]> = {
  'cloud-atlas': [
    [],
    [
      [990, 372, 9, 7, 0.03],
      [1023, 368, 10, 7, -0.19],
    ],
    [[1363, 338, 7, 5, -0.36]],
  ],
  'first-snow': [
    [
      [1123, 302, 13, 9, -0.29],
      [1094, 310, 4, 3, 0.4],
    ],
    [[1187, 190, 4, 4, 0.4]],
    [
      [876, 383, 13, 8, -0.37],
      [923, 359, 15, 9, -0.47],
    ],
  ],
};

function eyelids(g: Brush, face: Eye[], amount: number, warm: boolean) {
  g.save();
  g.globalCompositeOperation = 'source-over';
  g.scale(1024 / 1672, 572 / 941);
  g.globalAlpha = Math.min(1, amount * 3);
  for (const [x, y, rx, ry, tilt] of face) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    const lid = ry * (amount * 1.55 - 0.62);
    const bow = ry * (amount * 1.65 - 0.93);
    const shade = g.createLinearGradient(0, -ry, 0, ry);
    shade.addColorStop(0, warm ? '#da9083' : '#d9a5b1');
    shade.addColorStop(1, warm ? '#ffddbf' : '#ffe3df');
    g.fillStyle = shade;
    g.beginPath();
    g.moveTo(-rx, lid);
    g.quadraticCurveTo(0, lid + bow, rx, lid);
    g.lineTo(rx, -ry * 0.82);
    g.quadraticCurveTo(0, -1.68 * ry, -rx, -ry * 0.8);
    g.fill();
    g.strokeStyle = warm ? '#572342' : '#54364f';
    g.lineWidth = rx > 8 ? 2.2 : 1.4;
    g.beginPath();
    g.moveTo(-rx, lid);
    g.quadraticCurveTo(0, lid + bow, rx, lid);
    g.stroke();
    g.restore();
  }
  g.restore();
}

export default function SkyAtmosphere({
  scene,
  pose,
  reaction = 0,
}: {
  scene: SkyScene;
  pose: number;
  reaction?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tap = useRef(0);
  useEffect(() => {
    tap.current = reaction;
  }, [reaction]);

  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const draw = scene === 'cloud-atlas' ? starlight : moonlight;
    const face = eyes[scene][pose];
    let nextBlink = performance.now() + 2200 + Math.random() * 3000;
    let frame = 0;
    let last = 0;
    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      if (now - last < 32) return;
      last = now;
      g.clearRect(0, 0, 1024, 572);
      g.save();
      // The original First Snow poses occupy the central 80% of the wider shrine.
      if (scene === 'first-snow') {
        g.translate((1024 * 209) / 2090, (572 * 117) / 1176);
        g.scale(1672 / 2090, 941 / 1176);
      }
      if (face.length && now >= nextBlink) {
        const progress = (now - nextBlink) / 235;
        if (progress > 1) nextBlink = now + 3400 + Math.random() * 4300;
        else eyelids(g, face, Math.min(1, progress / 0.32, (1 - progress) / 0.49), scene === 'cloud-atlas');
      }
      draw(g, now / 1000, pose, tap.current ? (now - tap.current) / 1000 : Infinity);
      g.restore();
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      g.clearRect(0, 0, 1024, 572);
      if (!motion.matches && !document.hidden) frame = requestAnimationFrame(paint);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }, [scene, pose]);

  return <canvas ref={ref} width="1024" height="572" />;
}
