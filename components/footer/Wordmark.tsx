"use client";

import { useEffect, useRef } from "react";
import styles from "./Footer.module.css";

const text = "fintech.jobs";
const font = '485 200px "Instrument Sans Variable"';

// Sample the locally loaded typeface once per grid density, independent of device DPI.
function sampleLetters(columns: number) {
  const mask = document.createElement("canvas");
  const ink = mask.getContext("2d", { willReadFrequently: true })!;
  function setType() {
    ink.font = font;
    ink.letterSpacing = "-8px";
    ink.textBaseline = "alphabetic";
  }
  setType();
  const box = ink.measureText(text);
  const left = ink.measureText("fintech").width;
  const right = ink.measureText("fintech.").width;
  const top = box.actualBoundingBoxAscent;
  const step = box.width / columns;
  const rows = Math.ceil((top + box.actualBoundingBoxDescent) / step);
  mask.width = Math.ceil(box.width);
  mask.height = Math.ceil(rows * step);
  setType();
  ink.fillText(text, 0, top);
  const pixels = ink.getImageData(0, 0, mask.width, mask.height).data;
  const dots = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const u = (x + 0.5) * step;
      const v = (y + 0.5) * step;
      if (pixels[(Math.floor(v) * mask.width + Math.floor(u)) * 4 + 3] < 90) continue;
      const seed = Math.sin(x * 19.37 + y * 35.68) * 41753;
      const intensity = seed - Math.floor(seed);
      const blue = u > left && u < right && v > top - 30 && v <= top;
      dots.push({ x: x + 0.5, y: y + 0.5, intensity, blue });
    }
  }
  return { dots, rows, columns };
}

export function Wordmark() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const surface = canvas.current!;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    const css = getComputedStyle(surface);
    const white = css.getPropertyValue("--ink");
    const blue = css.getPropertyValue("--blue");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let grid: ReturnType<typeof sampleLetters>;
    let frame = 0;
    let focus: { x: number; y: number } | undefined;

    function paint() {
      if (!ctx || !grid) return;
      const { columns, rows, dots } = grid;
      ctx.setTransform(surface.width / columns, 0, 0, surface.height / rows, 0, 0);
      ctx.clearRect(0, 0, columns, rows);
      ctx.lineWidth = 0.145;

      for (const { x, y, intensity, blue: accent } of dots) {
        const distance = focus ? Math.hypot(x - focus.x, y - focus.y) / columns : 1;
        const light = Math.max(0, 1 - distance * 8);
        const lit =
          accent || light > 0.15 || intensity < 0.12 + 0.88 * Math.min(1, (x / columns) ** 3 * 1.85);
        const color = accent || light > 0.52 ? blue : white;
        ctx.globalAlpha = lit ? 0.93 + 0.07 * intensity : 0.5 + 0.47 * intensity;
        ctx.beginPath();
        ctx.arc(x, y, (lit ? 0.35 : 0.26) + 0.065 * intensity + light * 0.06, 0, Math.PI * 2);
        if (lit) {
          ctx.fillStyle = color;
          ctx.fill();
        } else {
          ctx.strokeStyle = color;
          ctx.stroke();
        }
      }
      surface.dataset.ready = "true";
    }

    function resize() {
      const { width, height } = surface.getBoundingClientRect();
      const density = Math.min(devicePixelRatio, 3);
      surface.width = Math.round(width * density);
      surface.height = Math.round(height * density);
      const columns = width < 600 ? 148 : 218;
      if (grid?.columns !== columns) grid = sampleLetters(columns);
      paint();
    }

    function highlight(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      const box = surface.getBoundingClientRect();
      focus =
        event.type === "pointerleave" || reduced.matches
          ? undefined
          : {
              x: ((event.clientX - box.left) * grid.columns) / box.width,
              y: ((event.clientY - box.top) * grid.rows) / box.height,
            };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    }

    let disposed = false;
    const observer = new ResizeObserver(resize);
    document.fonts.load(font).then(() => {
      if (disposed) return;
      resize();
      observer.observe(surface);
      surface.addEventListener("pointermove", highlight);
      surface.addEventListener("pointerleave", highlight);
    });
    return () => {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      surface.removeEventListener("pointermove", highlight);
      surface.removeEventListener("pointerleave", highlight);
    };
  }, []);

  return (
    <div className={styles.wordmark} aria-hidden="true">
      <canvas ref={canvas} />
      <span>{text}</span>
    </div>
  );
}
