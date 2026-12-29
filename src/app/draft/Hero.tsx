"use client";

import { useState } from "react";
import Ink from "./Ink";
import Bitmap from "./Bitmap";
import Portrait from "./Portrait";

const STYLES = { bitmap: "Bitmap", ink: "Ink lines" } as const;

export default function Hero() {
  const [style, setStyle] = useState<keyof typeof STYLES>("bitmap");
  return (
    <header className="v3-hero" data-aside="Go on, mess up the hair.">
      {style === "bitmap" ? <Bitmap /> : <Portrait />}
      <p className="v3-brand">The<em>Pushh</em></p>
      <div className="v3-hello">
        <p>I&rsquo;m Pushkar.</p>
        <h1><Ink forms>I make heavy things feel <em>light.</em></Ink></h1>
        <p>Product engineer in Bangalore. The interface, the system under it, and the AI in between.</p>
      </div>
      {/* Draft only: goes away once a portrait is picked. */}
      <div className="v3-styles" role="group" aria-label="Portrait style">
        {(Object.keys(STYLES) as (keyof typeof STYLES)[]).map((name) => (
          <button key={name} type="button" aria-pressed={style === name} onClick={() => setStyle(name)}>{STYLES[name]}</button>
        ))}
      </div>
    </header>
  );
}
