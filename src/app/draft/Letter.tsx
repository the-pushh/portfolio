import Ink from "./Ink";
import Still from "./Still";
import { letter, shelf } from "./letter";

export default function Letter() {
  return (
    <section className="v3-letter" id="letter" data-aside="He wrote this himself. I sat on the draft.">
      <figure className="v3-still">
        <Still />
        <figcaption>Me, holding still for once.</figcaption>
      </figure>
      <div className="v3-words">
        <h2><Ink>Dear you,</Ink></h2>
        {letter.map((text) => <p key={text}>{text}</p>)}
        <p className="v3-sign">Pushkar</p>
      </div>
      <dl className="v3-shelf">
        {shelf.map(({ label, items }) => (
          <div key={label}>
            <dt>{label}</dt>
            {items.map(({ title, by }) => <dd key={title}>{title}<small>{by}</small></dd>)}
          </div>
        ))}
      </dl>
    </section>
  );
}
