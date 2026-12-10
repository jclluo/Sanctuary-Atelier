import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { Lang } from '@/types';

export interface ClaudeLivingHandle {
  glance: (target: string, ms?: number) => void;
  nod: (count?: number) => void;
  happy: () => void;
  express: (name: 'smiling' | 'pouting' | 'blushing', ms?: number) => void;
  think: (on: boolean) => void;
  talk: (ms: number) => void;
  pointer: (stageX: number, stageY: number) => void;
}

interface Props {
  lang: Lang;
  stageRectRef: React.RefObject<{ x: number; y: number; k: number }>;
  openTaskCount: number;
  todayEventCount: number;
  onSpeak: (text: string) => void;
  onSpawnHeart: (x: number, y: number) => void;
}

const REACTIONS = {
  en: {
    crown: ["Mm… that's nice.", 'Hehe — are you patting my head?', 'My hair is going to be a mess…'],
    face: ["H-hey! Don't poke my face.", '…That tickles.', 'W-what is it?'],
    ornament: ["You noticed my flower? It's a sunflower.", 'Careful — the ribbon comes undone easily.'],
    hair: ["Please don't tug my hair.", 'It took ages to brush this morning.'],
    book: ['My ledger says: {n} open tasks, {e} events today.', 'Everything you plan goes in this book. {n} still open.'],
    hand: ['Need a hand with something?', 'These gloves keep the ink off.'],
    brooch: ['This brooch? A gift from an old friend.', "It's a sunflower too — my favourite."],
    body: ["Yes? I'm listening.", 'Is there something on my sleeve?'],
    spam: ["Okay, okay — I'm awake! Shall we get back to work?"],
    patLong: ["Ehehe… you're going to make me sleepy.", 'A-alright, I get it, I did well today…'],
    patEnd: ['Hehe. Thank you.', 'Mm… that was nice.'],
    patEnd2: ['…My hair is a total mess now. Worth it.', 'O-okay, back to work. …Thanks.'],
  },
  zh: {
    crown: ['嗯……挺舒服的。', '嘿嘿，是在摸我的头吗？', '头发要被你弄乱啦……'],
    face: ['喂，别戳我的脸啦。', '……好痒。', '怎、怎么了？'],
    ornament: ['你注意到我的花了？是向日葵哦。', '小心，丝带很容易松开的。'],
    hair: ['别拽我的头发嘛。', '今天早上梳了好久的。'],
    book: ['记事本上写着：还有 {n} 件待办，今天 {e} 个日程。', '你说的事我都记在这本书里。还有 {n} 件没做完。'],
    hand: ['需要帮忙吗？', '戴手套是为了不沾到墨水。'],
    brooch: ['这枚胸针？是老朋友送的。', '这也是向日葵——我最喜欢的花。'],
    body: ['嗯？我在听。', '我袖子上沾了什么吗？'],
    spam: ['好啦好啦，我醒着呢！我们继续干活吧？'],
    patLong: ['嘿嘿……再摸我就要睡着了。', '好、好啦，我知道我今天表现很好……'],
    patEnd: ['嘿嘿，谢谢你。', '嗯……挺舒服的。'],
    patEnd2: ['……头发全乱了。不过值得。', '好、好了，回去干活吧。……谢谢。'],
  },
};

function pick(arr: string[], vars?: Record<string, number>): string {
  let s = arr[Math.floor(Math.random() * arr.length)] ?? '';
  if (vars) {
    s = s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
  }
  return s;
}

