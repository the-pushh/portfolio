"use client";

import { useEffect, useRef, useState } from "react";
import { ask } from "./Ask";
import { Logo } from "./Logo";
import { useSections } from "./sections";

export const Glass = () => <svg viewBox="0 0 12 12" aria-hidden><path d="M8.4 8.4 11 11M5 9.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z" /></svg>;

/** The header. It steps out of the way when you scroll down and comes back when you scroll up. */
export default function Top() {
  const bar = useRef<HTMLElement>(null), [here, setHere] = useState(""), sections = useSections();
  useEffect(() => {
    let last = scrollY, turned = last, down = false;
    const scrolled = () => {
      const y = Math.max(0, scrollY), way = y > last;
      if (y !== last && way !== down) { down = way; turned = last; }
      last = y;
      bar.current!.classList.toggle("off", y > 0);
      if (y < 80) bar.current!.classList.remove("up");
      else if (Math.abs(y - turned) > 24) bar.current!.classList.toggle("up", down);
      setHere(sections.findLast(({ id }) => document.getElementById(id)!.getBoundingClientRect().top < innerHeight * 0.5)?.id ?? "");
    };
    scrolled();
    addEventListener("scroll", scrolled, { passive: true });
    return () => removeEventListener("scroll", scrolled);
  }, [sections]);
  return (
    <header className="v3-top" ref={bar}>
      <a href="#top" aria-label="ThePushh, back to the top"><Logo /></a>
      <nav aria-label="Sections">
        {sections.map(({ id, name }) => <a key={id} href={`#${id}`} aria-current={here === id ? "true" : undefined}>{name}</a>)}
      </nav>
      <button className="v3-find" type="button" onClick={ask} aria-label="Ask Lenon" aria-keyshortcuts="/ Meta+K Control+K"><Glass /><span>Ask Lenon</span><kbd>/</kbd></button>
    </header>
  );
}
