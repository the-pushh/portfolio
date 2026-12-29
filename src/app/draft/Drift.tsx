"use client";

import { useEffect, useRef } from "react";

const W = 48, H = 30, EVERY = 140; // the patches are 48 by 30 blurry squares, redrawn 7 times a second

/** Patches of bare paper that wander over the page's dotted grid, so it's strong in some places and nearly gone in others. */
export default function Drift() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const sheet = canvas.current!, c = sheet.getContext("2d")!, picture = c.createImageData(W, H), root = document.documentElement;
    const draw = () => {
      const t = performance.now() / 1000 * 0.16, paper = getComputedStyle(sheet).getPropertyValue("--paper").match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16));
      for (let i = 0; i < W * H; i++) {
        const x = (i % W) / W * 8.8, y = Math.floor(i / W) / H * 5.5;
        const v = Math.sin(x + Math.sin(y * 0.8 + t) * 2 - t * 0.6) + 0.8 * Math.sin(y * 1.36 - x * 0.48 + 1 + t * 0.8), n = Math.min(1, Math.max(0, (v + 1) / 1.9));
        picture.data.set([paper[0], paper[1], paper[2], 255 * (1 - n * n * (3 - 2 * n))], i * 4);
      }
      c.putImageData(picture, 0, 0);
    };
    draw();
    addEventListener("look", draw);
    // It rests while the page is dark, or in another tab.
    const timer = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : setInterval(() => { if (!document.hidden && !root.hasAttribute("data-night")) draw(); }, EVERY);
    return () => { clearInterval(timer); removeEventListener("look", draw); };
  }, []);
  return <canvas className="v3-drift" ref={canvas} width={W} height={H} aria-hidden />;
}
