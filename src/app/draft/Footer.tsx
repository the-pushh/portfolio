"use client";

import type { CSSProperties, MouseEvent } from "react";
import Ink from "./Ink";
import { Fleuron, Logo } from "./Logo";
import { tabs } from "./letter";

/** The strip tears at one corner, then falls the way paper does. The link still opens, and stays readable underneath. */
function tear(e: MouseEvent<HTMLAnchorElement>) {
  const tab = e.currentTarget.querySelector<HTMLElement>(".v3-tab")!;
  if (tab.getAnimations().some((a) => a.id === "tear") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const side = Math.random() < 0.5 ? -1 : 1, fall = innerHeight;
  tab.animate([
    { transform: "rotate(0)", easing: "cubic-bezier(.5,0,.8,.5)" },
    { transform: `translateY(8px) rotate(${side * 9}deg)`, offset: 0.14, easing: "ease-in" },
    { transform: `translate(${side * 60}px, ${fall * 0.22}px) rotate(${side * -16}deg) rotateY(38deg)`, offset: 0.42, easing: "ease-in-out" },
    { transform: `translate(${side * -34}px, ${fall * 0.55}px) rotate(${side * 20}deg) rotateY(-30deg)`, offset: 0.72, easing: "ease-in-out" },
    { transform: `translate(${side * 24}px, ${fall}px) rotate(${side * -10}deg) rotateY(24deg)` },
  ], { duration: 1700, fill: "forwards" }).id = "tear";
}

export default function Footer() {
  return (
    <footer data-aside="Take one. There's plenty.">
      <div className="v3-hello">
        <h2><Ink>Say hello<Fleuron /></Ink></h2>
        <p>Email is fastest. I read everything, and I usually reply within a day.</p>
      </div>
      <div className="v3-end">
        <ul className="v3-tabs">
          {tabs.map((tab, i) => (
            <li key={i} style={{ "--lean": `${[0.5, -0.7, 0.9, 0, -0.5, 0.8, -0.9, 0.4][i]}deg` } as CSSProperties} aria-hidden={!tab || undefined}>
              {tab ? (
                <a href={tab.href} target={tab.href.startsWith("mailto") ? undefined : "_blank"} rel="noreferrer" onClick={tear}>
                  <span className="v3-under"><b>{tab.name}</b><small>{tab.at}</small></span>
                  <span className="v3-tab" aria-hidden><b>{tab.name}</b><small>{tab.at}</small></span>
                </a>
              ) : <span className="v3-stub" />}
            </li>
          ))}
        </ul>
        <div className="v3-colophon">
          <Logo />
          <span>Earlier versions:<a href="/v1">the first</a><a href="/v2">the second</a></span>
        </div>
      </div>
    </footer>
  );
}
