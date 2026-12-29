import Ink from "./Ink";
import Bitmap from "./Bitmap";

// The sentence does what it says: "heavy" sinks through the bottom of the page and "light" drifts off the top.
export default function Hero() {
  return (
    <header className="v3-hero" data-aside="Go on, mess up the hair.">
      <h1 aria-label="I make heavy things feel light.">
        <span className="v3-make">I make </span>
        <span className="v3-heavy"><Ink>heavy</Ink></span>
        <span className="v3-feel"> things feel </span>
        <em className="v3-light">light.</em>
      </h1>
      <Bitmap />
      <p className="v3-brand">The<em>Pushh</em></p>
      <div className="v3-hello">
        <p>I&rsquo;m Pushkar.</p>
        <p>Product engineer in Bangalore. The interface, the system under it, and the AI in between.</p>
      </div>
    </header>
  );
}
