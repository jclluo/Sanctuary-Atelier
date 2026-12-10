import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { Lang } from '@/types';

export type ClaudeAnchorId = 'desk' | 'window' | 'gallery';

export interface ClaudeLibraryHandle {
  nod: () => void;
  happy: (ms?: number) => void;
}

export interface ClaudeLibraryLivingCanvasProps {
  anchor: ClaudeAnchorId;
  lang: Lang;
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

interface ClaudeRigSpec {
  left: number;
  top: number;
  w: number;
  h: number;
  bodySrc: string;
  blinkSkinSrc: string;
  bangsSrc: string;
  /** Y coordinate in sprite local px below which sprite stays pinned to chair/floor */
  pinY: number;
  /** Subtle breeze micro-sway amplitude on hair/ribbons */
  breezeAmp: number;
  skinRgb: [number, number, number];
  lashRgb: [number, number, number];
  eyes: [EyeSpec, EyeSpec];
  cheeks: [[number, number], [number, number]];
  hitHead: { x: number; y: number; w: number; h: number };
  hitBook: { x: number; y: number; w: number; h: number };
  hitBody: { x: number; y: number; w: number; h: number };
  shadows: ReadonlyArray<{ left: number; top: number; w: number; h: number; opacity: number }>;
}

const RIGS: Record<ClaudeAnchorId, ClaudeRigSpec> = {
  desk: {
    left: 188,
    top: 228,
    w: 244,
    h: 308,
    bodySrc: '/assets/scenes/claude/rig/A_body.png',
    blinkSkinSrc: '/assets/scenes/claude/rig/A_blink_skin.png',
    bangsSrc: '/assets/scenes/claude/rig/A_bangs.png',
    pinY: 162,
    breezeAmp: 0.45,
    skinRgb: [249, 225, 201],
    lashRgb: [64, 40, 28],
    eyes: [
      { x: 113.0, y: 47.4, rx: 5.2, ry: 3.0, rot: 0.08 },
      { x: 127.6, y: 49.4, rx: 4.5, ry: 2.9, rot: 0.08 },
    ],
    cheeks: [
      [108.5, 53.5],
      [129.0, 55.2],
    ],
    hitHead: { x: 86, y: 12, w: 58, h: 58 },
    hitBook: { x: 146, y: 122, w: 66, h: 46 },
    hitBody: { x: 64, y: 74, w: 86, h: 146 },
    // Seated in-scene render already carries natural rug & chair shadows
    shadows: [],
  },
  window: {
    left: 564,
    top: 230,
    w: 165,
    h: 220,
    bodySrc: '/assets/scenes/claude/rig/B_body.png',
    blinkSkinSrc: '/assets/scenes/claude/rig/B_blink_skin.png',
    bangsSrc: '/assets/scenes/claude/rig/B_bangs.png',
    pinY: 186,
    breezeAmp: 1.4,
    skinRgb: [234, 207, 181],
    lashRgb: [66, 38, 24],
    eyes: [
      { x: 87.7, y: 23.2, rx: 3.2, ry: 1.9, rot: -0.18 },
      { x: 97.8, y: 20.5, rx: 3.5, ry: 2.0, rot: -0.18 },
    ],
    cheeks: [
      [85.4, 27.0],
      [99.5, 24.4],
    ],
    hitHead: { x: 69, y: 2, w: 44, h: 39 },
    hitBook: { x: 56, y: 45, w: 39, h: 39 },
    hitBody: { x: 57, y: 42, w: 61, h: 139 },
    shadows: [
      { left: 604, top: 438, w: 82, h: 18, opacity: 0.34 },
      { left: 586, top: 442, w: 72, h: 14, opacity: 0.18 },
    ],
  },
  gallery: {
    left: 761,
    top: 256,
    w: 171,
    h: 246,
    bodySrc: '/assets/scenes/claude/rig/C_body.png',
    blinkSkinSrc: '/assets/scenes/claude/rig/C_blink_skin.png',
    bangsSrc: '/assets/scenes/claude/rig/C_bangs.png',
    pinY: 211,
    breezeAmp: 0.85,
    skinRgb: [239, 206, 181],
    lashRgb: [64, 36, 22],
    eyes: [
      { x: 82.1, y: 24.9, rx: 3.5, ry: 2.2, rot: -0.22 },
      { x: 91.9, y: 22.0, rx: 3.8, ry: 2.3, rot: -0.22 },
    ],
    cheeks: [
      [79.6, 29.1],
      [94.1, 25.9],
    ],
    hitHead: { x: 62, y: 2, w: 47, h: 42 },
    hitBook: { x: 35, y: 49, w: 45, h: 44 },
    hitBody: { x: 55, y: 45, w: 65, h: 161 },
    shadows: [
      { left: 800, top: 488, w: 90, h: 18, opacity: 0.36 },
      { left: 780, top: 492, w: 78, h: 15, opacity: 0.16 },
    ],
  },
};

const LINES = {
  en: {
    head: [
      'Ahem—mind my hair ornament, please. Though… I suppose I do not mind.',
      'Morning light always makes the library feel wonderfully clear.',
      'Are you taking a short pause from work? Shall I pour a fresh cup of tea?',
    ],
    book: [
      'This volume holds my neatest notes. Everything stays in exact order.',
      'Would you like me to review your tasks or organize today’s agenda?',
      'A quiet morning and a well-bound edition—nothing finer.',
    ],
    body: [
      'Everything on the desk is arranged cleanly. Ready whenever you are.',
      'Click the gilded wall clock whenever you wish to step into the Reading Room.',
      'The courtyard breeze feels lovely today, does it not?',
    ],
  },
  zh: {
    head: [
      '咳……小心别弄乱我的向日葵发饰。不过……倒也不是不可以。',
      '上午的阳光照进回廊时，思路总是最清澈的。',
      '刚忙完一段吗？桌上的红茶还温着，趁热歇一会儿吧。',
    ],
    book: [
      '这本典籍里记着今天最要紧的脉络，页码一处都没乱。',
      '要一起核对下待办手记，还是先开一轮番茄钟？',
      '晴朗的上午配一本装帧考究的书，再体面不过了。',
    ],
    body: [
      '书桌已经收拾得一尘不染，随时可以开始专注。',
      '如果想去安静点的地方，点左墙的鎏金天文钟就能去阅读室。',
      '庭院吹进来的晨风很舒服呢。',
    ],
  },
};

function pick(list: string[]) {
  return list[Math.floor(Math.random() * list.length)] ?? '';
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

type Spring = { x: number; v: number; t: number; k: number };
const makeSpring = (x: number, k: number): Spring => ({ x, v: 0, t: x, k });
const stepSpring = (s: Spring, dt: number) => {
  const c = 2 * Math.sqrt(s.k);
  s.v += (s.k * (s.t - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
};

const PAD = 24;

export const ClaudeLibraryLivingCanvas = forwardRef<ClaudeLibraryHandle, ClaudeLibraryLivingCanvasProps>(
  function ClaudeLibraryLivingCanvas({ anchor, lang, pointerRef, onSpeak, onSpawnHeart }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const spec = RIGS[anchor];

    const reactRef = useRef({
      happyUntil: 0,
      nodImpulse: 0,
      swayImpulse: 0,
    });

    const callbacksRef = useRef({ lang, onSpeak, onSpawnHeart });
    callbacksRef.current = { lang, onSpeak, onSpawnHeart };

    useImperativeHandle(ref, () => ({
      nod: () => {
        reactRef.current.nodImpulse = 22;
      },
      happy: (ms = 1800) => {
        reactRef.current.happyUntil = performance.now() + ms;
        reactRef.current.nodImpulse = 20;
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cw = spec.w + PAD * 2;
      const ch = spec.h + PAD * 2;
      const dpr = 3;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      let bodyImg: HTMLImageElement | null = null;
      let blinkSkinImg: HTMLImageElement | null = null;
      let bangsImg: HTMLImageElement | null = null;
      let cancelled = false;

      Promise.all([
        loadImg(spec.bodySrc).then((im) => {
          if (!cancelled) bodyImg = im;
        }),
        loadImg(spec.blinkSkinSrc).then((im) => {
          if (!cancelled) blinkSkinImg = im;
        }),
        loadImg(spec.bangsSrc).then((im) => {
          if (!cancelled) bangsImg = im;
        }),
      ]);

      const swayS = makeSpring(0, 18);
      const nodS = makeSpring(0, 34);
      const blushS = makeSpring(0, 12);

      let nextBlink = 1.8 + Math.random() * 2.4;
      let blinkProgress = -1;
      let doubleBlink = false;
      let nextIdleLook = 3.5 + Math.random() * 3.5;
      let idleLookTarget = 0;

      let simT = 0;
      let rafId = 0;
      let last = performance.now();

      function bodyOffsetAt(ly: number, t: number): [number, number] {
        if (ly >= spec.pinY) return [0, 0];
        const u = Math.min(1, (spec.pinY - ly) / Math.max(1, spec.pinY));
        const ease = u * u * (3 - 2 * u);
        const breatheY = -Math.sin(t * 1.4) * (anchor === 'desk' ? 0.95 : 1.35) * ease;
        const idleSwayX = Math.sin(t * 0.78 + 0.5) * spec.breezeAmp * ease;
        return [idleSwayX + swayS.x * ease, breatheY + nodS.x * ease];
      }

      function drawElasticBody(t: number) {
        if (!ctx || !bodyImg) return;
        const strips = 30;
        const shSrc = bodyImg.naturalHeight / strips;
        const dh = spec.h / strips;

        for (let i = 0; i < strips; i++) {
          const ly = (i + 0.5) * dh;
          const [dx, dy] = bodyOffsetAt(ly, t);
          ctx.drawImage(
            bodyImg,
            0,
            i * shSrc,
            bodyImg.naturalWidth,
            shSrc + 0.6,
            PAD + dx,
            PAD + i * dh + dy,
            spec.w,
            dh + 0.7,
          );
        }
      }

      function drawEyesAndBlush(t: number, blinkAmt: number, happyAmt: number) {
        if (!ctx) return;

        // 1) Rosy cheek blush when happy/patted
        if (blushS.x > 0.02) {
          const ba = Math.min(0.36, blushS.x * 0.36);
          for (const [cx0, cy0] of spec.cheeks) {
            const [dx, dy] = bodyOffsetAt(cy0, t);
            const x = PAD + cx0 + dx;
            const y = PAD + cy0 + dy;
            const grd = ctx.createRadialGradient(x, y, 0.4, x, y, 5.4);
            grd.addColorStop(0, `rgba(248, 122, 114, ${ba.toFixed(3)})`);
            grd.addColorStop(1, 'rgba(248, 122, 114, 0)');
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.ellipse(x, y, 5.4, 3.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 2) Live2D top-to-bottom eyelid lowering with front orange bangs preserved
        const closeAmt = Math.max(blinkAmt, happyAmt);
        if (closeAmt <= 0.025) return;

        const [sr, sg, sb] = spec.skinRgb;
        const [lr, lg, lb] = spec.lashRgb;
        const isHappySmile = happyAmt > 0.45;

        for (const eye of spec.eyes) {
          const [dx, dy] = bodyOffsetAt(eye.y, t);
          const ex = PAD + eye.x + dx;
          const ey = PAD + eye.y + dy;

          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(eye.rot);

          if (blinkSkinImg) {
            const clipW = eye.rx * 2.8;
            const topY = -eye.ry * 1.45;
            const sweepH = eye.ry * 2.9 * closeAmt;
            ctx.beginPath();
            ctx.rect(-clipW * 0.5, topY, clipW, sweepH);
            ctx.clip();
            ctx.rotate(-eye.rot);
            ctx.translate(-ex, -ey);
            ctx.drawImage(blinkSkinImg, PAD + dx, PAD + dy, spec.w, spec.h);
          } else {
            const lidH = eye.ry * 2.2 * closeAmt;
            ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${Math.min(1, closeAmt * 1.15).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(0, -eye.ry + lidH * 0.5, eye.rx * 1.1, Math.max(0.5, lidH * 0.55), 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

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
            ctx.lineWidth = isHappySmile ? 1.15 : 1.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            if (isHappySmile) {
              const yBase = eye.ry * 0.25;
              ctx.moveTo(-eye.rx * 0.88, yBase);
              ctx.quadraticCurveTo(0, -eye.ry * 0.78, eye.rx * 0.88, yBase);
            } else {
              const yMid = (-0.62 + 0.96 * closeAmt) * eye.ry;
              const bend = (-0.34 + 0.76 * closeAmt) * eye.ry;
              ctx.moveTo(-eye.rx * 0.88, yMid);
              ctx.quadraticCurveTo(0, yMid + bend, eye.rx * 0.88, yMid - 0.08);
            }
            ctx.stroke();

            if (!isHappySmile && closeAmt > 0.65) {
              const creaseA = ((closeAmt - 0.65) / 0.35) * 0.2;
              ctx.strokeStyle = `rgba(${lr}, ${lg}, ${lb}, ${creaseA.toFixed(3)})`;
              ctx.lineWidth = 0.55;
              ctx.beginPath();
              ctx.moveTo(-eye.rx * 0.56, -eye.ry * 0.34);
              ctx.quadraticCurveTo(0, -eye.ry * 0.56, eye.rx * 0.56, -eye.ry * 0.34);
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        if (bangsImg) {
          const avgEyeY = (spec.eyes[0].y + spec.eyes[1].y) * 0.5;
          const [dx, dy] = bodyOffsetAt(avgEyeY, t);
          ctx.drawImage(bangsImg, PAD + dx, PAD + dy, spec.w, spec.h);
        }
      }

      const frame = (now: number) => {
        rafId = requestAnimationFrame(frame);
        if (document.hidden) {
          last = now;
          return;
        }
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (!reducedMotion) simT += dt;

        const isHappy = now < reactRef.current.happyUntil;
        blushS.t = isHappy ? 1 : 0;

        if (reactRef.current.nodImpulse !== 0) {
          nodS.v += reactRef.current.nodImpulse;
          reactRef.current.nodImpulse = 0;
        }
        if (reactRef.current.swayImpulse !== 0) {
          swayS.v += reactRef.current.swayImpulse;
          reactRef.current.swayImpulse = 0;
        }

        const ptr = pointerRef.current;
        const headStageX = spec.left + spec.hitHead.x + spec.hitHead.w * 0.5;
        const headStageY = spec.top + spec.hitHead.y + spec.hitHead.h * 0.5;

        if (ptr && ptr.active && !reducedMotion) {
          const nx = Math.max(-1, Math.min(1, (ptr.x - headStageX) / 280));
          const ny = Math.max(-1, Math.min(1, (ptr.y - headStageY) / 230));
          swayS.t = nx * (anchor === 'desk' ? 1.5 : 2.3);
          nodS.t = ny * (anchor === 'desk' ? 0.8 : 1.2);
        } else {
          if (simT >= nextIdleLook) {
            nextIdleLook = simT + 3.8 + Math.random() * 4.4;
            idleLookTarget = Math.random() < 0.5 ? (anchor === 'desk' ? 1.2 : -1.4) : 0;
          }
          swayS.t = idleLookTarget;
          nodS.t = 0;
        }

        stepSpring(swayS, dt);
        stepSpring(nodS, dt);
        stepSpring(blushS, dt);

        // Asymmetric natural blink curve
        let blinkAmt = 0;
        if (!reducedMotion) {
          if (blinkProgress < 0 && simT >= nextBlink) {
            blinkProgress = 0;
            doubleBlink = Math.random() < 0.2;
          }
          if (blinkProgress >= 0) {
            const blinkDur = 0.21;
            blinkProgress += dt / blinkDur;
            if (blinkProgress >= 1) {
              blinkProgress = -1;
              nextBlink = simT + (doubleBlink ? 0.16 : 2.9 + Math.random() * 3.5);
              doubleBlink = false;
            } else if (blinkProgress < 0.34) {
              const u = blinkProgress / 0.34;
              blinkAmt = 1 - (1 - u) * (1 - u);
            } else if (blinkProgress < 0.48) {
              blinkAmt = 1;
            } else {
              const u = (blinkProgress - 0.48) / 0.52;
              blinkAmt = Math.cos(u * Math.PI * 0.5);
            }
          }
        }
        const happyAmt = isHappy ? Math.min(1, blushS.x * 1.25) : 0;

        ctx.clearRect(0, 0, cw, ch);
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
      reactRef.current.happyUntil = performance.now() + 1900;
      reactRef.current.nodImpulse = 24;
      const { lang: l, onSpeak: say, onSpawnHeart: heart } = callbacksRef.current;
      say(pick(LINES[l].head));
      heart(spec.left + spec.hitHead.x + spec.hitHead.w * 0.5, spec.top + spec.hitHead.y + 6);
    };

    const handleTapBook = () => {
      reactRef.current.nodImpulse = 16;
      reactRef.current.swayImpulse = anchor === 'desk' ? 14 : -14;
      const { lang: l, onSpeak: say } = callbacksRef.current;
      say(pick(LINES[l].book));
    };

    const handleTapBody = () => {
      reactRef.current.nodImpulse = 12;
      const { lang: l, onSpeak: say } = callbacksRef.current;
      say(pick(LINES[l].body));
    };

    return (
      <>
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
              background: `radial-gradient(closest-side, rgba(62, 42, 22, ${sh.opacity}), rgba(62, 42, 22, 0))`,
            }}
          />
        ))}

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

        <div
          className="pointer-events-none absolute z-20"
          style={{ left: spec.left, top: spec.top, width: spec.w, height: spec.h }}
        >
          <button
            type="button"
            onClick={handlePatHead}
            aria-label={lang === 'zh' ? '摸摸 Claude 的头' : 'Pat Claude head'}
            className="pointer-events-auto absolute cursor-pointer rounded-full"
            style={{
              left: spec.hitHead.x,
              top: spec.hitHead.y,
              width: spec.hitHead.w,
              height: spec.hitHead.h,
            }}
          />
          <button
            type="button"
            onClick={handleTapBook}
            aria-label={lang === 'zh' ? '查看 Claude 的书' : 'Inspect book'}
            className="pointer-events-auto absolute cursor-pointer rounded-lg"
            style={{
              left: spec.hitBook.x,
              top: spec.hitBook.y,
              width: spec.hitBook.w,
              height: spec.hitBook.h,
            }}
          />
          <button
            type="button"
            onClick={handleTapBody}
            aria-label={lang === 'zh' ? '和 Claude 互动' : 'Interact with Claude'}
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
  },
);

export default ClaudeLibraryLivingCanvas;
