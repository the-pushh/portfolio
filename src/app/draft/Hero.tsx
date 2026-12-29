import Ink from "./Ink";
import Bitmap from "./Bitmap";
import { Fleuron, Logo } from "./Logo";

export default function Hero() {
  return (
    <header className="v3-hero" data-aside="Go on, mess up the hair.">
      <div className="v3-brand"><Logo /></div>
      <h1>
        <Ink forms>
          <span className="v3-line"><span>I make </span><span>heavy</span></span>
          <span className="v3-line"><span> things feel </span><em>light</em><Fleuron /></span>
        </Ink>
      </h1>
      <div className="v3-slot" />
      <Bitmap />
      <div className="v3-hello">
        <p>I&rsquo;m Pushkar.</p>
        <p>Product engineer in Bangalore. The interface, the system under it, and the AI in between.</p>
      </div>
      <a className="v3-down" href="#work">Work, 2022 to now</a>
    </header>
  );
}
