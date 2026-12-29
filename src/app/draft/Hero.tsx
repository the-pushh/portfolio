"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { burn } from "./burn";
import Ink from "./Ink";
import Portrait, { type Look } from "./Portrait";
import { Fleuron, Logo } from "./Logo";

// Set like the credits at the foot of a film poster.
const CREDITS = [
  ["Name", "Pushkar"],
  ["Role", "Product engineer"],
  ["Based in", "Bangalore"],
  ["Works on", "The interface, the system under it, and the AI in between"],
  ["Seen with", "Lenon, the cat"],
];

export default function Hero() {
  // Light unless the visitor picked purple last time. page.tsx applies that choice before the first paint.
  const [look, setLook] = useState<Look | null>(null);
  const page = () => document.querySelector<HTMLElement>(".v3")!;
  // The folders and the portrait watch for this and redraw themselves right away.
  const put = (next: Look) => {
    page().dataset.look = next;
    dispatchEvent(new Event("look"));
    setLook(next);
  };
  const wear = (next: Look, from: Element) => {
    burn(from, () => flushSync(() => put(next)));
    try { localStorage.setItem("look", next); } catch { /* storage is blocked: the choice lasts for this visit */ }
  };
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("look"); } catch { /* same */ }
    const next = saved === "liquid" ? "liquid" : "print";
    put(next);
  }, []);
  return (
    <header className="v3-hero" data-aside="Go on, mess up the hair.">
      <div className="v3-top">
        <Logo />
        <a href="#work">Work, 2022 to now</a>
      </div>
      <button className="v3-look" type="button" role="switch" aria-checked={look === "liquid"} aria-label="Purple version" onClick={(e) => wear(look === "liquid" ? "print" : "liquid", e.currentTarget)}><Fleuron /></button>
      <div className="v3-slot" />
      {look && <Portrait />}
      <h1>
        <Ink forms><span>I make heavy </span><span>things feel <em>light</em><Fleuron /></span></Ink>
      </h1>
      <dl className="v3-credits">
        {CREDITS.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}
      </dl>
    </header>
  );
}
