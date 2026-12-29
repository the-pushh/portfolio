"use client";

import { useEffect, useRef, useState } from "react";
import Lenon from "./Lenon";

const PAUSE = 1400, STAY = 5200;

/** Lenon. Follows the cursor, hangs as a charm on touch screens, and speaks once per stop, only after you pause. On touch it waits for a tap. */
export default function Confidant() {
  const root = useRef<HTMLDivElement>(null);
  // The words stay while the bubble fades, so it never empties in front of you.
  const [line, setLine] = useState(""), [on, setOn] = useState(false);

  useEffect(() => {
    const el = root.current!, follows = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, told = new Set<string>();
    let x = innerWidth * 0.5, y = innerHeight * 0.8, tx = x, ty = y, frame = 0, before = 0;
    let quiet: ReturnType<typeof setTimeout>, hush: ReturnType<typeof setTimeout>;

    const here = () => [...document.querySelectorAll<HTMLElement>("[data-aside]")].find((zone) => {
      const box = zone.getBoundingClientRect();
      return box.top <= innerHeight * 0.5 && box.bottom >= innerHeight * 0.5;
    })?.dataset.aside;
    const say = (text: string) => {
      told.add(text);
      setLine(text);
      setOn(true);
      clearTimeout(hush);
      hush = setTimeout(() => setOn(false), STAY);
    };
    const wait = () => {
      if (!follows) return;
      clearTimeout(quiet);
      quiet = setTimeout(() => { const text = here(); if (text && !told.has(text)) say(text); }, PAUSE);
    };
    const tick = (now: number) => {
      const k = calm ? 1 : 1 - Math.exp(-Math.min(0.1, (now - before) / 1000) * 9);
      before = now;
      x += (tx - x) * k;
      y += (ty - y) * k;
      el.style.transform = `translate3d(${x}px,${y}px,0) rotate(${Math.max(-14, Math.min(14, (tx - x) * 0.08))}deg)`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.2 ? requestAnimationFrame(tick) : 0;
    };
    const point = (e: PointerEvent) => {
      // He steps below a headline or a picture you're playing with, and keeps quiet.
      const ink = (e.target as Element).closest?.(".v3-ink, .v3-print")?.getBoundingClientRect();
      if (ink) { clearTimeout(quiet); setOn(false); } else wait();
      if (!follows || e.pointerType !== "mouse") return;
      tx = Math.min(innerWidth - 70, e.clientX + 22);
      ty = Math.min(innerHeight - 70, ink ? ink.bottom + 14 : e.clientY + 24);
      el.classList.toggle("left", e.clientX > innerWidth - 330);
      if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); }
    };
    const scrolled = () => { setOn(false); wait(); };
    const tap = () => { const text = here(); if (text) say(text); };

    el.classList.add(follows ? "follows" : "hangs");
    if (follows) el.style.transform = `translate3d(${x}px,${y}px,0)`;
    wait();
    addEventListener("pointermove", point, { passive: true });
    addEventListener("scroll", scrolled, { passive: true });
    el.addEventListener("click", tap);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(quiet);
      clearTimeout(hush);
      removeEventListener("pointermove", point);
      removeEventListener("scroll", scrolled);
      el.removeEventListener("click", tap);
    };
  }, []);

  return (
    <div className="v3-confidant" ref={root}>
      <button type="button" aria-label="Lenon, Pushkar's cat"><Lenon talking={on} /></button>
      <p role="status" className={on ? "on" : ""}>{line}</p>
    </div>
  );
}
