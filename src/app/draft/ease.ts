/** The same curve as cubic-bezier(x1, y1, x2, y2) in CSS. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const along = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    let low = 0, high = 1;
    for (let i = 0; i < 18; i++) { const t = (low + high) / 2; if (along(x1, x2, t) < x) low = t; else high = t; }
    return along(y1, y2, (low + high) / 2);
  };
}
