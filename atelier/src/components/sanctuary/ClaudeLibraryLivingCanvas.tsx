import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { Lang } from '@/types';
import { getCachedImage, loadCachedImage } from '@/lib/sceneAssets';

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

const SOURCE_RIGS: Record<ClaudeAnchorId, ClaudeRigSpec> = {
  desk: {
    left: 224,
    top: 294,
    w: 184,
    h: 224,
    bodySrc: '/assets/scenes/claude/rig/A_body.png',
    blinkSkinSrc: '/assets/scenes/claude/rig/A_blink_skin.png',
    pinY: 112,
    breezeAmp: 0.42,
    skinRgb: [246, 201, 176],
    lashRgb: [62, 36, 24],
    eyes: [
      { x: 43.5, y: 42.67, rx: 4.1, ry: 2.25, rot: -0.22 },
      { x: 55.83, y: 39.67, rx: 3.25, ry: 2.2, rot: -0.3 },
    ],
    cheeks: [
      [42.2, 46.5],
      [56.5, 43.5],
    ],
    hitHead: { x: 24, y: 14, w: 46, h: 48 },
    hitBook: { x: 80, y: 68, w: 54, h: 32 },
    hitBody: { x: 22, y: 62, w: 120, h: 145 },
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
    pinY: 186,
    breezeAmp: 1.4,
    skinRgb: [234, 207, 181],
    lashRgb: [66, 38, 24],
    eyes: [
      { x: 87, y: 23.8, rx: 2.88, ry: 1.62, rot: -0.12 },
      { x: 95.97, y: 20.63, rx: 3, ry: 1.76, rot: -0.3 },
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
    pinY: 211,
    breezeAmp: 0.85,
    skinRgb: [239, 206, 181],
    lashRgb: [64, 36, 22],
    eyes: [
      { x: 79.49, y: 26.36, rx: 2.94, ry: 1.79, rot: -0.17 },
      { x: 89.75, y: 22.79, rx: 3.28, ry: 1.94, rot: -0.32 },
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

// Crown to chin in the original transparent artwork. Scale the standing
// poses to the desk portrait without moving their shoe contact points.
const deskHeadHeight = (112 / 672) * SOURCE_RIGS.desk.h;
function standingRig(
  pose: ClaudeRigSpec,
  headPixels: number,
  imageHeight: number,
  shoeX: number,
): ClaudeRigSpec {
  const scale = deskHeadHeight / ((pose.h * headPixels) / imageHeight);
  const floor = pose.top + pose.h;
  const pivot = pose.left + shoeX;
  const box = (b: ClaudeRigSpec['hitHead']) => ({
    x: b.x * scale,
    y: b.y * scale,
    w: b.w * scale,
    h: b.h * scale,
  });
  const eye = (e: EyeSpec) => ({
    x: e.x * scale,
    y: e.y * scale,
    rx: e.rx * scale,
    ry: e.ry * scale,
    rot: e.rot,
  });
  const point = ([x, y]: [number, number]): [number, number] => [x * scale, y * scale];
  return {
    ...pose,
    left: pivot - shoeX * scale,
    top: floor - pose.h * scale,
    w: pose.w * scale,
    h: pose.h * scale,
    pinY: pose.pinY * scale,
    eyes: [eye(pose.eyes[0]), eye(pose.eyes[1])],
    cheeks: [point(pose.cheeks[0]), point(pose.cheeks[1])],
    hitHead: box(pose.hitHead),
    hitBook: box(pose.hitBook),
    hitBody: box(pose.hitBody),
    shadows: pose.shadows.map((sh) => ({
      ...sh,
      left: pivot + (sh.left - pivot) * scale,
      w: sh.w * scale,
    })),
  };
}

const RIGS = {
  desk: SOURCE_RIGS.desk,
  window: standingRig(SOURCE_RIGS.window, 106, 786, 85),
  gallery: standingRig(SOURCE_RIGS.gallery, 118, 882, 82),
};

export function claudeHeartPosition(anchor: ClaudeAnchorId) {
  const { left, top, hitHead } = RIGS[anchor];
  return { x: left + hitHead.x + hitHead.w / 2, y: top + hitHead.y - 8 };
}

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
      'The little book beneath the clock opens the Reading Room.',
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
      '点一下挂钟下的小书，就能去阅读室。',
      '庭院吹进来的晨风很舒服呢。',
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

// Local contours in the original face crops. Follow the fringe on each side
// so a moving eyelid never repaints the adjacent hair or eyebrow.
const eyelids = {
  desk: {
    x: 110,
    y: 104,
    w: 552,
    h: 672,
    path: 'M9 26Q16 14 28 17L34 22Q22 40 11 29Z M46 17Q57 3 65 8L66 13Q57 29 46 20Z',
  },
  window: {
    x: 288,
    y: 58,
    w: 588,
    h: 786,
    path: 'M14 26Q21 19 27 23L32 26Q28 36 17 31Z M43 20Q50 9 61 10L62 15Q56 26 43 21Z',
  },
  gallery: {
    x: 263,
    y: 66,
    w: 612,
    h: 882,
    path: 'M12 28Q20 19 28 23L33 27Q29 36 16 34Z M46 19Q54 8 65 9L66 14Q61 26 46 22Z',
  },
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

      let bodyImg: HTMLImageElement | null = getCachedImage(spec.bodySrc);
      let blinkSkinImg: HTMLImageElement | null = getCachedImage(spec.blinkSkinSrc);
      let cancelled = false;

      if (!bodyImg || !blinkSkinImg) {
        void Promise.all([
          bodyImg
            ? Promise.resolve()
            : loadCachedImage(spec.bodySrc).then((im) => {
                if (!cancelled) bodyImg = im;
              }),
          blinkSkinImg
            ? Promise.resolve()
            : loadCachedImage(spec.blinkSkinSrc).then((im) => {
                if (!cancelled) blinkSkinImg = im;
              }),
        ]);
      }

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
        const u = Math.min(1, (spec.pinY - ly) / Math.max(1, spec.pinY - spec.hitHead.y - spec.hitHead.h));
        const ease = u * u * (3 - 2 * u);
        const breatheY = -Math.sin(t * 1.4) * (anchor === 'desk' ? 0.95 : 1.35) * ease;
        const idleSwayX = Math.sin(t * 0.78 + 0.5) * spec.breezeAmp * ease;
        return [idleSwayX + swayS.x * ease, breatheY + nodS.x * ease];
      }

      function drawElasticBody(t: number) {
        if (!ctx || !bodyImg) return;
        // Face, eyelids and fringe share one transform. Only the torso flexes.
        const head = spec.hitHead.y + spec.hitHead.h;
        const [hx, hy] = bodyOffsetAt(0, t);
        const ratio = bodyImg.naturalHeight / spec.h;
        ctx.drawImage(
          bodyImg,
          0,
          0,
          bodyImg.naturalWidth,
          (head + 0.5) * ratio,
          PAD + hx,
          PAD + hy,
          spec.w,
          head + 0.5,
        );
        const dh = (spec.h - head) / 30;
        for (let i = 0; i < 30; i++) {
          const y = head + i * dh;
          const [dx, dy] = bodyOffsetAt(y + dh / 2, t);
          ctx.drawImage(
            bodyImg,
            0,
            y * ratio,
            bodyImg.naturalWidth,
            (dh + 0.55) * ratio,
            PAD + dx,
            PAD + y + dy,
            spec.w,
            dh + 0.55,
          );
        }
      }

      const contour = eyelids[anchor];
      const mask = new Path2D(contour.path);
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

        const close = Math.max(blinkAmt, happyAmt);
        if (close < 0.01) return;
        const [dx, dy] = bodyOffsetAt(0, t);
        ctx.save();
        ctx.translate(PAD + dx, PAD + dy);
        ctx.scale(spec.w / contour.w, spec.h / contour.h);
        ctx.translate(contour.x, contour.y);
        ctx.clip(mask);
        ctx.translate(-contour.x, -contour.y);
        ctx.scale(contour.w / spec.w, contour.h / spec.h);
        for (const { x, y, rx, ry, rot } of spec.eyes) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.scale(rx, ry);
          // Sweep a curved mask across the iris, including the outer lash tips.
          const edge = -1.42 + 2.95 * close;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(-1.35, -1.6);
          ctx.lineTo(1.35, -1.6);
          ctx.lineTo(1.35, edge);
          ctx.quadraticCurveTo(0, edge - 0.6 * (1 - close), -1.35, edge);
          ctx.clip();

          const tint = ctx.createLinearGradient(0, -1.4, 0, 1.4);
          tint.addColorStop(0, 'rgb(' + spec.skinRgb.map((v) => v - 20) + ')');
          tint.addColorStop(1, 'rgb(' + spec.skinRgb + ')');
          ctx.fillStyle = tint;
          ctx.fillRect(-1.4, -1.5, 2.8, 3);
          if (blinkSkinImg) {
            ctx.globalAlpha = 0.55;
            ctx.scale(1 / rx, 1 / ry);
            ctx.rotate(-rot);
            ctx.drawImage(blinkSkinImg, -x, -y, spec.w, spec.h);
          }
          ctx.restore();
          const lid = Math.min(edge, 0.12);
          const arch = lid - 0.4 + close * 1.1 - happyAmt * 1.6;
          ctx.fillStyle = 'rgb(' + spec.lashRgb + ')';
          ctx.globalAlpha = Math.min(1, close * 3);
          ctx.beginPath();
          ctx.moveTo(-1, lid - 0.12);
          ctx.quadraticCurveTo(0, arch - 0.41, 1, lid - 0.12);
          ctx.quadraticCurveTo(0, arch + 0.41, -1, lid - 0.12);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();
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
            const blinkDur = 0.245;
            blinkProgress += dt / blinkDur;
            if (blinkProgress >= 1) {
              blinkProgress = -1;
              nextBlink = simT + (doubleBlink ? 0.16 : 2.9 + Math.random() * 3.5);
              doubleBlink = false;
            } else if (blinkProgress < 0.34) {
              const u = blinkProgress / 0.34;
              blinkAmt = u * u * (3 - 2 * u);
            } else if (blinkProgress < 0.48) {
              blinkAmt = 1;
            } else {
              const u = (blinkProgress - 0.48) / 0.52;
              blinkAmt = 1 - u * u * (3 - 2 * u);
            }
          }
        }
        const happyAmt = Math.min(1, Math.max(0, blushS.x * 1.25));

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
      const { x, y } = claudeHeartPosition(anchor);
      heart(x, y);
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
          data-claude-pose={anchor}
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
            className="pointer-events-auto absolute z-10 cursor-pointer rounded-lg"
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
