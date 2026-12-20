import { useEffect, useRef } from "react";

/* Ribbon Field ("gg" 21st.dev) — transposto para a paleta roxa oficial do EducaCube.
   WebGL fragment shader GPU-only (0% CPU, nítido em Retina/4K) com fallback Canvas 2D em 24fps.
   Parâmetros preservados: angle 38, scale 68, softness 24, wave 14, grain 42, clock = 20.75 + ph * 1.2. */

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec2 v_uv;
uniform float u_time;
uniform float u_angle;
uniform vec3 u_c0;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 p = vec2(v_uv.x - 0.5, (1.0 - v_uv.y) - 0.5);
  float rad = radians(u_angle);
  float c = cos(rad);
  float s = sin(rad);

  float along = (p.x * c + p.y * s) * (100.0 / 68.0) + 0.5;
  float crossAxis = -p.x * s + p.y * c;
  float waveClock = 20.75 + u_time * 1.2;
  float u = clamp(along + (14.0 / 100.0) * 0.35 * sin(crossAxis * 2.4 * 6.2831853 + waveClock), 0.0, 1.0);

  float feather = (24.0 / 100.0) * 0.22;

  vec3 col = mix(u_c0, u_c1, smoothstep(0.33 - feather, 0.33 + feather, u));
  col = mix(col, u_c2, smoothstep(0.585 - feather * 0.28, 0.585 + feather * 0.28, u));
  col = mix(col, u_c3, smoothstep(0.798 - feather * 0.35, 0.798 + feather * 0.35, u));

  // Grão sutil estático (grain = 42)
  float g = (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.055;
  gl_FragColor = vec4(clamp(col + g, 0.0, 1.0), 1.0);
}
`;

type Variante = "aluno" | "professor";

const TEMAS: Record<Variante, { angle: number; stops: [number, number, number][] }> = {
  aluno: {
    angle: 38,
    stops: [
      [244, 238, 255], // #F4EEFF
      [158, 107, 255], // #9E6BFF
      [91, 31, 214],   // #5B1FD6
      [22, 6, 48],     // #160630
    ],
  },
  professor: {
    angle: -32,
    stops: [
      [237, 232, 255], // #EDE8FF (gelo lavanda)
      [123, 97, 255],  // #7B61FF (índigo elétrico)
      [61, 26, 158],   // #3D1A9E (índigo real profundo)
      [14, 7, 36],     // #0E0724 (obsidiana índigo)
    ],
  },
};

function initWebGL(canvas: HTMLCanvasElement, reducedMotion: boolean, variante: Variante): (() => void) | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(prog, "a_pos");
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uAngle = gl.getUniformLocation(prog, "u_angle");
  const uC0 = gl.getUniformLocation(prog, "u_c0");
  const uC1 = gl.getUniformLocation(prog, "u_c1");
  const uC2 = gl.getUniformLocation(prog, "u_c2");
  const uC3 = gl.getUniformLocation(prog, "u_c3");
  const tema = TEMAS[variante];

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  };

  const draw = (sec: number) => {
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(uTime, sec);
    gl.uniform1f(uAngle, tema.angle);
    gl.uniform3f(uC0, tema.stops[0][0] / 255, tema.stops[0][1] / 255, tema.stops[0][2] / 255);
    gl.uniform3f(uC1, tema.stops[1][0] / 255, tema.stops[1][1] / 255, tema.stops[1][2] / 255);
    gl.uniform3f(uC2, tema.stops[2][0] / 255, tema.stops[2][1] / 255, tema.stops[2][2] / 255);
    gl.uniform3f(uC3, tema.stops[3][0] / 255, tema.stops[3][1] / 255, tema.stops[3][2] / 255);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  resize();
  draw(0);

  let rafId = 0;
  let start: number | null = null;
  let paused = false;

  const onResize = () => {
    resize();
    if (reducedMotion || paused) draw(0);
  };
  window.addEventListener("resize", onResize, { passive: true });

  if (reducedMotion) {
    return () => window.removeEventListener("resize", onResize);
  }

  const tick = (now: number) => {
    if (paused) return;
    if (start === null) start = now;
    draw((now - start) / 1000);
    rafId = requestAnimationFrame(tick);
  };

  const onVisibility = () => {
    if (document.hidden) {
      paused = true;
      cancelAnimationFrame(rafId);
    } else {
      paused = false;
      rafId = requestAnimationFrame(tick);
    }
  };

  document.addEventListener("visibilitychange", onVisibility);
  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

function initCanvas2D(canvas: HTMLCanvasElement, reducedMotion: boolean, variante: Variante): () => void {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return () => {};

  const tema = TEMAS[variante];
  const STOPS = tema.stops.map(([r, g, b]) => ({ r, g, b }));
  const W = 160;
  const H = 100;
  canvas.width = W;
  canvas.height = H;
  const imageData = ctx.createImageData(W, H);
  const data = imageData.data;

  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1e-6)));
    return t * t * (3 - 2 * t);
  };

  const renderFrame = (elapsedSec: number) => {
    const rad = (tema.angle * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const waveClock = 20.75 + elapsedSec * 1.2;
    const feather = (24 / 100) * 0.22;
    let p = 0;
    for (let y = 0; y < H; y++) {
      const ny = y / H - 0.5;
      for (let x = 0; x < W; x++) {
        const nx = x / W - 0.5;
        const along = (nx * cosA + ny * sinA) * (100 / 68) + 0.5;
        const cross = -nx * sinA + ny * cosA;
        const u = Math.max(0, Math.min(1, along + (14 / 100) * 0.35 * Math.sin(cross * 2.4 * Math.PI * 2 + waveClock)));

        const b01 = smoothstep(0.33 - feather, 0.33 + feather, u);
        let r = STOPS[0].r + (STOPS[1].r - STOPS[0].r) * b01;
        let g = STOPS[0].g + (STOPS[1].g - STOPS[0].g) * b01;
        let b = STOPS[0].b + (STOPS[1].b - STOPS[0].b) * b01;
        const b12 = smoothstep(0.585 - feather * 0.28, 0.585 + feather * 0.28, u);
        r += (STOPS[2].r - r) * b12;
        g += (STOPS[2].g - g) * b12;
        b += (STOPS[2].b - b) * b12;
        const b23 = smoothstep(0.798 - feather * 0.35, 0.798 + feather * 0.35, u);
        r += (STOPS[3].r - r) * b23;
        g += (STOPS[3].g - g) * b23;
        b += (STOPS[3].b - b) * b23;

        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = b;
        data[p + 3] = 255;
        p += 4;
      }
    }
    ctx.putImageData(imageData, 0, 0);
  };

  renderFrame(0);
  if (reducedMotion) return () => {};

  let rafId = 0;
  let start: number | null = null;
  let lastDraw = 0;
  const tick = (now: number) => {
    if (start === null) start = now;
    if (now - lastDraw >= 42) {
      // Cap ~24fps no fallback 2D para economizar bateria
      lastDraw = now;
      renderFrame((now - start) / 1000);
    }
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(rafId);
}

export default function RibbonFieldCanvas({ variante = "aluno" }: { variante?: Variante }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cleanup = initWebGL(canvas, reducedMotion, variante) ?? initCanvas2D(canvas, reducedMotion, variante);
    return cleanup;
  }, [variante]);

  return (
    <div className="edc-ribbon-bg" aria-hidden="true">
      <canvas ref={canvasRef} className="edc-ribbon-canvas" />
      <div className="edc-ribbon-scrim" />
    </div>
  );
}
