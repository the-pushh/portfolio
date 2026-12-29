import Ink from "./Ink";
import Halftone from "./Halftone";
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
  return (
    <header className="v3-hero" data-aside="Go on, mess up the hair.">
      <div className="v3-top"><Logo /><a href="#work">Work, 2022 to now</a></div>
      <div className="v3-slot" />
      <Halftone />
      <h1>
        <Ink forms><span>I make heavy </span><span>things feel <em>light</em><Fleuron /></span></Ink>
      </h1>
      <dl className="v3-credits">
        {CREDITS.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}
      </dl>
    </header>
  );
}
