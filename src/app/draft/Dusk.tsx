"use client";

import { useEffect, useRef } from "react";

const DOT = 3; // CSS pixels
const DARK = 0.42; // the strip is fully dark this far down
// The same 8 by 8 grid as BAYER in gl.ts.
const GRID = Array.from({ length: 64 }, (_, i) => { const x = i & 7, y = i >> 3, z = x ^ y; return ((z & 1) << 5 | (y & 1) << 4 | (z & 2) << 2 | (y & 2) << 1 | (z & 4) >> 1 | (y & 4) >> 2) / 64 + 1 / 128; });

/** The light version's paper turns dark in dots. The pattern repeats sideways, so 8 columns are enough. The purple version uses a plain gradient. */
export default function Dusk() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const strip = canvas.current!.parentElement!, tile = canvas.current!, c = tile.getContext("2d")!;
    const draw = () => {
      const rows = Math.ceil(strip.clientHeight / DOT);
      tile.width = 8;
      tile.height = rows;
      c.fillStyle = getComputedStyle(strip).getPropertyValue("--night");
      for (let y = 0; y < rows; y++) for (let x = 0; x < 8; x++) {
        const t = Math.min(1, (y + 1) / rows / DARK);
        if (t * t * (3 - 2 * t) > GRID[(y & 7) * 8 + x]) c.fillRect(x, y, 1, 1);
      }
      strip.style.setProperty("--dusk", `url(${tile.toDataURL()}) 0 0 / ${8 * DOT}px ${rows * DOT}px`);
    };
    const sized = new ResizeObserver(draw);
    sized.observe(strip);
    return () => sized.disconnect();
  }, []);
  return <canvas ref={canvas} hidden />;
}
