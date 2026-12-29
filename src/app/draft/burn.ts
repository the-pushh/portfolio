import { bezier } from "./ease";

// Switching versions burns the page: it catches at the switch and eats outward until the other version is all there is.
// The browser keeps a picture of the old page and shows the new one through a hole. Each frame only works out a small
// grid of blocks: which ones have burned (the hole), and which are burning now (a canvas with 1 pixel per block).
const BLOCK = 8; // px. Bigger is coarser and cheaper.
const TIME = 2400; // ms to eat the whole page
const EDGE = 0.1; // how wide the fire is, as a share of the way across
const pace = bezier(0.5, 0.05, 0.45, 1); // catches slowly, runs, then dies down
const SCORCH = 0.8, EMBERS = 2; // the fire's first and last trace, counted in edges
const RAGGED = 0.24; // how uneven it burns
const FIRE = [[24, 6, 48], [69, 13, 158], [140, 56, 245], [255, 117, 51], [255, 240, 219]]; // the purple version's 5 inks
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

/** When each block catches fire, from 0 to 1: how far it is from the switch, plus some luck. */
function fuse(columns: number, rows: number, x: number, y: number) {
  const luck = (size: number) => {
    const wide = Math.ceil(columns / size) + 2, dice = Float32Array.from({ length: wide * (Math.ceil(rows / size) + 2) }, Math.random);
    const ease = (t: number) => t * t * (3 - 2 * t);
    return (c: number, r: number) => {
      const i = Math.floor(c / size), j = Math.floor(r / size), u = ease(c / size - i), v = ease(r / size - j), k = j * wide + i;
      return (dice[k] * (1 - u) + dice[k + 1] * u) * (1 - v) + (dice[k + wide] * (1 - u) + dice[k + wide + 1] * u) * v;
    };
  };
  const big = luck(18), small = luck(5), far = Math.max(...[0, columns].flatMap((c) => [0, rows].map((r) => Math.hypot(c - x, r - y))));
  const at = new Float32Array(columns * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    const near = Math.hypot(c - x, r - y) / far;
    // Right at the switch there's no luck, so it always starts there.
    at[r * columns + c] = near * (1 - RAGGED) + (big(c, r) * 0.65 + small(c, r) * 0.35) * RAGGED * Math.min(1, near * 6);
  }
  return at;
}

let burning = false;

/** Runs `change` (which has to finish the switch before it returns) behind a fire that starts at `from`. */
export function burn(from: Element, change: () => void) {
  if (burning) return;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  burning = true;
  const box = from.getBoundingClientRect(), columns = Math.ceil(innerWidth / BLOCK), rows = Math.ceil(innerHeight / BLOCK);
  const at = fuse(columns, rows, (box.left + box.width / 2) / BLOCK, (box.top + box.height / 2) / BLOCK);
  const canvas = document.createElement("canvas"), hole = document.createElement("style");
  canvas.width = columns;
  canvas.height = rows;
  canvas.className = "v3-fire";
  canvas.style.width = `${columns * BLOCK}px`;
  canvas.style.height = `${rows * BLOCK}px`;
  const pen = canvas.getContext("2d")!, picture = pen.createImageData(columns, rows), dots = new Uint32Array(picture.data.buffer);
  const inks = FIRE.map(([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0);
  const open = (path: string) => { hole.textContent = `::view-transition-new(root) { clip-path: path("${path || "M0 0"}"); }`; };
  open("");
  document.head.append(hole);

  let frame = 0;
  const end = () => { cancelAnimationFrame(frame); canvas.remove(); hole.remove(); burning = false; };
  const passing = document.startViewTransition(() => { change(); document.body.append(canvas); });
  passing.finished.then(end, end);
  passing.ready.then(() => {
    // On phones the browser's picture of the page can also cover the strip behind the address bar.
    const tall = parseFloat(getComputedStyle(document.documentElement, "::view-transition-new(root)").height), above = tall > innerHeight + 1 ? tall - innerHeight : 0;
    // The browser ends the switch when nothing is animating, so this keeps it open for as long as the fire burns.
    document.documentElement.animate({ opacity: [1, 1] }, { duration: TIME + 60, pseudoElement: "::view-transition-new(root)" });
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / TIME)), front = pace(t) * (1 + EDGE * (EMBERS + SCORCH)) - EDGE * SCORCH;
      let path = "";
      for (let r = 0; r < rows; r++) {
        let run = -1;
        for (let c = 0; c <= columns; c++) {
          const i = r * columns + c, past = c < columns ? (front - at[i]) / EDGE : -1; // 0 as the fire arrives, 1 once it's gone
          if (past > 0.5) { if (run < 0) run = c; }
          else if (run >= 0) { path += `M${run * BLOCK} ${r * BLOCK + above}h${(c - run) * BLOCK}v${BLOCK}h${(run - c) * BLOCK}z`; run = -1; }
          if (c === columns) break;
          const grain = BAYER[(r & 3) * 4 + (c & 3)];
          // Scorched first, then hotter and hotter, then embers going out over the new page.
          dots[i] = past < -SCORCH || past > EMBERS ? 0
            : past < 0 ? (1 + past / SCORCH > grain ? inks[0] : 0)
            : past < 1 ? inks[Math.min(4, Math.floor(past * 4 + grain))]
            : (EMBERS - past) / (EMBERS - 1) * 0.8 > grain ? inks[3] : 0;
        }
      }
      open(path);
      pen.putImageData(picture, 0, 0);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(start);
  }).catch(() => { /* The browser skipped the fire. The switch itself is done. */ });
}
