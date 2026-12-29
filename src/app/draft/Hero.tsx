"use client";

import { useEffect, useRef } from "react";
import Ink from "./Ink";

const BLUE = "#1f3fd6", PAPER = "#f7f7f5", ANGLE = Math.PI / 6;

/** Visits every point of a tilted grid that covers a w x h box. */
function grid(w: number, h: number, cell: number, angle: number, visit: (x: number, y: number) => void) {
  const c = Math.cos(angle), s = Math.sin(angle), reach = Math.ceil(Math.hypot(w, h) / cell / 2) + 1;
  for (let i = -reach; i <= reach; i++)
    for (let j = -reach; j <= reach; j++) {
      const x = w / 2 + (i * c - j * s) * cell, y = h / 2 + (i * s + j * c) * cell;
      if (x > -cell && y > -cell && x < w + cell && y < h + cell) visit(x, y);
    }
}

function fit(canvas: HTMLCanvasElement) {
  const { clientWidth: w, clientHeight: h } = canvas, ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const g = canvas.getContext("2d")!;
  g.scale(ratio, ratio);
  return { g, w, h };
}

function dots(canvas: HTMLCanvasElement, cell: number, radius: number) {
  const { g, w, h } = fit(canvas);
  g.fillStyle = BLUE;
  g.beginPath();
  grid(w, h, cell, ANGLE, (x, y) => { g.moveTo(x + radius, y); g.arc(x, y, radius, 0, 7); });
  g.fill();
}

function portrait(canvas: HTMLCanvasElement, image: HTMLImageElement, cell: number) {
  const { g, w, h } = fit(canvas);
  const small = document.createElement("canvas");
  small.width = Math.round(w);
  small.height = Math.round(h);
  const s = small.getContext("2d", { willReadFrequently: true })!;
  s.drawImage(image, 0, 0, small.width, small.height);
  const data = s.getImageData(0, 0, small.width, small.height).data;
  // Paper behind the figure, so the two moving screens only cross around it.
  g.drawImage(image, 0, 0, w, h);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "source-over";
  g.fillStyle = BLUE;
  grid(w, h, cell, ANGLE, (x, y) => {
    const at = (Math.min(small.height - 1, Math.max(0, y | 0)) * small.width + Math.min(small.width - 1, Math.max(0, x | 0))) * 4;
    if (data[at + 3] < 128) return;
    const ink = Math.min(1, Math.max(0, 1.02 - Math.pow(data[at] / 255, 0.72) * 1.1));
    g.beginPath();
    g.arc(x, y, Math.sqrt(ink) * cell * 0.72, 0, 7);
    g.fill();
  });
}

export default function Hero() {
  const root = useRef<HTMLElement>(null), still = useRef<HTMLCanvasElement>(null);
  const moving = useRef<HTMLCanvasElement>(null), figure = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const image = new Image();
    const draw = () => {
      const cell = innerWidth < 721 ? 5 : 7;
      dots(still.current!, cell, cell * 0.2);
      dots(moving.current!, cell * 1.035, cell * 0.2);
      if (image.complete && image.naturalWidth) portrait(figure.current!, image, cell);
    };
    image.onload = draw;
    image.src = "/draft/portrait.png";
    const resized = new ResizeObserver(draw);
    resized.observe(root.current!);

    // Only the second screen moves. The rings are what the eye makes of the gap between them.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let px = 0, frame = 0;
    const place = () => {
      frame = 0;
      const y = scrollY / innerHeight;
      if (y < 1.2) moving.current!.style.transform = `rotate(${1.2 + px * 2.2 + y * 5}deg)`;
    };
    const ask = () => { if (!frame && !calm) frame = requestAnimationFrame(place); };
    const point = (e: PointerEvent) => { if (e.pointerType === "mouse") { px = e.clientX / innerWidth - 0.5; ask(); } };
    place();
    addEventListener("pointermove", point, { passive: true });
    addEventListener("scroll", ask, { passive: true });
    return () => {
      image.onload = null;
      resized.disconnect();
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", point);
      removeEventListener("scroll", ask);
    };
  }, []);

  return (
    <header className="v3-hero" ref={root} data-aside="Keep scrolling. I'll be right here.">
      <div className="v3-screens" aria-hidden>
        <canvas ref={still} />
        <canvas ref={moving} />
      </div>
      <canvas className="v3-figure" ref={figure} role="img" aria-label="Portrait of Pushkar in blue halftone" />
      <div className="v3-hello">
        <p>Pushkar Borkar</p>
        <h1><Ink>I make heavy things feel light.</Ink></h1>
        <p>Product engineer in Bangalore. The interface, the system under it, and the AI in between.</p>
      </div>
    </header>
  );
}
