"use client";
import { useEffect, useRef } from "react";
import { loadPeaks } from "./peaks";

/** Real waveform from pre-computed peaks (npm run probe:media), drawn to canvas. */
export function Waveform({ src, width, height, color = "rgba(10, 30, 18, 0.75)" }: { src: string; width: number; height: number; color?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    loadPeaks(src).then((data) => {
      const c = ref.current;
      if (!live || !c || !data) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.min(16000, Math.round(width * dpr));
      c.width = cw;
      c.height = Math.round(height * dpr);
      const g = c.getContext("2d")!;
      g.clearRect(0, 0, c.width, c.height);
      const m = /^var\((--[\w-]+)\)$/.exec(color);
      g.fillStyle = m ? getComputedStyle(c).getPropertyValue(m[1]).trim() || "#fff" : color;
      const mid = c.height / 2;
      const n = data.peaks.length;
      for (let x = 0; x < cw; x++) {
        const a = Math.floor((x / cw) * n);
        const b = Math.max(a + 1, Math.floor(((x + 1) / cw) * n));
        let m = 0;
        for (let i = a; i < b && i < n; i++) m = Math.max(m, data.peaks[i]);
        const h = Math.max(0.5, Math.sqrt(m) * mid * 0.95);
        g.fillRect(x, mid - h, 1, h * 2);
      }
    });
    return () => {
      live = false;
    };
  }, [src, width, height, color]);
  return <canvas ref={ref} className="absolute inset-0" style={{ width, height }} aria-hidden="true" />;
}
