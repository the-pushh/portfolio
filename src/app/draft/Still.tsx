"use client";

import { useEffect, useRef } from "react";
import { NOISE, density } from "./gl";

const COLUMNS = 548, ROWS = 646; // the same photo as the hero: see Portrait.tsx
const INKS = { print: ["#191f38", "#4a4d5c", "#7b7a80", "#aba8a3", "#dcd5c7"], liquid: ["#180630", "#450d9e", "#8c38f5", "#ff7533", "#fff0db"] };
const STOPS = { print: [0, 0.25, 0.5, 0.75, 1], liquid: [0, 0.2, 0.44, 0.68, 1] };
const APPEAR = 1100; // ms

/** The portrait without the wind, in dots as fine as the screen. It's drawn once, when you get to it. */
export default function Still() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const sheet = canvas.current!, stop = new AbortController(), { signal } = stop, c = sheet.getContext("2d", { willReadFrequently: true })!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, noise: Uint8Array | null = null, source: HTMLCanvasElement | null = null, began = 0, gray: ImageData | null = null;

    const measure = () => {
      sheet.width = Math.round(sheet.clientWidth * density());
      sheet.height = Math.round(sheet.width * ROWS / COLUMNS);
      if (!source) return;
      c.imageSmoothingQuality = "high";
      c.drawImage(source, 0, 0, sheet.width, sheet.height);
      gray = c.getImageData(0, 0, sheet.width, sheet.height);
    };
    const draw = (part: number) => {
      if (!gray || !noise) return;
      const look = sheet.closest<HTMLElement>(".v3")!.dataset.look === "liquid" ? "liquid" : "print", stops = STOPS[look];
      const inks = INKS[look].map((ink) => { const n = parseInt(ink.slice(1), 16); return 0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16; });
      const { width, height, data } = gray, out = c.createImageData(width, height), to = new Uint32Array(out.data.buffer);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = y * width + x, grain = (noise[(y & NOISE - 1) * NOISE + (x & NOISE - 1)] + 0.5) / 256;
        // Red holds the light, alpha the outline.
        if (data[i * 4 + 3] / 255 * part * 1.01 <= grain) continue;
        const l = Math.min(0.999, data[i * 4] / 255), k = l < stops[1] ? 0 : l < stops[2] ? 1 : l < stops[3] ? 2 : 3;
        to[i] = inks[(l - stops[k]) / (stops[k + 1] - stops[k]) > grain ? k + 1 : k];
      }
      c.putImageData(out, 0, 0);
    };
    const appear = (now: number) => {
      const part = calm ? 1 : Math.min(1, (now - began) / APPEAR);
      draw(part * part * (3 - 2 * part));
      if (part < 1) frame = requestAnimationFrame(appear);
    };

    const watched = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watched.disconnect();
      fetch("/draft/face.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`face.bin: ${r.status}`); return r.arrayBuffer(); }).then((raw) => {
        const bytes = new Uint8Array(raw), start = NOISE * NOISE, half = start + COLUMNS * ROWS / 2, wide = COLUMNS / 2;
        const four = (from: number, i: number) => ((bytes[from + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15) * 17;
        noise = bytes.slice(0, start);
        source = document.createElement("canvas");
        source.width = COLUMNS;
        source.height = ROWS;
        const s = source.getContext("2d")!, whole = s.createImageData(COLUMNS, ROWS);
        for (let i = 0; i < COLUMNS * ROWS; i++) {
          const x = i % COLUMNS, y = Math.floor(i / COLUMNS), light = 255 - four(start, i), fade = Math.min(1, (ROWS - y) / 90);
          whole.data.set([light, light, light, four(half, (y >> 1) * wide + (x >> 1)) * fade], i * 4);
        }
        s.putImageData(whole, 0, 0);
        measure();
        began = performance.now();
        frame = requestAnimationFrame(appear);
      }).catch((error) => { if (!signal.aborted) console.error(error); });
    }, { threshold: 0.15 });
    watched.observe(sheet);
    let width = innerWidth;
    addEventListener("resize", () => { if (innerWidth === width || !began) return; width = innerWidth; measure(); draw(1); }, { signal });
    addEventListener("look", () => { if (began) { cancelAnimationFrame(frame); draw(1); } }, { signal });
    return () => { stop.abort(); watched.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  return <canvas ref={canvas} role="img" aria-label="Pushkar in sunglasses and a turtleneck, smiling" />;
}
