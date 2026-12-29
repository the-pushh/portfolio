import Ink from "./Ink";
import { letter, shelf } from "./letter";

export default function Letter() {
  return (
    <section className="v3-letter" id="letter" data-aside="He wrote this himself. I sat on the draft.">
      <h2><Ink>Dear you,</Ink></h2>
      <div className="v3-words">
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
