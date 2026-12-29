const LENSES = ["M10.3 17 H21.8 L21.2 25 Q20.8 27.6 18.2 27.6 H14 Q11.5 27.6 11 25 Z", "M26.2 17 H37.7 L37 25 Q36.5 27.6 34 27.6 H29.8 Q27.2 27.6 26.8 25 Z"];

/** Lenon the cat, in Pushkar's glasses. He looks over them when he has something to say. */
export default function Lenon({ talking }: { talking: boolean }) {
  return (
    <svg className={talking ? "v3-lenon talking" : "v3-lenon"} viewBox="0 0 48 48" aria-hidden strokeLinecap="round" strokeLinejoin="round">
      <g fill="none" stroke="var(--ink)" strokeWidth="1.2"><path d="M5 30 L-2 28.5 M5.5 33.5 L-1 35 M43 30 L50 28.5 M42.5 33.5 L49 35" /></g>
      <path d="M8.6 4.8 C9.4 3 11.4 3.1 12.5 4.6 L17.4 11.3 C21.5 10.1 26.5 10.1 30.6 11.3 L35.5 4.6 C36.6 3.1 38.6 3 39.4 4.8 C41.3 10 41.6 17 42 24 C42.6 35.5 34.5 43 24 43 C13.5 43 5.4 35.5 6 24 C6.4 17 6.7 10 8.6 4.8 Z" fill="var(--ink)" stroke="var(--paper)" strokeWidth="3.5" paintOrder="stroke" />
      <g fill="var(--paper)">
        <path d="M11.5 23 Q16.5 16.5 21.2 23 Q16.5 27.5 11.5 23 Z M26.8 23 Q31.5 16.5 36.5 23 Q31.5 27.5 26.8 23 Z" />
        <path d="M22.3 31.5 H25.7 L24 33.6 Z" />
      </g>
      <path d="M24 33.6 V35 M24 35 Q21.8 37.8 19 36.2 M24 35 Q26.2 37.8 29 36.2" fill="none" stroke="var(--paper)" strokeWidth="1.2" />
      <g fill="var(--ink)"><ellipse cx="16.5" cy="22.3" rx="1.1" ry="2.9" /><ellipse cx="31.5" cy="22.3" rx="1.1" ry="2.9" /></g>
      <g className="v3-shades" stroke="var(--paper)" strokeWidth="1.5">
        <path d="M21.8 20.5 Q24 18.6 26.2 20.5 M10.5 19.5 L6.8 18 M37.5 19.5 L41.2 18" fill="none" />
        {LENSES.map((d) => <path key={d} d={d} fill="var(--ink)" />)}
        <path d="M13.6 23.5 L17 19.4 M29.4 23.5 L32.8 19.4" fill="none" strokeWidth="1" />
      </g>
    </svg>
  );
}
