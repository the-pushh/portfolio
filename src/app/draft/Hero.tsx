"use client";

import { useState } from "react";
import Ink from "./Ink";
import Bitmap from "./Bitmap";
import { Fleuron, Logo } from "./Logo";

// Draft only: the logo loud, or the logo quiet. Each layout lives in draft.css.
const LAYOUTS = ["poster", "through"] as const;

export default function Hero() {
  const [layout, setLayout] = useState<(typeof LAYOUTS)[number]>("poster");
  return (
    <header className={`v3-hero ${layout}`} data-aside="Go on, mess up the hair.">
      <div className="v3-brand"><Logo /></div>
      <h1 key={`${layout} words`}>
        <Ink forms>
          <span className="v3-line"><span>I make </span><span className="v3-heavy">heavy </span></span>
          <span className="v3-line"><span>things feel </span><em>light</em><Fleuron /></span>
        </Ink>
      </h1>
      <div className="v3-hello">
        <p>I&rsquo;m Pushkar.</p>
        <p>Product engineer in Bangalore. The interface, the system under it, and the AI in between.</p>
      </div>
      <div className="v3-slot" />
      <Bitmap key={layout} />
      <div className="v3-layouts" role="group" aria-label="Hero layout">
        {LAYOUTS.map((name, i) => (
          <button key={name} type="button" aria-pressed={layout === name} aria-label={`Layout ${i + 1}`} onClick={() => setLayout(name)}>{i + 1}</button>
        ))}
      </div>
    </header>
  );
}
