import Ink from "./Ink";
import Contents from "./Contents";
import Portrait from "./Portrait";

export default function Hero() {
  return (
    <header className="v3-hero" data-aside="Go on, mess up the hair.">
      <Portrait />
      <p className="v3-brand">The<em>Pushh</em></p>
      <div className="v3-hello">
        <p>I&rsquo;m Pushkar.</p>
        <h1><Ink forms>I make heavy things feel <em>light.</em></Ink></h1>
        <p>Product engineer in Bangalore. The interface, the system under it, and the AI in between.</p>
      </div>
      <Contents />
    </header>
  );
}
