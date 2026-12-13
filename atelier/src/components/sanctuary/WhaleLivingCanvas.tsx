import { useEffect, useRef } from 'react';
import type { Lang } from '@/types';
import { getCachedImage, loadCachedImage } from '@/lib/sceneAssets';

export type WhaleAnchorId = 'bed' | 'prone' | 'stand';

export interface WhaleLivingCanvasProps {
  anchor: WhaleAnchorId;
  lang: Lang;
  /** Pointer coordinates in 1024x572 stage space (updated by parent SanctuaryView) */
  pointerRef: React.RefObject<{ x: number; y: number; active: boolean }>;
  onSpeak: (text: string) => void;
  onSpawnHeart: (stageX: number, stageY: number) => void;
}

interface EyeSpec {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
}

interface AnchorRigSpec {
  left: number;
  top: number;
  w: number;
  h: number;
  bodySrc: string;
  tailSrc: string;
  blinkSkinSrc: string;
  bangsSrc: string;
  legLSrc?: string;
  legRSrc?: string;
  /** Y coordinate (in sprite local px) below which body stays 100% pinned to bed/floor */
  pinY: number;
  /** Tail root pivot in sprite local px */
  tailPivot: [number, number];
  /** Tail wave direction: 'horizontal' (slices along X) or 'vertical' (slices along Y) */
  tailAxis: 'x' | 'y';
  /** Tail idle swing amplitude in radians */
  tailAmp: number;
  /** Tail idle frequency in rad/s */
  tailFreq: number;
  /** Exact relit skin tone for fallback eyelid rendering */
  skinRgb: [number, number, number];
  /** Eyelash color */
  lashRgb: [number, number, number];
  eyes: [EyeSpec, EyeSpec];
  cheeks: [[number, number], [number, number]];
  /** Hit boxes in local sprite px for interactive pats & pokes */
  hitHead: { x: number; y: number; w: number; h: number };
  hitTail: { x: number; y: number; w: number; h: number };
  hitBody: { x: number; y: number; w: number; h: number };
  /** Soft ground/mattress contact shadows in stage coordinates */
  shadows: ReadonlyArray<{ left: number; top: number; w: number; h: number; opacity: number }>;
}

