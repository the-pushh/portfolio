import type { CSSProperties } from "react";

// Traced from the ThePushh logo files. The flower is cut out of its letter so it can open on its own.
const LETTERS: [number, string][] = [
  [0, "M139 312L162 194H360Q419 194 505 179V341C518 318 548 297 583 297C622 297 643 320 643 362V481Q643 520 676 531H542Q569 525 569 492V375C569 342 559 327 538 327C519 327 505 343 505 367V490Q505 524 531 531H402Q435 523 435 484V279C435 229 406 205 352 202V449Q352 516 397 531H217Q264 517 264 449V203Q190 217 139 312Z"],
  [0, "M873 395H721C726 451 758 482 805 482Q848 482 872 447C857 503 814 538 760 538C698 538 653 488 653 422C653 352 702 297 765 297C827 297 871 334 873 395ZM721 387H795C796 344 785 305 759 305C735 305 718 340 721 387Z"],
  [0, "M848 194H1003C1081 194 1128 231 1128 291C1128 353 1075 395 1018 395Q982 395 965 373Q976 380 987 380C1021 380 1042 339 1042 288C1042 239 1017 202 988 202Q961 202 961 242V460Q961 519 1007 531H848Q887 521 887 475V249Q887 205 848 194Z"],
  [9, "M1123 326L1208 299V461C1208 491 1215 506 1236 506C1257 506 1272 488 1272 458V356Q1272 323 1249 323L1346 297V487Q1346 512 1360 517L1272 541V486C1259 518 1232 538 1196 538C1156 538 1133 513 1133 467V362Q1133 332 1123 326Z"],
  [13, "M1364 521V439C1389 499 1417 531 1447 531C1465 531 1478 520 1478 501C1478 443 1360 456 1360 370C1360 326 1396 297 1450 297Q1488 297 1525 313V386C1500 332 1475 304 1446 304C1427 304 1416 316 1416 333C1416 393 1537 378 1537 462C1537 509 1500 538 1444 538Q1405 538 1364 521Z"],
  [16, "M1511 209L1618 179V345C1630 320 1662 297 1695 297C1733 297 1756 322 1756 365V359Q1756 381 1769 381Q1781 381 1781 359V273Q1781 220 1746 209L1852 179V345C1865 320 1896 297 1930 297C1970 297 1998 321 1998 365V477Q1998 521 2038 531H1655Q1682 526 1682 492V375C1682 346 1674 330 1653 330C1632 330 1618 346 1618 374V490Q1618 524 1644 531H1514Q1546 523 1546 484V273Q1546 220 1511 209ZM1852 374V487Q1852 522 1885 522Q1919 522 1919 487V375C1919 346 1910 330 1889 330C1868 330 1852 346 1852 374Z"],
];
const FLOWER = "M1768 437.14C1776.3 427.06 1775.71 408.08 1789.35 396.22C1804.17 383.18 1827.3 392.07 1827.3 412.23C1827.3 431.8 1810.7 435.95 1796.46 440.11Q1785.79 443.07 1779.86 449ZM1779.86 449C1789.94 457.3 1808.92 456.71 1820.78 470.35C1833.82 485.17 1824.93 508.3 1804.77 508.3C1785.2 508.3 1781.05 491.7 1776.89 477.46Q1773.93 466.79 1768 460.86ZM1768 460.86C1759.7 470.94 1760.29 489.92 1746.65 501.78C1731.83 514.82 1708.7 505.93 1708.7 485.77C1708.7 466.2 1725.3 462.05 1739.54 457.89Q1750.21 454.93 1756.14 449ZM1756.14 449C1746.06 440.7 1727.08 441.29 1715.22 427.65C1702.18 412.83 1711.07 389.7 1731.23 389.7C1750.8 389.7 1754.95 406.3 1759.11 420.54Q1762.07 431.21 1768 437.14Z";
const PETAL = "M0-20C14-37 13-69 36-89C61-111 100-96 100-62C100-29 72-22 48-15Q30-10 20 0Z";

// On hover each petal ducks into the middle and pops back, one after the other. `corner` is where it's attached.
const petal = (i: number, corner: string) => ({ "--petal": i, transformOrigin: corner }) as CSSProperties;
const CORNERS = ["0% 100%", "0% 0%", "100% 0%", "100% 100%"];
const PETALS = FLOWER.match(/M[^Z]+Z/g)!.map((d, i) => <path key={d} className="v3-petal" style={petal(i, CORNERS[i])} d={d} />);

/** The wordmark, in whatever color the text around it has. */
export function Logo() {
  return (
    <svg className="v3-logo" viewBox="139 179 1915 362" role="img" aria-label="ThePushh" fill="currentColor">
      {LETTERS.map(([x, d]) => <path key={d} transform={`translate(${x} 0)`} fillRule="evenodd" d={d} />)}
      <g transform="translate(16 0)"><g className="v3-bloom" fill="var(--paper)">{PETALS}</g></g>
    </svg>
  );
}

const LEFT = [139, 653, 848, 1132, 1373]; // where the letters before the hh start
const BOX = { viewBox: "139 179 1915 362", "aria-hidden": true } as const;

/** The wordmark in loose pieces, so it can move: 5 letters, the flower, and the hh the flower is cut out of. */
export function Mark() {
  return (
    <>
      <span className="v3-letters">
        {LETTERS.slice(0, 5).map(([x, d], i) => (
          // How far each letter goes to hide behind the hh, as a share of the whole width.
          <svg key={d} {...BOX} style={{ "--far": `${((1590 - LEFT[i]) / 1915) * 100}%` } as CSSProperties}><path transform={`translate(${x} 0)`} fillRule="evenodd" d={d} /></svg>
        ))}
      </span>
      <svg className="v3-seed" {...BOX}><g transform="translate(16 0)">{PETALS}</g></svg>
      <span className="v3-hh">
        <svg {...BOX}><path transform={`translate(${LETTERS[5][0]} 0)`} fillRule="evenodd" d={LETTERS[5][1]} /></svg>
        <svg className="v3-seed v3-cut" {...BOX}><g transform="translate(16 0)">{PETALS}</g></svg>
      </span>
    </>
  );
}

/** The flower alone. Printers call it a fleuron, and use it to end a sentence. */
export function Fleuron() {
  return (
    <svg className="v3-fleuron" viewBox="-101 -101 202 202" aria-hidden fill="currentColor">
      <g className="v3-bloom">{[0, 90, 180, 270].map((turn, i) => <g key={turn} transform={`rotate(${turn})`}><path className="v3-petal" style={petal(i, "0% 100%")} d={PETAL} /></g>)}</g>
    </svg>
  );
}
