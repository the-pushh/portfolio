"use client";

import { useEffect, useState } from "react";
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
  const [look, setLook] = useState<Look>("print");
  // Draft only: a switch between the 2 looks. The colors for each are in draft.css.
  const wear = (next: Look) => { document.documentElement.dataset.look = next; setLook(next); };
  useEffect(() => () => { delete document.documentElement.dataset.look; }, []);
  return (
    <header className="v3-hero" data-aside="Go on, mess up the hair.">
      <div className="v3-top">
        <Logo />
        <div className="v3-looks" role="group" aria-label="Color version">
          {(["print", "liquid"] as const).map((name, i) => <button key={name} type="button" aria-pressed={look === name} aria-label={i ? "Purple version" : "Paper version"} onClick={() => wear(name)}>{i + 1}</button>)}
        </div>
        <a href="#work">Work, 2022 to now</a>
      </div>
      <div className="v3-slot" />
      <Portrait key={look} look={look} />
      <h1>
        <Ink forms><span>I make heavy </span><span>things feel <em>light</em><Fleuron /></span></Ink>
      </h1>
      <dl className="v3-credits">
        {CREDITS.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}
      </dl>
    </header>
  );
}
