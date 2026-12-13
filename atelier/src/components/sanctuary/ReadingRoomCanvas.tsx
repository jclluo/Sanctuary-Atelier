import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/types';

interface Props {
  lang: Lang;
  timeText: string;
  phaseText: string;
  onReturnDesk: () => void;
}

const LIB_LINES = {
  en: [
    "Shh… I'm at the good part.",
    'Just one more chapter…',
    "Mm? I'm reading — but I'm listening.",
    'This one has dragons in it.',
  ],
  zh: ['嘘……正读到精彩的地方。', '再读一章就好……', '嗯？我在看书，不过在听你说。', '这本书里有龙哦。'],
};

export function ReadingRoomCanvas({ lang, timeText, phaseText, onReturnDesk }: Props) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);
  const stRef = useRef({ blinkAt: 0, blinkT: -1, turnAt: 0, turnT: -1, blush: 0, blushT: 0, nodT: -1 });
  const [sayText, setSayText] = useState<string | null>(null);
  const sayTimerRef = useRef<number>(0);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    let disposed = false;
    let raf = 0;

    const W = 2048;
    const H = 1144;
    const EYE = [1345, 393, 77, 50];
    const PIV = [1417.7, 521.4];

    const VS = `attribute vec2 aPos; varying vec2 vPos;
      void main(){ vPos = vec2((aPos.x+1.)*.5*${W}., (1.-aPos.y)*.5*${H}.); gl_Position = vec4(aPos,0.,1.); }`;
    const FS = `precision highp float;
      uniform sampler2D uBg, uA, uB, uEye; uniform float uT, uBreath, uTurn, uBlink, uBlush;
      uniform vec2 uHead; uniform vec2 uCS;
      varying vec2 vPos;
      const vec2 SZ = vec2(${W}., ${H}.);
      const vec4 EYE = vec4(${EYE.join('.,')}.);
      const vec2 PIV = vec2(${PIV.join(',')});
      void main(){
        vec2 p = vPos, uv = p / SZ;
        vec3 a = texture2D(uA, uv).rgb;
        vec3 b = texture2D(uB, uv).rgb;
        vec2 s = p;
        vec2 d = p - PIV;
        vec2 dh = vec2((uCS.x-1.)*d.x - uCS.y*d.y, uCS.y*d.x + (uCS.x-1.)*d.y) + uHead;
        s -= a.r * dh;
        s.y += a.b * uBreath * 2.2;
        s.x -= a.g * (sin(uT*1.6 + p.y*.011) * 2.2 + sin(uT*.7) * 1.2);
        float flut = sin(uT*2.3 + p.x*.03) * 1.4 + sin(uT*3.7) * .8;
        s.y += b.r * (flut + uTurn * 26.);
        s.x += b.r * uTurn * 9.;
        s.x -= b.g * (sin(uT*1.25) * 4. + sin(uT*2.9 + 1.) * 1.3);
        float fx = sin(uT*11. + p.y*.08) * 1.6 + sin(uT*17.3) * .9;
        s.x -= b.b * fx; s.y += b.b * (sin(uT*9.) * 1.2);
        vec4 c = texture2D(uBg, s / SZ);
        vec2 e = (s - EYE.xy) / EYE.zw;
        if (uBlink > .01 && e.x >= 0. && e.y >= 0. && e.x <= 1. && e.y <= 1.){
          vec3 ec = texture2D(uEye, vec2(e.x, e.y * .5)).rgb;
          float ea = texture2D(uEye, vec2(e.x, .5 + e.y * .5)).r;
          c.rgb = mix(c.rgb, ec, ea * uBlink);
        }
        vec2 q = (s - vec2(1378., 450.)) / vec2(31., 10.);
        c.rgb = mix(c.rgb, vec3(.95,.45,.45), uBlush * .35 * max(0., 1. - dot(q,q)) * a.r);
        float fl = .85 + .15 * sin(uT*13.) * sin(uT*7.1 + 2.);
        c.rgb *= 1. + b.b * (fl - .85) * 1.6;
        gl_FragColor = vec4(c.rgb, 1.);
      }`;

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => rej(new Error(src));
        img.src = src;
      });

    void Promise.all([
      loadImg('/assets/scenes/reading-bg.webp'),
      loadImg('/assets/scenes/reading-mapA.webp'),
      loadImg('/assets/scenes/reading-mapB.webp'),
      loadImg('/assets/scenes/reading-eye.png'),
    ]).then(([bg, a, b, e]) => {
      if (disposed) return;
      const gl = cv.getContext('webgl', { alpha: false, antialias: false });
      if (!gl) {
        cv.getContext('2d')?.drawImage(bg, 0, 0);
        return;
      }
      const compile = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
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

      const U: Record<string, WebGLUniformLocation | null> = {};
      ['uBg', 'uA', 'uB', 'uEye', 'uT', 'uBreath', 'uTurn', 'uBlink', 'uBlush', 'uHead', 'uCS'].forEach(
        (n) => {
          U[n] = gl.getUniformLocation(prog, n);
        },
      );

      [bg, a, b, e].forEach((img, idx) => {
        const tx = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0 + idx);
        gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      });
      gl.uniform1i(U.uBg, 0);
      gl.uniform1i(U.uA, 1);
      gl.uniform1i(U.uB, 2);
      gl.uniform1i(U.uEye, 3);
      gl.viewport(0, 0, W, H);

      const ease = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let last = 0;
      const now0 = performance.now();
      stRef.current.blinkAt = now0 + 1200;
      stRef.current.turnAt = now0 + 3500;

      const frame = (time: number) => {
        if (disposed) return;
        if (!reduced || document.hidden) raf = requestAnimationFrame(frame);
        if (document.hidden) return;
        const st = stRef.current;
        const dt = Math.min(0.1, (time - (last || time)) / 1000);
        last = time;
        if (reduced) time = 0;
        const t = time / 1000;

        if (st.blinkT < 0 && time > st.blinkAt) st.blinkT = 0;
        let blink = 0;
        if (st.blinkT >= 0) {
          st.blinkT += dt * 1000;
          const u = st.blinkT;
          blink = u < 80 ? u / 80 : u < 150 ? 1 : u < 290 ? 1 - (u - 150) / 140 : 0;
          if (u >= 290) {
            st.blinkT = -1;
            st.blinkAt = time + (Math.random() < 0.12 ? 140 : 2600 + Math.random() * 4200);
          }
        }
        if (st.turnT < 0 && time > st.turnAt) st.turnT = 0;
        let turn = 0;
        if (st.turnT >= 0) {
          st.turnT += dt * 1000;
          const u = st.turnT / 1700;
          turn = u < 0.45 ? ease(u / 0.45) : 1 - ease((u - 0.45) / 0.55);
          if (u >= 1) {
            st.turnT = -1;
            st.turnAt = time + 9000 + Math.random() * 9000;
          }
        }
        const line = (t % 3.4) / 3.4;
        const scan = line < 0.85 ? line / 0.85 : 1 - (line - 0.85) / 0.15;
        let nod = 0;
        if (st.nodT >= 0) {
          st.nodT += dt;
          nod = Math.sin(Math.min(1, st.nodT / 0.5) * Math.PI) * 3.5;
          if (st.nodT > 0.5) st.nodT = -1;
        }
        const hx = (scan - 0.5) * 2.2;
        const hy = turn * -3 + nod + Math.sin(t * 0.5) * 0.6;
        const th = (scan - 0.5) * 0.008 - turn * 0.012 + Math.sin(t * 0.37) * 0.004;
        st.blush += ((time < st.blushT ? 1 : 0) - st.blush) * Math.min(1, dt * 5);

        gl.uniform1f(U.uT, t);
        gl.uniform1f(U.uBreath, (1 - Math.cos((t * 2 * Math.PI) / 4.6)) / 2);
        gl.uniform1f(U.uTurn, turn);
        gl.uniform1f(U.uBlink, blink);
        gl.uniform1f(U.uBlush, st.blush);
        gl.uniform2f(U.uHead, hx, hy);
        gl.uniform2f(U.uCS, Math.cos(th), Math.sin(th));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      raf = requestAnimationFrame(frame);
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  // Dust motes
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = dustRef.current;
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!g) return;
    let raf = 0;
    const P = Array.from({ length: 42 }, () => ({
      x: 380 + Math.random() * 320,
      y: Math.random() * 400,
      v: 0.03 + Math.random() * 0.09,
      p: Math.random() * 6.28,
      a: 0.25 + Math.random() * 0.5,
    }));
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      g.clearRect(0, 0, 1024, 572);
      for (const d of P) {
        d.y += d.v * 0.6;
        d.x += Math.sin(t / 2100 + d.p) * 0.12 - 0.02;
        if (d.y > 420) {
          d.y = 40;
          d.x = 380 + Math.random() * 320;
        }
        g.fillStyle = `rgba(255,232,180,${(d.a * (0.55 + 0.45 * Math.sin(t / 700 + d.p * 3))).toFixed(3)})`;
        g.fillRect(Math.round(d.x), Math.round(d.y), 1.5, 1.5);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pokeClaude = () => {
    stRef.current.blushT = performance.now() + 2200;
    stRef.current.nodT = 0;
    stRef.current.blinkT = 0;
    if (Math.random() < 0.45 && stRef.current.turnT < 0) {
      window.setTimeout(() => {
        stRef.current.turnT = 0;
      }, 650);
    }
    const pool = LIB_LINES[lang];
    setSayText(pool[Math.floor(Math.random() * pool.length)]);
    window.clearTimeout(sayTimerRef.current);
    sayTimerRef.current = window.setTimeout(() => setSayText(null), 3200);
  };

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#140c07]">
      <canvas ref={cvRef} width={2048} height={1144} className="absolute left-0 top-0 h-[572px] w-[1024px]" />

      {/* Warm candlelight glows */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div
          className="absolute rounded-full"
          style={{
            left: 238,
            top: 268,
            width: 110,
            height: 110,
            mixBlendMode: 'screen',
            background: 'radial-gradient(closest-side, rgba(255,190,100,0.34), rgba(255,160,60,0))',
            animation: 'pulseSoft 3.1s ease-in-out infinite',
          }}
        />
        <div
          className="absolute rounded-full"
          style={{
            left: 345,
            top: 185,
            width: 72,
            height: 72,
            mixBlendMode: 'screen',
            background: 'radial-gradient(closest-side, rgba(255,190,100,0.28), rgba(255,160,60,0))',
            animation: 'pulseSoft 2.7s ease-in-out infinite',
          }}
        />
      </div>

      <canvas
        ref={dustRef}
        width={1024}
        height={572}
        className="pointer-events-none absolute left-0 top-0 h-[572px] w-[1024px]"
      />

      {/* Live Desk Pomodoro LCD */}
      <div
        className="pointer-events-none absolute flex items-center justify-center font-mono-num text-[8px] font-bold tracking-tight text-[#f3e2b8]"
        style={{ left: 193, top: 376, width: 34, height: 14 }}
      >
        {timeText}
      </div>
      <div
        className="pointer-events-none absolute flex items-center justify-center text-[6px] font-bold uppercase tracking-wider text-[#2a1608]"
        style={{ left: 195, top: 413, width: 32, height: 11 }}
      >
        {phaseText}
      </div>

      {/* Desk clock return hotspot */}
      <button
        onClick={onReturnDesk}
        title={lang === 'zh' ? '点击桌上的时钟回到书桌' : 'Click the desk clock to return'}
        className="absolute cursor-pointer rounded-t-[30px] rounded-b-[4px] transition-shadow hover:shadow-[0_0_0_1.5px_rgba(255,214,150,0.8),0_0_12px_rgba(255,190,110,0.6)]"
        style={{ left: 171, top: 335, width: 71, height: 97 }}
      />

      {/* Claude reading poke area */}
      <button
        onClick={pokeClaude}
        className="absolute cursor-pointer rounded-[40%]"
        style={{ left: 505, top: 138, width: 290, height: 300 }}
        aria-label="Interact with Claude reading"
      />

      {/* Speech line */}
      {sayText && (
        <div
          className="pointer-events-none absolute max-w-[220px] rounded-md border px-2.5 py-1.5 text-[11px] italic animate-fade-up"
          style={{
            left: 495,
            top: 84,
            background: 'rgba(34,20,12,0.92)',
            borderColor: '#c8944c',
            color: '#f6e3be',
            fontFamily: 'var(--font-display)',
          }}
        >
          {sayText}
        </div>
      )}
    </div>
  );
}
