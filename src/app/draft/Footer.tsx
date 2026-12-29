"use client";

import { useEffect, useRef, useState } from "react";
import Dusk from "./Dusk";
import Ink from "./Ink";
import { Fleuron, Mark } from "./Logo";
import { socials } from "./letter";

const Out = () => <svg viewBox="0 0 12 12" aria-hidden><path d="M2 10 10 2M4 2h6v6" /></svg>;

export default function Footer() {
  const [copied, setCopied] = useState(false), [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }));
    tick();
    const timer = setInterval(tick, 20000);
    return () => clearInterval(timer);
  }, []);
  // The letters come out of the hh the first time the logo gets into view, like on the loading screen. After that it stays put.
  const sign = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const logo = sign.current!;
    const seen = new IntersectionObserver(([entry]) => {
      logo.classList.toggle("tucked", !entry.isIntersecting);
      if (entry.isIntersecting) seen.disconnect();
    }, { threshold: 0.45 });
    seen.observe(logo);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  // Without access to the clipboard, open a new mail instead.
  const copy = (email: string) => { navigator.clipboard?.writeText(email).then(() => setCopied(true), () => { location.href = `mailto:${email}`; }); };

  return (
    <footer className="v3-foot" id="hello" data-aside="Write to him. I only answer to fish.">
      <div className="v3-hello">
        <div>
          <h2><Ink>Say hello<Fleuron /></Ink></h2>
          <p>Email is fastest. I read everything, and I usually reply within a day.</p>
          <div className="v3-calls">
            <a className="v3-call" href="https://cal.com/thepushh" target="_blank" rel="noreferrer"><Fleuron />Book a call</a>
            <a className="v3-call second" href="/resume" target="_blank">Résumé<Out /></a>
          </div>
          <p>{time && `${time} in Bangalore`}</p>
        </div>
        <ol className="v3-socials">
          {socials.map(({ name, at, href }, i) => {
            const row = <><span>0{i + 1}</span><b>{name}</b><i /></>;
            return (
              <li key={name}>
                {href
                  ? <a href={href} target="_blank" rel="noreferrer">{row}<small>{at}</small><Out /></a>
                  : <button onClick={() => copy(at)}>{row}<small aria-live="polite">{copied ? "Copied" : at}</small><svg viewBox="0 0 12 12" aria-hidden><path d={copied ? "M1.5 6.5 4.5 9.5 10.5 2.5" : "M4 4h7v7H4zM1 8V1h7"} /></svg></button>}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="v3-sign-off">
        <Dusk />
        <div className="v3-mark" ref={sign} role="img" aria-label="ThePushh"><Mark /></div>
        <p className="v3-older"><a href="/v1" aria-label="Version 1 of this site">v1</a><a href="/v2" aria-label="Version 2 of this site">v2</a></p>
      </div>
    </footer>
  );
}