export const ClaudeLivingCanvas = forwardRef<ClaudeLivingHandle, Props>(function ClaudeLivingCanvas(
  { lang, stageRectRef, openTaskCount, todayEventCount, onSpeak, onSpawnHeart },
  ref,
) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ lang, openTaskCount, todayEventCount, onSpeak, onSpawnHeart });
  propsRef.current = { lang, openTaskCount, todayEventCount, onSpeak, onSpawnHeart };

  const apiRef = useRef<ClaudeLivingHandle>({
    glance: () => undefined,
    nod: () => undefined,
    happy: () => undefined,
    express: () => undefined,
    think: () => undefined,
    talk: () => undefined,
    pointer: () => undefined,
  });

  useImperativeHandle(ref, () => ({
    glance: (t, ms) => apiRef.current.glance(t, ms),
    nod: (c) => apiRef.current.nod(c),
    happy: () => apiRef.current.happy(),
    express: (n, ms) => apiRef.current.express(n, ms),
    think: (on) => apiRef.current.think(on),
    talk: (ms) => apiRef.current.talk(ms),
    pointer: (x, y) => apiRef.current.pointer(x, y),
  }));

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;

    const R = 2;
    const SW = 747;
    const SH = 542;
    const CW = 747;
    const CH = 582;
    const CTOP = 58;
    const SPR_X = 330;
    const SPR_Y = 69;
    const PIV: [number, number] = [382.2, 218.4];
    const MOUTH: [number, number] = [387, 169];
    const LASH: [number, number, number] = [48, 24, 18];
    const REGION = ['', 'crown', 'face', 'ornament', 'hair', 'book', 'hand', 'brooch', 'body'] as const;
    const FB: [number, number, number, number] = [322, 86, 441, 199];
    const FBW = FB[2] - FB[0] + 1;
    const FBH = FB[3] - FB[1] + 1;
    const EXPR = ['smiling', 'pouting', 'blushing'] as const;
    const EW: Record<(typeof EXPR)[number], number> = { smiling: 0, pouting: 0, blushing: 0 };

    type Spring = { x: number; v: number; t: number; k: number };
    const sp = (x: number, k: number): Spring => ({ x, v: 0, t: x, k });
    const S = {
      hx: sp(0, 26),
      hy: sp(0, 26),
      rot: sp(0, 22),
      ex: sp(0, 160),
      ey: sp(0, 160),
      hair: sp(0, 7),
      book: sp(0, 30),
      blush: sp(0, 10),
      lean: sp(0, 14),
    };
    const step = (s: Spring, dt: number) => {
      const c = 2 * Math.sqrt(s.k);
      s.v += (s.k * (s.t - s.x) - c * s.v) * dt;
      s.x += s.v * dt;
    };

    type Look = { hx: number; hy: number; rot: number; ex: number; ey: number };
    const LOOKS: Record<string, Look> = {
      viewer: { hx: 0, hy: 0, rot: 0, ex: 0, ey: 0 },
      side: { hx: -0.5, hy: 0.1, rot: -0.012, ex: -0.7, ey: 0.1 },
      todo: { hx: -1.4, hy: 0.8, rot: -0.024, ex: -1.4, ey: 0.7 },
      pomo: { hx: -1.2, hy: -0.5, rot: -0.014, ex: -1.4, ey: -0.7 },
      cal: { hx: 1.4, hy: 0.4, rot: 0.024, ex: 1.4, ey: 0.4 },
      dialog: { hx: 0.7, hy: 1, rot: 0.014, ex: 0.9, ey: 0.9 },
      book: { hx: -0.8, hy: 1.4, rot: -0.03, ex: -1.1, ey: 1.1 },
      think: { hx: 0.8, hy: -0.7, rot: 0.028, ex: 1, ey: -1 },
      away: { hx: 1.2, hy: 0.3, rot: 0.03, ex: 1.4, ey: 0.5 },
      tiltL: { hx: -0.4, hy: 0.3, rot: -0.05, ex: -0.3, ey: 0 },
      tiltR: { hx: 0.5, hy: 0.3, rot: 0.045, ex: 0.3, ey: 0 },
      brooch: { hx: 0.1, hy: 1.6, rot: 0.01, ex: 0, ey: 1.3 },
      hairL: { hx: -0.8, hy: 0.5, rot: -0.02, ex: -1.4, ey: 0.6 },
      hairR: { hx: 0.9, hy: 0.5, rot: 0.02, ex: 1.4, ey: 0.6 },
    };

    const mind = {
      forced: null as string | null,
      until: 0,
      next: 0,
      ptT: -1e9,
      px: 519,
      py: 135,
      think: false,
      talkUntil: 0,
      nods: [] as number[],
      blinkAt: 0,
      blinkT: -1,
      lastLook: 'viewer',
      expr: null as (typeof EXPR)[number] | null,
      exprUntil: 0,
      oUntil: 0,
      swish: 0,
      swishDir: 1,
      pat: null as null | {
        source: 'drag' | 'hover';
        x0: number;
        lastX: number;
        lastDir: number;
        dist: number;
        rev: number;
        t0: number;
        tLast: number;
        heart: number;
        saidLong: boolean;
      },
      clicks: [] as number[],
      sayAt: 0,
    };

    const setLook = (L: Look) => {
      S.hx.t = L.hx;
      S.hy.t = L.hy;
      S.rot.t = L.rot;
      S.ex.t = L.ex;
      S.ey.t = L.ey;
    };
    const maybeBlink = (p: number) => {
      if (Math.random() < p && mind.blinkT < 0) mind.blinkT = 0;
    };

    const api: ClaudeLivingHandle = {
      glance(name, ms = 1500) {
        mind.forced = name;
        mind.until = performance.now() + ms;
        setLook(LOOKS[name] || LOOKS.viewer);
        maybeBlink(0.4);
      },
      nod(n = 1) {
        const t = performance.now();
        for (let i = 0; i < n; i++) mind.nods.push(t + i * 380);
      },
      express(name, ms = 1800) {
        mind.expr = name;
        mind.exprUntil = performance.now() + ms;
      },
      happy() {
        api.glance('viewer', 2200);
        api.nod(2);
        api.express('smiling', 2400);
      },
      think(on) {
        mind.think = on;
        if (on) {
          setLook(LOOKS.think);
          maybeBlink(1);
        } else {
          api.glance('viewer', 1800);
        }
      },
      talk(ms) {
        mind.talkUntil = performance.now() + ms;
        if (!mind.think && !(mind.forced && performance.now() < mind.until)) {
          api.glance('viewer', Math.max(1200, ms));
        }
      },
      pointer(x, y) {
        mind.ptT = performance.now();
        mind.px = x;
        mind.py = y;
      },
    };
    apiRef.current = api;

    let disposed = false;
    let raf = 0;
    let gl: WebGLRenderingContext | null = null;
    let texS: WebGLTexture | null = null;
    const U: Record<string, WebGLUniformLocation | null> = {};
    let B8: Uint8ClampedArray;
    let W8: Uint8ClampedArray;
    let C8: Uint8ClampedArray;
    let MB: Uint8ClampedArray;
    let EX: Uint8ClampedArray;
    let ready = false;

    interface EyeData {
      pix: number[];
      cols: Record<number, { top: number; bot: number }>;
      rows: Record<number, { l: number; r: number }>;
      skinOf: (x: number) => number[];
      xs: number[];
      corners: [[number, number], [number, number]];
      cover: Float32Array;
      bw: number;
      bh: number;
      cx: number;
      h: number;
      box: [number, number, number, number];
    }
    let eyes: EyeData[] = [];
    const mouthBox: [number, number, number, number] = [MOUTH[0] - 9, MOUTH[1] - 3, MOUTH[0] + 10, MOUTH[1] + 7];

    const speakKey = (key: keyof typeof REACTIONS.en, vars?: Record<string, number>) => {
      const now = performance.now();
      if (now - mind.sayAt > 650) {
        mind.sayAt = now;
        const { lang: curLang, onSpeak: speak } = propsRef.current;
        speak(pick(REACTIONS[curLang][key], vars));
        api.talk(1400);
      }
    };

    const react = (region: string) => {
      const now = performance.now();
      mind.clicks = mind.clicks.filter((t) => now - t < 4000);
      mind.clicks.push(now);
      if (mind.clicks.length >= 6) {
        mind.clicks = [];
        api.glance('away', 2400);
        api.express('pouting', 3000);
        S.hy.v -= 9;
        speakKey('spam');
        return;
      }
      switch (region) {
        case 'crown':
          api.glance(Math.random() < 0.5 ? 'tiltL' : 'tiltR', 1800);
          api.express('smiling', 2000);
          api.nod(2);
          speakKey('crown');
          break;
        case 'face':
          S.hy.v -= 22;
          S.lean.v += 6;
          mind.oUntil = now + 450;
          api.express('blushing', 2600);
          window.setTimeout(() => api.glance('away', 1600), 260);
          speakKey('face');
          break;
        case 'ornament':
          api.glance('tiltR', 2000);
          api.express('smiling', 2000);
          speakKey('ornament');
          break;
        case 'hair': {
          const left = mind.px < SPR_X + PIV[0] / R;
          mind.swish = 7;
          mind.swishDir = left ? -1 : 1;
          S.hair.v += (left ? -1 : 1) * 30;
          api.glance(left ? 'hairL' : 'hairR', 1500);
          api.express('pouting', 2200);
          speakKey('hair');
          break;
        }
        case 'book':
          S.book.t = -5;
          window.setTimeout(() => {
            S.book.t = 0;
          }, 1600);
          api.glance('book', 1900);
          speakKey('book', {
            n: propsRef.current.openTaskCount,
            e: propsRef.current.todayEventCount,
          });
          break;
        case 'hand':
          S.book.v -= 26;
          api.glance('book', 1200);
          window.setTimeout(() => api.glance('viewer', 1500), 1200);
          speakKey('hand');
          break;
        case 'brooch':
          api.glance('brooch', 1300);
          window.setTimeout(() => {
            api.glance('viewer', 1600);
            api.express('smiling', 1600);
          }, 1300);
          speakKey('brooch');
          break;
        default:
          S.lean.v += 9;
          api.glance(Math.random() < 0.5 ? 'tiltL' : 'tiltR', 1500);
          maybeBlink(1);
          speakKey('body');
      }
    };

    const hitTest = (clientX: number, clientY: number): string | null => {
      if (!ready) return null;
      const st = stageRectRef.current;
      const x = (clientX - st.x) / st.k;
      const y = (clientY - st.y) / st.k;
      const sx = Math.round((x - SPR_X) * R);
      const sy = Math.round((y - SPR_Y) * R);
      if (sx < 0 || sy < 0 || sx >= SW || sy >= SH) return null;
      if (B8[(sy * SW + sx) * 4 + 3] < 60) return null;
      return REGION[Math.round(MB[(sy * SW + sx) * 4 + 2] / 25)] || 'body';
    };

    const PAT_REGIONS: Record<string, boolean> = { crown: true, ornament: true };
    const patStart = (x: number, source: 'drag' | 'hover') => {
      mind.pat = {
        source,
        x0: x,
        lastX: x,
        lastDir: 0,
        dist: 0,
        rev: 0,
        t0: performance.now(),
        tLast: performance.now(),
        heart: 0,
        saidLong: false,
      };
      mind.forced = 'pat';
      mind.until = Infinity;
    };
    const patMove = (x: number) => {
      const P = mind.pat;
      if (!P) return;
      const dx = x - P.lastX;
      if (Math.abs(dx) < 0.3) return;
      const dir = Math.sign(dx);
      if (P.lastDir && dir !== P.lastDir) P.rev++;
      P.lastDir = dir;
      P.lastX = x;
      P.dist += Math.abs(dx);
      P.tLast = performance.now();
      const off = Math.max(-2.6, Math.min(2.6, (x - P.x0) * 0.22));
      S.hx.t = off;
      S.rot.t = off * 0.014;
      S.hy.t = 0.7;
      S.ex.t = off * 0.2;
      S.ey.t = -0.6;
      if (P.dist > 14) api.express(P.dist > 260 ? 'blushing' : 'smiling', 1200);
      if (P.dist > 260 && !P.saidLong) {
        P.saidLong = true;
        speakKey('patLong');
      }
      P.heart += Math.abs(dx);
      if (P.heart > 70) {
        P.heart = 0;
        propsRef.current.onSpawnHeart(x, mind.py);
      }
    };
    const patEnd = (): number => {
      const P = mind.pat;
      if (!P) return 0;
      mind.pat = null;
      mind.forced = null;
      mind.until = 0;
      if (P.dist > 14) {
        api.express(P.dist > 260 ? 'blushing' : 'smiling', 1800);
        api.glance('viewer', 1800);
        speakKey(P.dist > 260 ? 'patEnd2' : 'patEnd');
      }
      return P.dist;
    };

    let pressed: { region: string; x: number } | null = null;
    const hover = { xs: [] as number[], ts: [] as number[] };

    const onDown = (e: PointerEvent) => {
      const r = hitTest(e.clientX, e.clientY);
      if (!r) return;
      const st = stageRectRef.current;
      pressed = { region: r, x: (e.clientX - st.x) / st.k };
      if (PAT_REGIONS[r]) {
        cv.setPointerCapture(e.pointerId);
        patStart(pressed.x, 'drag');
        cv.style.cursor = 'grabbing';
      }
    };
    const onMove = (e: PointerEvent) => {
      const st = stageRectRef.current;
      const x = (e.clientX - st.x) / st.k;
      if (mind.pat && mind.pat.source === 'drag') {
        patMove(x);
        return;
      }
      const r = hitTest(e.clientX, e.clientY);
      cv.style.cursor = r ? (PAT_REGIONS[r] ? 'grab' : 'pointer') : 'default';
      if (r && PAT_REGIONS[r]) {
        const now = performance.now();
        hover.xs.push(x);
        hover.ts.push(now);
        while (hover.ts.length && now - hover.ts[0] > 1200) {
          hover.ts.shift();
          hover.xs.shift();
        }
        if (mind.pat && mind.pat.source === 'hover') {
          patMove(x);
        } else if (!mind.pat) {
          let rev = 0;
          let dir = 0;
          let lastExt = hover.xs[0];
          let amp = 0;
          for (let i = 1; i < hover.xs.length; i++) {
            const d = Math.sign(hover.xs[i] - hover.xs[i - 1]);
            if (!d) continue;
            if (dir && d !== dir) {
              rev++;
              amp = Math.max(amp, Math.abs(hover.xs[i - 1] - lastExt));
              lastExt = hover.xs[i - 1];
            }
            dir = d;
          }
          if (rev >= 3 && amp >= 5) {
            patStart(x, 'hover');
            hover.xs = [];
            hover.ts = [];
          }
        }
      }
    };
    const onUp = () => {
      if (!pressed) return;
      const p = pressed;
      pressed = null;
      if (mind.pat && mind.pat.source === 'drag') {
        const dist = patEnd();
        if (dist <= 14) react(p.region);
      } else {
        react(p.region);
      }
      cv.style.cursor = 'grab';
    };
    const onCancel = () => {
      pressed = null;
      patEnd();
    };

    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onCancel);

    // GL Shaders
    const VS = `attribute vec2 aPos; uniform vec2 uCanvas; varying vec2 vPos;
      void main(){ vPos = vec2((aPos.x+1.)*.5*uCanvas.x, (1.-aPos.y)*.5*uCanvas.y); gl_Position = vec4(aPos,0.,1.); }`;
    const FS = `precision highp float;
      uniform sampler2D uS, uA, uB; uniform vec2 uSize; uniform float uTop;
      uniform vec2 uPiv, uCS, uHead; uniform float uBreath, uLean, uSwayPh, uSwayAmp, uHairLag, uBook, uBlush;
      varying vec2 vPos;
      float sm(float t){ t = clamp(t,0.,1.); return t*t*(3.-2.*t); }
      void main(){
        vec2 p = vec2(vPos.x, vPos.y - uTop);
        vec3 w = texture2D(uA, clamp(p/uSize, 0., 1.)).rgb;
        float y = p.y;
        float L  = uBreath * 2.3 * (.3 + .7 * sm((524. - y) / (524. - 236.)));
        float bx = uLean * sm((560. - y) / 560.);
        float sw = sin(uSwayPh + y*.0225) * uSwayAmp * sm((y - 216.) / 260.) + uHairLag;
        vec2 d = p - uPiv;
        vec2 dh = vec2((uCS.x-1.)*d.x - uCS.y*d.y, uCS.y*d.x + (uCS.x-1.)*d.y) + uHead;
        vec2 s = p - w.r*dh - vec2(w.g*sw + bx, 0.) + vec2(0., L - w.b*uBook);
        if (s.x < 0. || s.y < 0. || s.x > uSize.x - 1. || s.y > uSize.y - 1.){ gl_FragColor = vec4(0.); return; }
        vec2 uv = (s + .5) / uSize;
        vec4 c = texture2D(uS, uv);
        float bl = texture2D(uB, uv).g * uBlush;
        c.rgb = mix(c.rgb, vec3(.96,.42,.46) * c.a, bl * .5);
        gl_FragColor = c;
      }`;

    const premul = (src: Uint8ClampedArray): Uint8Array => {
      const o = new Uint8Array(src.length);
      for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3];
        o[i] = (src[i] * a) / 255;
        o[i + 1] = (src[i + 1] * a) / 255;
        o[i + 2] = (src[i + 2] * a) / 255;
        o[i + 3] = a;
      }
      return o;
    };

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => rej(new Error(`Failed to load ${src}`));
        img.src = src;
      });

    const getPixels = (img: HTMLImageElement, w: number, h: number) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      return g.getImageData(0, 0, w, h).data;
    };

    const eyeCv = document.createElement('canvas');
    const eyeG = eyeCv.getContext('2d', { willReadFrequently: true })!;

    const px = (x: number, y: number): [number, number, number] => {
      const i = (y * SW + x) * 4;
      return [B8[i], B8[i + 1], B8[i + 2]];
    };
    const isHairish = (x: number, y: number) => {
      const [r, g, b] = px(x, y);
      return r > 115 && r > g * 1.45 && b < g * 1.05;
    };
    const skinAt = (x: number, y: number): number[] | null => {
      const a = px(x, y);
      const b = px(x, y + 1);
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      return m[0] > 150 && m[1] > 110 && m[1] > m[0] * 0.66 ? m : null;
    };

    const buildEyes = () => {
      const pix: [number[], number[]] = [[], []];
      for (let p = 0; p < SW * SH; p++) {
        const e = MB[p * 4];
        if (e > 150) pix[1].push(p);
        else if (e > 50) pix[0].push(p);
      }
      eyes = pix.map((list) => {
        const cols: Record<number, { top: number; bot: number }> = {};
        const rows: Record<number, { l: number; r: number }> = {};
        let x0 = 1e9;
        let x1 = -1;
        let y0 = 1e9;
        let y1 = -1;
        for (const p of list) {
          const x = p % SW;
          const y = (p / SW) | 0;
          const c = cols[x] || (cols[x] = { top: y, bot: y });
          c.top = Math.min(c.top, y);
          c.bot = Math.max(c.bot, y);
          const r = rows[y] || (rows[y] = { l: x, r: x });
          r.l = Math.min(r.l, x);
          r.r = Math.max(r.r, x);
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
        const xs = Object.keys(cols)
          .map(Number)
          .sort((a, b) => a - b);
        const raw = xs.map((x) => skinAt(x, cols[x].bot + 3) || skinAt(x, cols[x].bot + 5));
        for (let i = 0; i < raw.length; i++) {
          if (!raw[i]) {
            let j = 1;
            while (!raw[i - j] && !raw[i + j] && j < raw.length) j++;
            raw[i] = raw[i - j] || raw[i + j] || [230, 180, 165];
          }
        }
        const skin: Record<number, number[]> = {};
        xs.forEach((x, i) => {
          const k = [-3, -2, -1, 0, 1, 2, 3].map((o) => raw[Math.min(raw.length - 1, Math.max(0, i + o))]!);
          skin[x] = [0, 1, 2].map((c) => k.reduce((sum, v) => sum + v[c], 0) / k.length);
        });
        const box: [number, number, number, number] = [x0 - 7, y0 - 12, x1 + 7, y1 + 5];
        const cL = cols[xs[0]];
        const cR = cols[xs[xs.length - 1]];
        const corners: [[number, number], [number, number]] = [
          [xs[0] - 1, (cL.top + cL.bot) / 2 + 1],
          [xs[xs.length - 1] + 1, (cR.top + cR.bot) / 2 + 1],
        ];
        const bw = box[2] - box[0] + 1;
        const bh = box[3] - box[1] + 1;
        const hard = new Float32Array(bw * bh);
        for (let x = box[0]; x <= box[2]; x++) {
          const cx = Math.min(xs[xs.length - 1], Math.max(xs[0], x));
          const c = cols[cx];
          const ext = x < xs[0] ? xs[0] - x : x > xs[xs.length - 1] ? x - xs[xs.length - 1] : 0;
          if (ext > 5) continue;
          for (let y = c.top - 10 + ext; y <= c.bot + 1 - Math.floor(ext / 2); y++) {
            if (y < box[1] || y > box[3]) continue;
            const inEye = !ext && y >= c.top - 1 && y <= c.bot + 1;
            if (!inEye && isHairish(x, y)) continue;
            hard[(y - box[1]) * bw + (x - box[0])] = 1;
          }
        }
        const cover = new Float32Array(bw * bh);
        for (let y = 0; y < bh; y++) {
          for (let x = 0; x < bw; x++) {
            let a = 0;
            let n = 0;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const yy = y + dy;
                const xx = x + dx;
                if (yy < 0 || xx < 0 || yy >= bh || xx >= bw) continue;
                const wt = dx || dy ? 1 : 2;
                a += hard[yy * bw + xx] * wt;
                n += wt;
              }
            }
            cover[y * bw + x] = Math.min(1, hard[y * bw + x] ? 1 : (a / n) * 1.6);
          }
        }
        const skinOf = (x: number) => skin[Math.min(xs[xs.length - 1], Math.max(xs[0], x))];
        return { pix: list, cols, rows, skinOf, xs, corners, cover, bw, bh, cx: (x0 + x1) / 2, h: y1 - y0, box };
      });
    };

    const restore = (b: [number, number, number, number]) => {
      for (let y = b[1]; y <= b[3]; y++) {
        const i = (y * SW + b[0]) * 4;
        const j = (y * SW + b[2] + 1) * 4;
        W8.set(C8.subarray(i, j), i);
      }
    };
    const put = (x: number, y: number, rgb: number[], k: number) => {
      const i = (y * SW + x) * 4;
      W8[i] = rgb[0] * k;
      W8[i + 1] = rgb[1] * k;
      W8[i + 2] = rgb[2] * k;
    };
    const sample = (i: number, sx: number, sy: number) => {
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const a = (y0 * SW + x0) * 4;
      const b = a + 4;
      const c = a + SW * 4;
      const d = c + 4;
      for (let k = 0; k < 3; k++) {
        W8[i + k] = (C8[a + k] * (1 - fx) + C8[b + k] * fx) * (1 - fy) + (C8[c + k] * (1 - fx) + C8[d + k] * fx) * fy;
      }
    };

    const drawLid = (E: EyeData, k: number) => {
      const [bx, by] = E.box;
      const { bw, bh } = E;
      if (eyeCv.width !== bw || eyeCv.height !== bh) {
        eyeCv.width = bw;
        eyeCv.height = bh;
      }
      const img = eyeG.createImageData(bw, bh);
      const d = img.data;
      const [[xL, yL], [xR, yR]] = E.corners;
      const lidAt = (x: number) => {
        const c = E.cols[Math.min(E.xs[E.xs.length - 1], Math.max(E.xs[0], x))];
        const top = c.top - 3;
        const bot = c.bot + 0.5;
        return top + Math.min(1, k) * (bot - top);
      };
      const full = k > 0.82;
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          const i = (y * bw + x) * 4;
          const si = ((by + y) * SW + bx + x) * 4;
          d[i] = W8[si];
          d[i + 1] = W8[si + 1];
          d[i + 2] = W8[si + 2];
          d[i + 3] = 255;
          let a = E.cover[y * bw + x];
          if (!a) continue;
          if (!full) {
            const edge = lidAt(bx + x) - (by + y);
            a *= Math.max(0, Math.min(1, edge + 0.5));
          }
          if (!a) continue;
          const sk = E.skinOf(bx + x);
          const shade = 1 - 0.05 * Math.max(0, 1 - Math.abs(by + y - (yL + yR) / 2) / 4);
          d[i] = d[i] * (1 - a) + sk[0] * shade * a;
          d[i + 1] = d[i + 1] * (1 - a) + sk[1] * shade * a;
          d[i + 2] = d[i + 2] * (1 - a) + sk[2] * shade * a;
        }
      }
      eyeG.putImageData(img, 0, 0);
      eyeG.save();
      eyeG.translate(-bx, -by);
      eyeG.strokeStyle = `rgb(${LASH[0]},${LASH[1]},${LASH[2]})`;
      eyeG.lineCap = 'round';
      eyeG.lineJoin = 'round';
      eyeG.beginPath();
      const mx = (xL + xR) / 2;
      const my = (yL + yR) / 2;
      eyeG.lineWidth = 2.2;
      if (full) {
        eyeG.moveTo(xL, yL);
        eyeG.quadraticCurveTo(mx, my + E.h * 0.55, xR, yR);
      } else {
        for (let x = E.xs[0]; x <= E.xs[E.xs.length - 1]; x++) {
          const y = lidAt(x);
          if (x === E.xs[0]) eyeG.moveTo(x, y);
          else eyeG.lineTo(x, y);
        }
      }
      eyeG.stroke();
      eyeG.restore();
      const out = eyeG.getImageData(0, 0, bw, bh).data;
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          const i = (y * bw + x) * 4;
          const si = ((by + y) * SW + bx + x) * 4;
          W8[si] = out[i];
          W8[si + 1] = out[i + 1];
          W8[si + 2] = out[i + 2];
        }
      }
    };

    const paintEyes = (ex: number, ey: number, close: number) => {
      for (const E of eyes) {
        restore(E.box);
        if (Math.abs(ex) > 0.03 || Math.abs(ey) > 0.03) {
          for (const p of E.pix) {
            const x = p % SW;
            const y = (p / SW) | 0;
            let sx = x - ex;
            let sy = y - ey * 0.55;
            const r = E.rows[Math.round(sy)] || E.rows[y];
            sx = Math.min(r.r, Math.max(r.l, sx));
            const c = E.cols[Math.round(sx)] || E.cols[x];
            sy = Math.min(c.bot, Math.max(c.top, sy));
            sample(p * 4, sx, sy);
          }
        }
        if (close > 0.02) drawLid(E, close);
      }
    };

    const paintMouth = (m: number, o: number) => {
      restore(mouthBox);
      const [mx, my] = MOUTH;
      const D = [96, 40, 38];
      const T2 = [172, 86, 80];
      if (o > 0.5) {
        for (let y = my; y <= my + 5; y++) {
          for (let x = mx - 2; x <= mx + 3; x++) {
            const dx = (x - mx - 0.5) / 2.6;
            const dy = (y - my - 2.5) / 2.8;
            if (dx * dx + dy * dy <= 1) put(x, y, dx * dx + dy * dy < 0.4 && y > my + 2 ? T2 : D, 1);
          }
        }
      } else if (m > 0.3) {
        const w = m > 0.7 ? 4 : 3;
        const h = m > 0.7 ? 3 : 2;
        for (let y = my + 1; y < my + 1 + h; y++) {
          for (let x = mx - w + 1; x <= mx + w; x++) {
            put(x, y, m > 0.7 && y === my + h ? T2 : D, 1);
          }
        }
      }
    };

    const composeFace = () => {
      const mOff = 3 * FBH * FBW * 4;
      for (let y = 0; y < FBH; y++) {
        for (let x = 0; x < FBW; x++) {
          const si = ((FB[1] + y) * SW + FB[0] + x) * 4;
          const ti = (y * FBW + x) * 4;
          const m = EX[mOff + ti] / 255;
          if (m < 0.004) {
            C8[si] = B8[si];
            C8[si + 1] = B8[si + 1];
            C8[si + 2] = B8[si + 2];
            continue;
          }
          let r = 0;
          let g = 0;
          let b = 0;
          let wsum = 0;
          for (let e = 0; e < 3; e++) {
            const w = EW[EXPR[e]] * m;
            if (w < 0.002) continue;
            const oi = e * FBH * FBW * 4 + ti;
            r += EX[oi] * w;
            g += EX[oi + 1] * w;
            b += EX[oi + 2] * w;
            wsum += w;
          }
          C8[si] = B8[si] * (1 - wsum) + r;
          C8[si + 1] = B8[si + 1] * (1 - wsum) + g;
          C8[si + 2] = B8[si + 2] * (1 - wsum) + b;
        }
      }
    };

    const upload = (b: [number, number, number, number]) => {
      if (!gl || !texS) return;
      const w = b[2] - b[0] + 1;
      const h = b[3] - b[1] + 1;
      const out = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) {
        out.set(W8.subarray(((b[1] + y) * SW + b[0]) * 4, ((b[1] + y) * SW + b[2] + 1) * 4), y * w * 4);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texS);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, b[0], b[1], w, h, gl.RGBA, gl.UNSIGNED_BYTE, premul(out));
    };

    const IDLE: Array<[string, number]> = [
      ['viewer', 5],
      ['side', 1.2],
      ['todo', 1],
      ['pomo', 0.8],
      ['cal', 1],
      ['book', 1.3],
      ['dialog', 0.7],
    ];
    const pickIdle = () => {
      let s = Math.random() * IDLE.reduce((a, b) => a + b[1], 0);
      for (const [k, w] of IDLE) {
        s -= w;
        if (s <= 0) return k;
      }
      return 'viewer';
    };

    const decide = (time: number) => {
      if (mind.pat) {
        if (mind.pat.source === 'hover' && time - mind.pat.tLast > 600) patEnd();
        return;
      }
      if (mind.think) return;
      if (mind.forced && time < mind.until) return;
      mind.forced = null;
      if (time - mind.ptT < 1400) {
        const dx = Math.max(-1, Math.min(1, (mind.px - 519) / 260));
        const dy = Math.max(-1, Math.min(1, (mind.py - 135) / 200));
        setLook({ hx: dx * 0.9, hy: dy * 0.6, rot: dx * 0.016, ex: dx * 1.4, ey: dy });
        return;
      }
      if (time > mind.next) {
        const k = pickIdle();
        if (k !== mind.lastLook) maybeBlink(0.45);
        mind.lastLook = k;
        setLook(LOOKS[k]);
        mind.next = time + (k === 'viewer' ? 3500 + Math.random() * 4500 : 1500 + Math.random() * 2500);
      }
    };

    const nodOffset = (time: number) => {
      mind.nods = mind.nods.filter((t0) => time - t0 < 360);
      let y = 0;
      for (const t0 of mind.nods) {
        const u = (time - t0) / 360;
        if (u > 0 && u < 1) y += Math.sin(u * Math.PI) * 3.2;
      }
      return y;
    };

    let lastTime = 0;
    const loop = (time: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(loop);
      if (document.hidden || !gl) return;
      const dt = Math.min(0.08, (time - (lastTime || time)) / 1000);
      lastTime = time;
      const t = time / 1000;

      decide(time);
      S.hair.t = S.hx.x;
      S.blush.t = mind.expr === 'blushing' && time < mind.exprUntil ? 0.55 : 0;
      for (const key of Object.keys(S) as Array<keyof typeof S>) step(S[key], dt);
      mind.swish = Math.max(0, mind.swish - dt * 4.5);

      if (mind.blinkT < 0 && time > mind.blinkAt) mind.blinkT = 0;
      let close = 0;
      if (mind.blinkT >= 0) {
        mind.blinkT += dt * 1000;
        const u = mind.blinkT;
        close = u < 65 ? u / 65 : u < 115 ? 1 : u < 215 ? 1 - (u - 115) / 100 : 0;
        if (u >= 215) {
          mind.blinkT = -1;
          mind.blinkAt = time + (Math.random() < 0.14 ? 120 : 2200 + Math.random() * 3800);
        }
      }

      const activeExpr = time < mind.exprUntil ? mind.expr : null;
      let sumW = 0;
      for (const e of EXPR) {
        const target = e === activeExpr ? 1 : 0;
        EW[e] += (target - EW[e]) * Math.min(1, dt * 10);
        if (EW[e] < 0.004) EW[e] = 0;
        sumW += EW[e];
      }
      const neutral = Math.max(0, 1 - sumW);
      const mouth = time < mind.talkUntil ? 0.5 + 0.5 * Math.sin(t * 21) * Math.sin(t * 9.3 + 1.2) : 0;

      composeFace();
      restore(FB);
      if (neutral > 0.85) paintEyes(S.ex.x * R * neutral, S.ey.x * R * neutral, mind.think ? Math.max(close, 0.22) : close);
      paintMouth(mouth, time < mind.oUntil ? 1 : 0);
      upload(FB);

      const breath = (1 - Math.cos((t * 2 * Math.PI) / 4.4)) / 2;
      const lean = Math.sin((t * 2 * Math.PI) / 11.5) * 0.55 + Math.sin((t * 2 * Math.PI) / 7.3) * 0.2 + S.lean.x;
      const th = S.rot.x + Math.sin(t * 0.63) * 0.004;

      gl.uniform1f(U.uBreath, breath);
      gl.uniform1f(U.uLean, lean * R);
      gl.uniform2f(U.uCS, Math.cos(th), Math.sin(th));
      gl.uniform2f(U.uHead, (S.hx.x + Math.sin(t * 0.9) * 0.15) * R, (S.hy.x + nodOffset(time) - breath * 0.15) * R);
      gl.uniform1f(U.uSwayPh, (t * 2 * Math.PI) / 3.6);
      gl.uniform1f(U.uSwayAmp, (0.9 + mind.swish) * R);
      gl.uniform1f(U.uHairLag, ((S.hair.x - S.hx.x) * 1.3 + mind.swish * mind.swishDir * Math.sin(t * 7.5) * 0.35) * R);
      gl.uniform1f(U.uBook, S.book.x * R);
      gl.uniform1f(U.uBlush, Math.max(0, S.blush.x));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    void Promise.all([
      loadImg('/assets/scenes/claude-sprite.webp'),
      loadImg('/assets/scenes/claude-mapA.png'),
      loadImg('/assets/scenes/claude-mapB.png'),
      loadImg('/assets/scenes/claude-expr.png'),
    ]).then(([si, ai, bi, xi]) => {
      if (disposed) return;
      B8 = getPixels(si, SW, SH);
      W8 = new Uint8ClampedArray(B8);
      C8 = new Uint8ClampedArray(B8);
      MB = getPixels(bi, SW, SH);
      EX = getPixels(xi, xi.width, xi.height);
      const MA = getPixels(ai, SW, SH);

      gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
      if (!gl) {
        cv.getContext('2d')?.drawImage(si, 0, CTOP);
        ready = true;
        return;
      }

      const compile = (type: number, src: string) => {
        const s = gl!.createShader(type)!;
        gl!.shaderSource(s, src);
        gl!.compileShader(s);
        return s;
      };
      const prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      ['uS', 'uA', 'uB', 'uSize', 'uTop', 'uCanvas', 'uPiv', 'uCS', 'uHead', 'uBreath', 'uLean', 'uSwayPh', 'uSwayAmp', 'uHairLag', 'uBook', 'uBlush'].forEach(
        (n) => {
          U[n] = gl!.getUniformLocation(prog, n);
        },
      );

      const makeTex = (unit: number, bytes: Uint8Array) => {
        const t = gl!.createTexture()!;
        gl!.activeTexture(gl!.TEXTURE0 + unit);
        gl!.bindTexture(gl!.TEXTURE_2D, t);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, SW, SH, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, bytes);
        return t;
      };

      texS = makeTex(0, premul(B8));
      makeTex(1, new Uint8Array(MA.buffer));
      makeTex(2, new Uint8Array(MB.buffer));
      gl.uniform1i(U.uS, 0);
      gl.uniform1i(U.uA, 1);
      gl.uniform1i(U.uB, 2);
      gl.uniform2f(U.uSize, SW, SH);
      gl.uniform1f(U.uTop, CTOP);
      gl.uniform2f(U.uCanvas, CW, CH);
      gl.uniform2f(U.uPiv, PIV[0], PIV[1]);
      gl.viewport(0, 0, CW, CH);

      buildEyes();
      ready = true;
      mind.blinkAt = performance.now() + 1400;
      raf = requestAnimationFrame(loop);
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cv.removeEventListener('pointerdown', onDown);
      cv.removeEventListener('pointermove', onMove);
      cv.removeEventListener('pointerup', onUp);
      cv.removeEventListener('pointercancel', onCancel);
    };
  }, [stageRectRef]);

  return (
    <canvas
      ref={cvRef}
      width={747}
      height={582}
      className="absolute pointer-events-auto"
      style={{
        left: 330,
        top: 40,
        width: 373.5,
        height: 291,
        clipPath: 'polygon(0 0, 373.5px 0, 373.5px 224px, 167px 224px, 167px 291px, 44px 291px, 44px 249px, 0 249px)',
      }}
    />
  );
});
