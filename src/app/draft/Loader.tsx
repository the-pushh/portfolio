"use client";

import { useEffect, useRef, useState } from "react";
import { Mark } from "./Logo";

const LOOP = 3400; // ms, the same as --loop in draft.css
const WHOLE = [0.65, 0.78]; // the part of the loop where the whole logo stands still
const LONGEST = 8000; // ms. After this the page opens, whatever is still missing.
const FLY = 900, FADE = 650;

/**
 * The loading screen. The clover spins, the hh opens around it, the other letters get pushed out of the hh, and back again.
 * draft.css runs the loop, so it plays before any script has loaded. Once the page is ready the logo flies to its place in the header.
 */
export default function Loader() {
  const box = useRef<HTMLDivElement>(null), [done, setDone] = useState(false);
  useEffect(() => {
    const screen = box.current!, stage = screen.querySelector<HTMLElement>(".v3-stamp")!, sheet = screen.querySelector<HTMLElement>(".v3-cover")!;
    const began = performance.now(), stop = new AbortController(), { signal } = stop, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let left = false, timer = 0;

    const leave = (whole: boolean) => {
      if (left) return;
      left = true;
      stop.abort();
      clearInterval(timer);
      dispatchEvent(new Event("open"));
      const home = document.querySelector(".v3-top .v3-logo")!.getBoundingClientRect(), from = stage.getBoundingClientRect();
      let last: Animation;
      if (whole && !calm && home.bottom > 0) {
        for (const a of stage.getAnimations({ subtree: true })) { a.pause(); a.currentTime = LOOP * 0.7; }
        const x = home.left + home.width / 2 - from.left - from.width / 2, y = home.top + home.height / 2 - from.top - from.height / 2;
        last = stage.animate([{ transform: "none" }, { transform: `translate(${x}px, ${y}px) scale(${home.width / from.width})` }], { duration: FLY, easing: "cubic-bezier(.7,0,.15,1)", fill: "forwards" });
        sheet.animate([{ "--hole": "0px" }, { "--hole": "9px" }], { duration: FADE, delay: FLY - FADE + 60, easing: "ease-in", fill: "forwards" });
      } else last = screen.animate({ opacity: [1, 0] }, { duration: 300, fill: "forwards" });
      screen.style.pointerEvents = "none";
      last.finished.then(() => setTimeout(() => setDone(true), 80), () => setDone(true));
    };

    let fonts = false;
    document.fonts.ready.then(() => { fonts = true; });
    timer = window.setInterval(() => {
      const late = performance.now() - began > LONGEST;
      if (!late && !(fonts && document.querySelector(".v3-portrait[data-ready]"))) return;
      if (calm) return leave(false);
      const at = Number(stage.getAnimations()[0]?.currentTime ?? 0) % LOOP / LOOP;
      if (at > WHOLE[0] && at < WHOLE[1]) leave(true);
      else if (performance.now() - began > LONGEST + LOOP) leave(false);
    }, 40);
    // Anyone in a hurry can skip it.
    for (const kind of ["pointerdown", "keydown", "wheel", "touchmove"]) addEventListener(kind, () => leave(false), { passive: true, signal });
    return () => { stop.abort(); clearInterval(timer); };
  }, []);
  if (done) return null;
  return (
    <div className="v3-load" ref={box} role="status" aria-label="Loading">
      <div className="v3-cover" />
      <div className="v3-stamp v3-mark"><Mark /></div>
    </div>
  );
}