const RIGS: Record<WhaleAnchorId, AnchorRigSpec> = {
  bed: {
    left: 328,
    top: 252,
    w: 154,
    h: 246,
    bodySrc: '/assets/scenes/whale/rig/A_body.png',
    tailSrc: '/assets/scenes/whale/rig/A_tail.png',
    blinkSkinSrc: '/assets/scenes/whale/rig/A_blink_skin.png',
    bangsSrc: '/assets/scenes/whale/rig/A_bangs.png',
    pinY: 146,
    tailPivot: [106, 126],
    tailAxis: 'x',
    tailAmp: 0.085,
    tailFreq: 1.55,
    skinRgb: [198, 179, 180],
    lashRgb: [42, 40, 64],
    eyes: [
      { x: 61.4, y: 39.2, rx: 4.1, ry: 3.1, rot: -0.15 },
      { x: 75.8, y: 35.8, rx: 4.5, ry: 3.2, rot: -0.15 },
    ],
    cheeks: [
      [57.5, 43.8],
      [78.5, 40.5],
    ],
    hitHead: { x: 42, y: 4, w: 62, h: 52 },
    hitTail: { x: 112, y: 74, w: 42, h: 72 },
    hitBody: { x: 34, y: 58, w: 78, h: 120 },
    shadows: [
      { left: 368, top: 394, w: 92, h: 22, opacity: 0.55 },
      { left: 344, top: 484, w: 68, h: 20, opacity: 0.65 },
    ],
  },
  prone: {
    left: 238,
    top: 260,
    w: 195,
    h: 144,
    bodySrc: '/assets/scenes/whale/rig/C_body.png',
    tailSrc: '/assets/scenes/whale/rig/C_tail.png',
    blinkSkinSrc: '/assets/scenes/whale/rig/C_blink_skin.png',
    bangsSrc: '/assets/scenes/whale/rig/C_bangs.png',
    legLSrc: '/assets/scenes/whale/rig/C_legL.png',
    legRSrc: '/assets/scenes/whale/rig/C_legR.png',
    pinY: 112,
    tailPivot: [164, 94],
    tailAxis: 'y',
    tailAmp: 0.075,
    tailFreq: 1.35,
    skinRgb: [222, 186, 179],
    lashRgb: [50, 40, 58],
    eyes: [
      { x: 43.2, y: 68.1, rx: 4.0, ry: 3.0, rot: -0.17 },
      { x: 56.7, y: 63.9, rx: 4.5, ry: 3.2, rot: -0.17 },
    ],
    cheeks: [
      [40.5, 72.5],
      [58.8, 68.4],
    ],
    hitHead: { x: 24, y: 28, w: 58, h: 52 },
    hitTail: { x: 132, y: 6, w: 60, h: 92 },
    hitBody: { x: 34, y: 80, w: 124, h: 56 },
    shadows: [{ left: 254, top: 368, w: 162, h: 24, opacity: 0.62 }],
  },
  stand: {
    left: 713,
    top: 196,
    w: 162,
    h: 290,
    bodySrc: '/assets/scenes/whale/rig/D_body.png',
    tailSrc: '/assets/scenes/whale/rig/D_tail.png',
    blinkSkinSrc: '/assets/scenes/whale/rig/D_blink_skin.png',
    bangsSrc: '/assets/scenes/whale/rig/D_bangs.png',
    pinY: 238,
    tailPivot: [110, 156],
    tailAxis: 'y',
    tailAmp: 0.07,
    tailFreq: 1.25,
    skinRgb: [146, 147, 168],
    lashRgb: [34, 36, 56],
    eyes: [
      { x: 60.3, y: 40.9, rx: 4.1, ry: 3.0, rot: 0.01 },
      { x: 75.5, y: 40.6, rx: 4.4, ry: 3.1, rot: 0.01 },
    ],
    cheeks: [
      [57.0, 45.6],
      [78.5, 45.4],
    ],
    hitHead: { x: 44, y: 4, w: 62, h: 54 },
    hitTail: { x: 112, y: 150, w: 50, h: 125 },
    hitBody: { x: 36, y: 60, w: 80, h: 175 },
    shadows: [{ left: 744, top: 474, w: 94, h: 24, opacity: 0.65 }],
  },
};

const LINES = {
  en: {
    head: [
      'Mm… the ocean outside is so quiet today.',
      'Hehe, are you patting my head? Careful of my ahoge~',
      'The jellyfish are drifting slowly… take a breather too.',
    ],
    tail: [
      'Eep! My whale tail is ticklish…',
      'Hey! No pulling on my tail fluke~',
      'Careful, it might splash you if you poke it!',
    ],
    body: [
      'Want to rest by the window for a little while?',
      'My little embroidered whale says hi too.',
      'The Tide Room stays calm no matter how busy today gets.',
    ],
  },
  zh: {
    head: [
      '嗯……今天窗外的海流好安静呀。',
      '嘿嘿，在摸我的头吗？小心别把呆毛压扁啦～',
      '水母在慢慢飘着呢，你也歇一会儿吧。',
    ],
    tail: [
      '呀！鲸鱼尾巴很敏感的啦……',
      '喂，不许偷偷戳我的尾鳍哦～',
      '再戳的话，尾巴会忍不住甩起来哒！',
    ],
    body: [
      '要不要一起在潮汐卧室听会儿水声？',
      '围裙上的小鲸鱼也在向你打招呼哦。',
      '不管今天多忙，这里永远都很安静。',
    ],
  },
};

function pick(list: string[]) {
  return list[Math.floor(Math.random() * list.length)] ?? '';
}

