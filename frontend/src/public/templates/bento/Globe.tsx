/**
 * A globe of dots that turns slowly, with a pin for the person. When their local
 * time is known, the side of the globe away from the sun is in shadow, so the
 * pin sits in daylight at noon and in the dark at midnight. No map data: it
 * works for any city.
 */
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import type { Mode } from "../../types";

const DOTS = 2400;
const TILT = 0.42;
const SPEED = 0.05;

/** Points spread evenly over a sphere (a Fibonacci lattice). */
const SPHERE = Array.from({ length: DOTS }, (_, index) => {
  const y = 1 - (2 * (index + 0.5)) / DOTS;
  const ring = Math.sqrt(1 - y * y);
  const angle = index * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(angle) * ring, y, Math.sin(angle) * ring] as const;
});

function colours(canvas: HTMLCanvasElement) {
  const style = getComputedStyle(canvas);
  return {
    dot: style.getPropertyValue("--bn-dot").trim() || "120 118 110",
    lit: style.getPropertyValue("--bn-accent-rgb").trim() || "28 154 94",
  };
}

function draw(
  canvas: HTMLCanvasElement,
  turn: number,
  hour: number | null,
  palette: { dot: string; lit: string },
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ratio = window.devicePixelRatio || 1;
  const size = canvas.clientWidth;
  if (canvas.width !== Math.round(size * ratio)) {
    canvas.width = Math.round(size * ratio);
    canvas.height = Math.round(size * ratio);
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, size, size);
  const radius = size / 2 - 2;
  context.beginPath();
  context.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
  context.fillStyle = `rgb(${palette.dot} / 0.035)`;
  context.fill();
  context.strokeStyle = `rgb(${palette.dot} / 0.1)`;
  context.lineWidth = 1;
  context.stroke();
  // The sun moves west across the sky: at 6 pm it is 90 degrees to the pin's left.
  const sun = hour === null ? null : ((hour - 12) / 24) * Math.PI * 2;
  const sunX = sun === null ? 0 : -Math.sin(sun);
  const sunZ = sun === null ? 1 : Math.cos(sun);
  const [cosT, sinT, cosA, sinA] = [
    Math.cos(turn),
    Math.sin(turn),
    Math.cos(TILT),
    Math.sin(TILT),
  ];
  for (const [x, y, z] of SPHERE) {
    const x1 = x * cosT + z * sinT;
    const z1 = -x * sinT + z * cosT;
    const y2 = y * cosA - z1 * sinA;
    const z2 = y * sinA + z1 * cosA;
    if (z2 < -0.05) continue;
    const depth = Math.max(0, z2);
    const light =
      sun === null
        ? 1
        : Math.min(1, Math.max(0, (x1 * sunX + z2 * sunZ + 0.18) / 0.36));
    const near = 1 - Math.hypot(x1, y2 - 0.32);
    const glow = sun === null ? 0 : Math.max(0, near - 0.72) * 3 * light;
    context.beginPath();
    context.arc(
      size / 2 + x1 * radius,
      size / 2 - y2 * radius,
      0.6 + depth * 0.8,
      0,
      Math.PI * 2,
    );
    context.fillStyle =
      glow > 0.05
        ? `rgb(${palette.lit} / ${Math.min(0.95, 0.35 + glow)})`
        : `rgb(${palette.dot} / ${(0.16 + depth * 0.5) * (0.3 + light * 0.7)})`;
    context.fill();
  }
}

export function Globe({ hour, mode }: { hour: number | null; mode: Mode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const inView = useInView(canvas, { amount: 0.1 });
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = canvas.current;
    if (!node || !inView) return;
    const palette = colours(node);
    if (reduce) {
      draw(node, 0.6, hour, palette);
      return;
    }
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      draw(node, 0.6 + ((now - started) / 1000) * SPEED, hour, palette);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduce, hour, mode]);

  return (
    <div className="bn-globe" aria-hidden>
      <canvas ref={canvas} />
      <span className="bn-pin" />
    </div>
  );
}
