import { useEffect, useRef } from "react";
import { usePerformanceMode } from "../../hooks/usePerformanceMode";

interface AuroraBlob {
  readonly x: number;
  readonly y: number;
  readonly rgb: string;
  readonly stops: readonly [number, number, number, number, number];
  readonly p: number;
  readonly p2: number;
}

const SEED = 184;
const SPEED = 0.20;
const MOTION_AMOUNT = 0.25;
const MOTION_DIR = 1;

const GRAIN_LAYER =
  `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.030'/></svg>")`;

/**
 * Fase estática determinística por blob derivada apenas de `SEED` + índice.
 * Nunca animada quadro a quadro — garante trajetória senoidal contínua sem flicker.
 */
function staticPhase(seed: number, salt: number): number {
  const raw = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  const frac = raw - Math.floor(raw);
  return frac * Math.PI * 2;
}

const BLOBS: readonly AuroraBlob[] = [
  {
    x: 56.18,
    y: 53.14,
    rgb: "20, 11, 46",
    stops: [0, 19.02, 38.05, 57.07, 76.1],
    p: staticPhase(SEED, 1.1),
    p2: staticPhase(SEED, 11.3),
  },
  {
    x: 40.93,
    y: 70.24,
    rgb: "20, 11, 46",
    stops: [0, 17.71, 35.42, 53.14, 70.85],
    p: staticPhase(SEED, 2.7),
    p2: staticPhase(SEED, 22.9),
  },
  {
    x: 58,
    y: 14.42,
    rgb: "109, 74, 255",
    stops: [0, 12.9, 25.8, 38.7, 51.6],
    p: staticPhase(SEED, 3.9),
    p2: staticPhase(SEED, 33.7),
  },
  {
    x: 65,
    y: 81.01,
    rgb: "60, 2, 164",
    stops: [0, 13.34, 26.68, 40.01, 53.35],
    p: staticPhase(SEED, 4.3),
    p2: staticPhase(SEED, 44.1),
  },
  {
    x: 16.23,
    y: 47.68,
    rgb: "109, 74, 255",
    stops: [0, 12.46, 24.93, 37.39, 49.85],
    p: staticPhase(SEED, 5.5),
    p2: staticPhase(SEED, 55.8),
  },
  {
    x: 94,
    y: 31.96,
    rgb: "196, 160, 255",
    stops: [0, 11.59, 23.18, 34.76, 46.35],
    p: staticPhase(SEED, 6.8),
    p2: staticPhase(SEED, 66.4),
  },
];

function buildBackgroundImage(ph: number): string {
  const spin = ph * MOTION_DIR;
  const layers = BLOBS.map((blob) => {
    const dx = (Math.sin(spin * 0.55 + blob.p) - Math.sin(blob.p)) * 14 * MOTION_AMOUNT;
    const dy = (Math.sin(spin * 0.43 + blob.p2) - Math.sin(blob.p2)) * 14 * MOTION_AMOUNT;
    const x = blob.x + dx;
    const y = blob.y + dy;
    const [s0, s1, s2, s3, s4] = blob.stops;

    return `radial-gradient(circle at ${x}% ${y}%, rgba(${blob.rgb}, 1) ${s0}%, rgba(${blob.rgb}, 0.844) ${s1}%, rgba(${blob.rgb}, 0.5) ${s2}%, rgba(${blob.rgb}, 0.156) ${s3}%, rgba(${blob.rgb}, 0) ${s4}%)`;
  });

  return `${GRAIN_LAYER}, ${layers.join(", ")}`;
}

const STATIC_BG_IMAGE = buildBackgroundImage(0);

/**
 * Fundo "Violet Aurora Gradient" (Bloom Field mesh gradient — 21st.dev).
 * Animado via requestAnimationFrame com relógio contínuo em segundos,
 * zero quantização, modulação exatamente 0 em ph = 0 e pausa automática
 * em `prefers-reduced-motion` ou aba inativa.
 */
export function VioletAuroraBackground() {
  const layerRef = useRef<HTMLDivElement>(null);
  const perfMode = usePerformanceMode();
  const isLite = perfMode !== "full";

  useEffect(() => {
    const el = layerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || isLite) {
      el.style.backgroundImage = STATIC_BG_IMAGE;
      return;
    }

    let rafId = 0;
    let elapsedSec = 0;
    let lastNow = performance.now();

    const frame = (now: number) => {
      if (!document.hidden) {
        const dt = Math.min((now - lastNow) / 1000, 0.1);
        elapsedSec += dt;
        const ph = elapsedSec * SPEED;
        el.style.backgroundImage = buildBackgroundImage(ph);
      }
      lastNow = now;
      rafId = window.requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      if (!document.hidden) {
        lastNow = performance.now();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    rafId = window.requestAnimationFrame(frame);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isLite]);

  return (
    <div
      ref={layerRef}
      className="ct-aurora-bg"
      aria-hidden="true"
      style={{ backgroundImage: STATIC_BG_IMAGE }}
    />
  );
}
