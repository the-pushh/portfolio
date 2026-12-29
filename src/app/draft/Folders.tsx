"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Ink from "./Ink";
import { jobs } from "./jobs";

const LAST = jobs.length - 1, LEAD = 0.45, SPAN = LAST + LEAD * 2;
const MONTHS = 60;
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export default function Folders() {
  const track = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), cursor = useRef<HTMLElement>(null);

  useEffect(() => {
    const items = [...stage.current!.querySelectorAll<HTMLElement>(".v3-item")];
    const notes = [...stage.current!.querySelectorAll<HTMLElement>(".v3-note")];
    const bars = [...stage.current!.querySelectorAll<HTMLElement>(".v3-bar")];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let at = NaN, frame = 0, before = 0, front = -1;

    // Where the scroll is, counted in folders: 0 is the first one, 1.5 is halfway from the second to the third.
    const wanted = () => {
      const box = track.current!.getBoundingClientRect();
      return Math.min(1, Math.max(0, -box.top / (box.height - innerHeight))) * SPAN - LEAD;
    };

    const render = () => {
      const near = Math.min(LAST, Math.max(0, Math.round(at))), off = at - near;
      // Each folder holds still in the middle of its stretch, and the wave moves in between.
      const position = Math.min(LAST, Math.max(0, near + Math.sign(off) * smooth((Math.abs(off) - 0.2) / 0.3) * 0.5));
      const open = 1 - smooth((Math.abs(off) - 0.2) / 0.2);
      const focus = smooth(open / 0.6), hinge = smooth((open - 0.35) / 0.65);
      const wide = innerWidth > 720, width = items[0].offsetWidth;

      items.forEach((item, i) => {
        const d = i - position, show = i === near, t = show ? focus : 0, rest = 1 - t;
        const z = -d * 0.62 - (show ? 0 : Math.sign(i - near) * (wide ? 0.95 : 0.8) * focus);
        // The others step out of the way of the open folder and its text.
        const away = show ? 0 : Math.sign(i - near) * focus * width;
        item.style.zIndex = String(show && t > 0.1 ? 100 : 50 - i);
        item.style.transform = `translate(-50%,-50%) perspective(${width * 3.82 * (1 + 2 * t)}px)
          translate3d(${away * (wide ? 0.42 : 0.3) - (wide ? width * 0.62 * t : 0)}px,${away * (wide ? 0.5 : 0) + width * 0.12 * t}px,0)
          rotateX(${34 * rest}deg) rotateY(${-50 * rest}deg) translateZ(${width * z * rest}px)
          rotateZ(${-0.34 * d * rest}rad) scale(${1 + 0.06 * t})`;
        item.style.setProperty("--open", String(show ? hinge : 0));
      });
      notes.forEach((note, i) => {
        const seen = i === near ? smooth((open - 0.45) / 0.55) : 0;
        note.style.opacity = String(seen);
        note.style.visibility = seen ? "visible" : "hidden";
        note.style.setProperty("--rise", `${(1 - seen) * 18 * (Math.sign(off) || 1) * -1}px`);
      });
      const low = Math.floor(position), middle = (j: number) => (jobs[j].from + jobs[j].to) / 2;
      const month = middle(low) + (middle(Math.min(LAST, low + 1)) - middle(low)) * (position - low);
      cursor.current!.style.left = `${(1 - month / MONTHS) * 100}%`;
      if (near !== front) {
        front = near;
        bars.forEach((bar, i) => bar.setAttribute("aria-current", String(i === near)));
        track.current!.dataset.aside = jobs[near].aside;
      }
    };

    const tick = (now: number) => {
      const goal = wanted(), dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      at = calm || Number.isNaN(at) ? goal : goal + (at - goal) * Math.exp(-dt * 11);
      if (Math.abs(at - goal) < 0.0005) at = goal;
      render();
      frame = at === goal ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); } };
    wake();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
    };
  }, []);

  function go(i: number, behavior: ScrollBehavior = "auto") {
    const box = track.current!.getBoundingClientRect();
    scrollTo({ top: scrollY + box.top + ((i + LEAD) / SPAN) * (box.height - innerHeight), behavior });
  }

  // The contents list in the hero asks for a folder by its place.
  useEffect(() => {
    const open = (e: Event) => go((e as CustomEvent<number>).detail, matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
    addEventListener("v3-folder", open);
    return () => removeEventListener("v3-folder", open);
  }, []);

  return (
    <section className="v3-work" ref={track} aria-label="Work" style={{ height: `${100 + SPAN * 95}vh` }}>
      <div className="v3-stage" ref={stage}>
        <div className="v3-wave" aria-hidden>
          {jobs.map((job, i) => (
            <div key={job.slug} className="v3-item" style={{ "--color": job.color } as CSSProperties} onClick={() => go(i)}>
              <div className="v3-back" />
              {(job.sheets.length > 1 ? job.sheets : [null, ...job.sheets]).map((sheet, n) => (
                <div key={n} className={`v3-sheet ${n ? "" : "behind"} ${sheet ? "" : "blank"}`}>
                  {sheet && <><b>{sheet.title}</b><span>{sheet.text}</span></>}
                </div>
              ))}
              <div className="v3-flap"><div className="v3-label"><b>{job.company}</b>{job.when}</div></div>
            </div>
          ))}
        </div>
        {jobs.map((job) => (
          <article key={job.slug} className="v3-note">
            <p className="v3-when">{job.when}</p>
            <h2><Ink>{job.headline}</Ink></h2>
            <p className="v3-role">{job.role}, {job.company}</p>
            <p>{job.text}</p>
            <p className="v3-number"><b>{job.number}</b> {job.numberLabel}</p>
          </article>
        ))}
        <nav className="v3-time" aria-label="Jobs by date">
          {[2026, 2025, 2024, 2023, 2022].map((year) => (
            <span key={year} style={{ left: `${(1 - ((year - 2022) * 12) / MONTHS) * 100}%` }}>{year}</span>
          ))}
          {jobs.map((job, i) => (
            <button key={job.slug} type="button" className="v3-bar" aria-label={`${job.company}, ${job.when}`} onClick={() => go(i)}
              style={{ left: `${(1 - job.to / MONTHS) * 100}%`, width: `${((job.to - job.from) / MONTHS) * 100}%`, "--color": job.color, "--row": job.slug === "nuance" ? 1 : 0 } as CSSProperties} />
          ))}
          <i ref={cursor} />
        </nav>
      </div>
    </section>
  );
}