type Spring = { x: number; v: number; t: number; k: number };
const makeSpring = (x: number, k: number): Spring => ({ x, v: 0, t: x, k });
const stepSpring = (s: Spring, dt: number) => {
  const c = 2 * Math.sqrt(s.k);
  s.v += (s.k * (s.t - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
};

const PAD = 32; // extra canvas padding around sprite so wagging tail / kicking legs never clip

export function WhaleLivingCanvas({
  anchor,
  lang,
  pointerRef,
  onSpeak,
  onSpawnHeart,
}: WhaleLivingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spec = RIGS[anchor];

  const reactRef = useRef({
    happyUntil: 0,
    tailExciteUntil: 0,
    nodImpulse: 0,
    startleImpulse: 0,
  });

  const callbacksRef = useRef({ lang, onSpeak, onSpawnHeart });
  callbacksRef.current = { lang, onSpeak, onSpawnHeart };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = spec.w + PAD * 2;
    const ch = spec.h + PAD * 2;
    // Supersample at 3x to match 3x retina rig sprites and stay crisp when the stage scales up on HiDPI monitors
    const dpr = 3;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let bodyImg: HTMLImageElement | null = getCachedImage(spec.bodySrc);
    let tailImg: HTMLImageElement | null = getCachedImage(spec.tailSrc);
    let blinkSkinImg: HTMLImageElement | null = getCachedImage(spec.blinkSkinSrc);
    let bangsImg: HTMLImageElement | null = getCachedImage(spec.bangsSrc);
    let legLImg: HTMLImageElement | null = spec.legLSrc ? getCachedImage(spec.legLSrc) : null;
    let legRImg: HTMLImageElement | null = spec.legRSrc ? getCachedImage(spec.legRSrc) : null;
    let cancelled = false;

    void Promise.all([
      bodyImg ? Promise.resolve() : loadCachedImage(spec.bodySrc).then((im) => { if (!cancelled) bodyImg = im; }),
      tailImg ? Promise.resolve() : loadCachedImage(spec.tailSrc).then((im) => { if (!cancelled) tailImg = im; }),
      blinkSkinImg ? Promise.resolve() : loadCachedImage(spec.blinkSkinSrc).then((im) => { if (!cancelled) blinkSkinImg = im; }),
      bangsImg ? Promise.resolve() : loadCachedImage(spec.bangsSrc).then((im) => { if (!cancelled) bangsImg = im; }),
      spec.legLSrc && !legLImg ? loadCachedImage(spec.legLSrc).then((im) => { if (!cancelled) legLImg = im; }) : Promise.resolve(),
      spec.legRSrc && !legRImg ? loadCachedImage(spec.legRSrc).then((im) => { if (!cancelled) legRImg = im; }) : Promise.resolve(),
    ]);

    // Springs for fluid, lively physical motion
    const swayS = makeSpring(0, 18);     // horizontal head/torso lean
    const nodS = makeSpring(0, 36);      // vertical nod/bounce
    const blushS = makeSpring(0, 12);    // rosy cheek blush intensity
    const exciteS = makeSpring(0, 16);   // tail wag / leg kick excitement boost

    // Natural blink & idle curiosity timers
    let nextBlink = 1.6 + Math.random() * 2.2;
    let blinkProgress = -1; // <0 idle, 0..1 blinking
    let doubleBlink = false;
    let nextIdleLook = 3.0 + Math.random() * 3.0;
    let idleLookTarget = 0;

    let simT = 0;
    let tailPhase = 0;
    let legPhase = 0;

    function drawWavingTail(excite: number) {
      if (!ctx || !tailImg) return;
      const [px, py] = spec.tailPivot;
      const amp = spec.tailAmp * (1 + excite * 1.45);
      const baseRot = Math.sin(tailPhase) * amp + Math.sin(tailPhase * 0.47 + 1.1) * (amp * 0.35);

      ctx.save();
      ctx.translate(PAD + px, PAD + py);
      ctx.rotate(baseRot);
      ctx.translate(-(PAD + px), -(PAD + py));

      // Multi-slice fluid fluke wave so the tail tip trails gracefully behind the stalk!
      const slices = 16;
      if (spec.tailAxis === 'x') {
        const sw = tailImg.naturalWidth / slices;
        const dw = spec.w / slices;
        for (let i = 0; i < slices; i++) {
          const lx = (i + 0.5) * dw;
          const dist = Math.max(0, (lx - px) / Math.max(1, spec.w - px));
          const flexY = Math.sin(tailPhase - dist * 2.6) * (dist * dist * (2.6 + excite * 3.2));
          ctx.drawImage(
            tailImg,
            i * sw, 0, sw + 0.5, tailImg.naturalHeight,
            PAD + i * dw, PAD + flexY, dw + 0.6, spec.h,
          );
        }
      } else {
        const sh = tailImg.naturalHeight / slices;
        const dh = spec.h / slices;
        for (let i = 0; i < slices; i++) {
          const ly = (i + 0.5) * dh;
          const span = anchor === 'prone' ? Math.max(1, py) : Math.max(1, spec.h - py);
          const dist = Math.min(1, Math.abs(ly - py) / span);
          const flexX = Math.sin(tailPhase - dist * 2.8) * (dist * dist * (2.8 + excite * 3.5));
          ctx.drawImage(
            tailImg,
            0, i * sh, tailImg.naturalWidth, sh + 0.5,
            PAD + flexX, PAD + i * dh, spec.w, dh + 0.6,
          );
        }
      }
      ctx.restore();
    }

    function drawProneLegs(excite: number) {
      if (!ctx || !legLImg || !legRImg) return;
      // Non-colliding alternating playful leg kicks:
      // Leg L: +4 deg <-> -10 deg ; Leg R: -13 deg <-> -1 deg (opposite phase)
      const kick = Math.sin(legPhase);
      const boost = 1 + excite * 0.25;
      const degL = (-3 + kick * 7 * boost) * (Math.PI / 180);
      const degR = (-7 - kick * 6 * boost) * (Math.PI / 180);

      const pLx = PAD + 0.7723 * spec.w;
      const pLy = PAD + 0.6500 * spec.h;
      ctx.save();
      ctx.translate(pLx, pLy);
      ctx.rotate(degL);
      ctx.drawImage(legLImg, -pLx + PAD, -pLy + PAD, spec.w, spec.h);
      ctx.restore();

      const pRx = PAD + 0.8031 * spec.w;
      const pRy = PAD + 0.6333 * spec.h;
      ctx.save();
      ctx.translate(pRx, pRy);
      ctx.rotate(degR);
      ctx.drawImage(legRImg, -pRx + PAD, -pRy + PAD, spec.w, spec.h);
      ctx.restore();
    }

    /** Compute smooth body strip displacement at local vertical coordinate y */
    function bodyOffsetAt(ly: number, t: number): [number, number] {
      if (ly >= spec.pinY) return [0, 0];
      const u = Math.min(1, (spec.pinY - ly) / Math.max(1, spec.pinY));
      const ease = u * u * (3 - 2 * u); // smoothstep from pinned base to head/crown
      const breatheY = -Math.sin(t * 1.55) * (anchor === 'prone' ? 0.9 : 1.5) * ease;
      const idleSwayX = Math.sin(t * 0.85 + 0.4) * (anchor === 'prone' ? 0.8 : 1.35) * ease;
      const dx = idleSwayX + swayS.x * ease;
      const dy = breatheY + nodS.x * ease;
      return [dx, dy];
    }

    function drawElasticBody(t: number) {
      if (!ctx || !bodyImg) return;
      const strips = 28;
      const shSrc = bodyImg.naturalHeight / strips;
      const dh = spec.h / strips;

      for (let i = 0; i < strips; i++) {
        const ly = (i + 0.5) * dh;
        const [dx, dy] = bodyOffsetAt(ly, t);
        ctx.drawImage(
          bodyImg,
          0, i * shSrc, bodyImg.naturalWidth, shSrc + 0.6,
          PAD + dx, PAD + i * dh + dy, spec.w, dh + 0.7,
        );
      }
    }

    function drawEyesAndBlush(t: number, blinkAmt: number, happyAmt: number) {
      if (!ctx) return;

      // 1) Soft rosy cheek blush when happy/patted
      if (blushS.x > 0.02) {
        const ba = Math.min(0.42, blushS.x * 0.42);
        for (const [cx0, cy0] of spec.cheeks) {
          const [dx, dy] = bodyOffsetAt(cy0, t);
          const x = PAD + cx0 + dx;
          const y = PAD + cy0 + dy;
          const grd = ctx.createRadialGradient(x, y, 0.5, x, y, 6.2);
          grd.addColorStop(0, `rgba(255, 118, 138, ${ba.toFixed(3)})`);
          grd.addColorStop(1, 'rgba(255, 118, 138, 0)');
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.ellipse(x, y, 6.2, 3.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2) Live2D-style top-to-bottom eyelid lowering with bangs preserved in front
      const closeAmt = Math.max(blinkAmt, happyAmt);
      if (closeAmt <= 0.025) return;

      const [sr, sg, sb] = spec.skinRgb;
      const [lr, lg, lb] = spec.lashRgb;
      const isHappySmile = happyAmt > 0.45;

      // Step A: Lower shading-matched eyelid skin smoothly from top of each eye
      for (const eye of spec.eyes) {
        const [dx, dy] = bodyOffsetAt(eye.y, t);
        const ex = PAD + eye.x + dx;
        const ey = PAD + eye.y + dy;

        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(eye.rot);

        if (blinkSkinImg) {
          const clipW = eye.rx * 2.75;
          const topY = -eye.ry * 1.42;
          const sweepH = eye.ry * 2.85 * closeAmt;
          ctx.beginPath();
          ctx.rect(-clipW * 0.5, topY, clipW, sweepH);
          ctx.clip();
          // Undo eye-local transform to draw exact pixel-matched blinkSkinImg at body offset
          ctx.rotate(-eye.rot);
          ctx.translate(-ex, -ey);
          ctx.drawImage(blinkSkinImg, PAD + dx, PAD + dy, spec.w, spec.h);
        } else {
          const lidH = eye.ry * 2.2 * closeAmt;
          ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${Math.min(1, closeAmt * 1.15).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, -eye.ry + lidH * 0.5, eye.rx * 1.12, Math.max(0.5, lidH * 0.55), 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Step B: Crisp tapered curved anime eyelash tracking the lowering eyelid edge
      const lashAlpha = Math.min(1, Math.max(0, (closeAmt - 0.14) / 0.32));
      if (lashAlpha > 0.02) {
        for (const eye of spec.eyes) {
          const [dx, dy] = bodyOffsetAt(eye.y, t);
          const ex = PAD + eye.x + dx;
          const ey = PAD + eye.y + dy;

          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(eye.rot);

          ctx.strokeStyle = `rgba(${lr}, ${lg}, ${lb}, ${lashAlpha.toFixed(3)})`;
          ctx.lineWidth = isHappySmile ? 1.2 : 1.05;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (isHappySmile) {
            // Happy smiling upward arc (^ ^)
            const yBase = eye.ry * 0.28;
            ctx.moveTo(-eye.rx * 0.9, yBase);
            ctx.quadraticCurveTo(0, -eye.ry * 0.78, eye.rx * 0.9, yBase);
          } else {
            // Smoothly descends from upper lid (-0.62*ry) to resting closed lash (+0.34*ry)
            const yMid = (-0.62 + 0.96 * closeAmt) * eye.ry;
            const bend = (-0.36 + 0.78 * closeAmt) * eye.ry;
            ctx.moveTo(-eye.rx * 0.9, yMid);
            ctx.quadraticCurveTo(0, yMid + bend, eye.rx * 0.9, yMid - 0.1);
          }
          ctx.stroke();

          // Subtle soft upper eyelid crease right above closed lash
          if (!isHappySmile && closeAmt > 0.65) {
            const creaseA = ((closeAmt - 0.65) / 0.35) * 0.22;
            ctx.strokeStyle = `rgba(${lr}, ${lg}, ${lb}, ${creaseA.toFixed(3)})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(-eye.rx * 0.6, -eye.ry * 0.35);
            ctx.quadraticCurveTo(0, -eye.ry * 0.58, eye.rx * 0.6, -eye.ry * 0.35);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Step C: Stamp overlapping bangs back cleanly in front of eyelid & lash
      if (bangsImg) {
        const avgEyeY = (spec.eyes[0].y + spec.eyes[1].y) * 0.5;
        const [dx, dy] = bodyOffsetAt(avgEyeY, t);
        ctx.drawImage(bangsImg, PAD + dx, PAD + dy, spec.w, spec.h);
      }
    }

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!reducedMotion) simT += dt;

      // Reactions & excitement springs
      const isHappy = now < reactRef.current.happyUntil;
      const isExcited = now < reactRef.current.tailExciteUntil;
      exciteS.t = isExcited ? 1 : 0;
      blushS.t = isHappy || isExcited ? 1 : 0;

      if (reactRef.current.nodImpulse !== 0) {
        nodS.v += reactRef.current.nodImpulse;
        reactRef.current.nodImpulse = 0;
      }
      if (reactRef.current.startleImpulse !== 0) {
        swayS.v += reactRef.current.startleImpulse;
        reactRef.current.startleImpulse = 0;
      }

      // Pointer tracking or gentle idle glance toward ocean window
      const ptr = pointerRef.current;
      const headStageX = spec.left + spec.hitHead.x + spec.hitHead.w * 0.5;
      const headStageY = spec.top + spec.hitHead.y + spec.hitHead.h * 0.5;

      if (ptr && ptr.active && !reducedMotion) {
        const nx = Math.max(-1, Math.min(1, (ptr.x - headStageX) / 260));
        const ny = Math.max(-1, Math.min(1, (ptr.y - headStageY) / 220));
        swayS.t = nx * (anchor === 'prone' ? 1.8 : 2.8);
        nodS.t = ny * (anchor === 'prone' ? 0.9 : 1.4);
      } else {
        if (simT >= nextIdleLook) {
          nextIdleLook = simT + 3.6 + Math.random() * 4.2;
          // Occasionally glance slightly toward the circular underwater window
          idleLookTarget = Math.random() < 0.55 ? (anchor === 'stand' ? -1.8 : 1.9) : 0;
        }
        swayS.t = idleLookTarget;
        nodS.t = 0;
      }

      stepSpring(swayS, dt);
      stepSpring(nodS, dt);
      stepSpring(blushS, dt);
      stepSpring(exciteS, dt);

      // Advance tail & leg phases continuously (smooth speed changes, zero phase jumps!)
      const tailSpeed = spec.tailFreq * (1 + exciteS.x * 2.1);
      tailPhase += dt * tailSpeed;
      const legSpeed = 2.4 * (1 + exciteS.x * 0.85);
      legPhase += dt * legSpeed;

      // Natural asymmetric anime blinking timer (quick close, brief soft hold, gentle open)
      let blinkAmt = 0;
      if (!reducedMotion) {
        if (blinkProgress < 0 && simT >= nextBlink) {
          blinkProgress = 0;
          doubleBlink = Math.random() < 0.22;
        }
        if (blinkProgress >= 0) {
          const blinkDur = anchor === 'prone' ? 0.24 : 0.21;
          blinkProgress += dt / blinkDur;
          if (blinkProgress >= 1) {
            blinkProgress = -1;
            nextBlink = simT + (doubleBlink ? 0.16 : 2.8 + Math.random() * 3.4);
            doubleBlink = false;
          } else if (blinkProgress < 0.34) {
            // Fast ease-in close
            const u = blinkProgress / 0.34;
            blinkAmt = 1 - (1 - u) * (1 - u);
          } else if (blinkProgress < 0.48) {
            // Brief natural closed hold
            blinkAmt = 1;
          } else {
            // Smooth gentle reopen
            const u = (blinkProgress - 0.48) / 0.52;
            blinkAmt = Math.cos(u * Math.PI * 0.5);
          }
        }
      }
      const happyAmt = isHappy ? Math.min(1, blushS.x * 1.25) : 0;

      // Draw frame
      ctx.clearRect(0, 0, cw, ch);
      drawWavingTail(exciteS.x);
      if (anchor === 'prone') {
        drawProneLegs(exciteS.x);
      }
      drawElasticBody(simT);
      drawEyesAndBlush(simT, blinkAmt, happyAmt);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [anchor, spec, pointerRef]);

  const handlePatHead = () => {
    const now = performance.now();
    reactRef.current.happyUntil = now + 1900;
    reactRef.current.tailExciteUntil = now + 2600;
    reactRef.current.nodImpulse = 28;
    const { lang: l, onSpeak: say, onSpawnHeart: heart } = callbacksRef.current;
    say(pick(LINES[l].head));
    heart(spec.left + spec.hitHead.x + spec.hitHead.w * 0.5, spec.top + spec.hitHead.y + 8);
  };

  const handlePokeTail = () => {
    const now = performance.now();
    reactRef.current.tailExciteUntil = now + 2400;
    reactRef.current.startleImpulse = anchor === 'stand' ? -24 : 24;
    reactRef.current.nodImpulse = -16;
    const { lang: l, onSpeak: say } = callbacksRef.current;
    say(pick(LINES[l].tail));
  };

  const handleTapBody = () => {
    const now = performance.now();
    reactRef.current.tailExciteUntil = now + 1500;
    reactRef.current.nodImpulse = 14;
    const { lang: l, onSpeak: say } = callbacksRef.current;
    say(pick(LINES[l].body));
  };

  return (
    <>
      {/* Ground / mattress contact shadows */}
      {spec.shadows.map((sh, idx) => (
        <div
          key={`${anchor}-sh-${idx}`}
          aria-hidden="true"
          className="pointer-events-none absolute z-20 rounded-full"
          style={{
            left: sh.left,
            top: sh.top,
            width: sh.w,
            height: sh.h,
            background: `radial-gradient(closest-side, rgba(6, 10, 20, ${sh.opacity}), rgba(6, 10, 20, 0))`,
          }}
        />
      ))}

      {/* Living multi-part animated whale-girl canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-20 select-none"
        style={{
          left: spec.left - PAD,
          top: spec.top - PAD,
          width: spec.w + PAD * 2,
          height: spec.h + PAD * 2,
        }}
      />

      {/* Interactive touch hit regions strictly over the character */}
      <div
        className="pointer-events-none absolute z-20"
        style={{ left: spec.left, top: spec.top, width: spec.w, height: spec.h }}
      >
        <button
          onClick={handlePatHead}
          aria-label={lang === 'zh' ? '摸摸鲸鱼娘的头' : 'Pat head'}
          className="pointer-events-auto absolute cursor-pointer rounded-full"
          style={{
            left: spec.hitHead.x,
            top: spec.hitHead.y,
            width: spec.hitHead.w,
            height: spec.hitHead.h,
          }}
        />
        <button
          onClick={handlePokeTail}
          aria-label={lang === 'zh' ? '戳戳鲸鱼尾巴' : 'Poke whale tail'}
          className="pointer-events-auto absolute cursor-pointer rounded-full"
          style={{
            left: spec.hitTail.x,
            top: spec.hitTail.y,
            width: spec.hitTail.w,
            height: spec.hitTail.h,
          }}
        />
        <button
          onClick={handleTapBody}
          aria-label={lang === 'zh' ? '和鲸鱼娘互动' : 'Interact with whale girl'}
          className="pointer-events-auto absolute cursor-pointer rounded-xl"
          style={{
            left: spec.hitBody.x,
            top: spec.hitBody.y,
            width: spec.hitBody.w,
            height: spec.hitBody.h,
          }}
        />
      </div>
    </>
  );
}

export default WhaleLivingCanvas;