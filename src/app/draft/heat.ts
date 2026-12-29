// The heat the cursor leaves on the portrait. A coarse grid of blocks, each with how hot it is and which way it was pushed.
// The numbers are worked out here, for a few thousand blocks, and the shader only reads them.
export const BLOCK = 10; // px
const RADIUS = 46; // px around the cursor
const COOL = 3.4, STILL = 5; // how fast the heat and the push die down, per second

export class Heat {
  columns = 1;
  rows = 1;
  pixels = new Uint8Array(4); // for the shader: push x, push y, heat
  warm = false;
  private now = new Float32Array(3);
  private next = new Float32Array(3);

  resize(width: number, height: number) {
    this.columns = Math.max(1, Math.ceil(width / BLOCK));
    this.rows = Math.max(1, Math.ceil(height / BLOCK));
    const count = this.columns * this.rows;
    this.now = new Float32Array(count * 3);
    this.next = new Float32Array(count * 3);
    this.pixels = new Uint8Array(count * 4);
    this.warm = false;
    this.write();
  }

  /** The cursor went from one point to another. Fast strokes burn hotter and push harder. */
  stroke(x0: number, y0: number, x1: number, y1: number) {
    const far = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(far / (BLOCK * 1.5))), reach = Math.ceil((RADIUS * 1.8) / BLOCK);
    const power = Math.min(1, 0.25 + far / 45), px = (x1 - x0) / Math.max(far, 34), py = (y1 - y0) / Math.max(far, 34);
    for (let s = 1; s <= steps; s++) {
      const x = (x0 + ((x1 - x0) * s) / steps) / BLOCK, y = (y0 + ((y1 - y0) * s) / steps) / BLOCK;
      for (let r = Math.max(0, Math.floor(y - reach)); r <= Math.min(this.rows - 1, y + reach); r++) {
        for (let c = Math.max(0, Math.floor(x - reach)); c <= Math.min(this.columns - 1, x + reach); c++) {
          const i = (r * this.columns + c) * 3, d = (((c + 0.5 - x) ** 2 + (r + 0.5 - y) ** 2) * BLOCK * BLOCK) / (RADIUS * RADIUS), f = Math.exp(-d * 1.6) * power;
          this.now[i] += (px - this.now[i]) * f * 0.7;
          this.now[i + 1] += (py - this.now[i + 1]) * f * 0.7;
          this.now[i + 2] = Math.max(this.now[i + 2], Math.min(1.15, this.now[i + 2] + f * 0.5));
        }
      }
    }
    this.warm = true;
  }

  /** The heat drifts the way it was pushed, and cools. */
  step(dt: number) {
    if (!this.warm) return;
    const { columns, rows, now, next } = this, drift = dt * 26, cool = Math.exp(-dt * COOL), still = Math.exp(-dt * STILL);
    let most = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      const i = (r * columns + c) * 3;
      const x = Math.min(columns - 1.001, Math.max(0, c - now[i] * drift)), y = Math.min(rows - 1.001, Math.max(0, r - now[i + 1] * drift));
      const cx = Math.floor(x), cy = Math.floor(y), u = x - cx, v = y - cy, a = (cy * columns + cx) * 3, b = a + (cx + 1 < columns ? 3 : 0), down = cy + 1 < rows ? columns * 3 : 0;
      for (let k = 0; k < 3; k++) {
        const value = (now[a + k] * (1 - u) + now[b + k] * u) * (1 - v) + (now[a + down + k] * (1 - u) + now[b + down + k] * u) * v;
        next[i + k] = value * (k < 2 ? still : cool);
      }
      most = Math.max(most, next[i + 2]);
    }
    this.now = next;
    this.next = now;
    if (most < 0.012) { this.warm = false; this.now.fill(0); }
    this.write();
  }

  private write() {
    for (let i = 0, j = 0; i < this.now.length; i += 3, j += 4) {
      this.pixels[j] = Math.max(0, Math.min(255, 128 + this.now[i] * 127));
      this.pixels[j + 1] = Math.max(0, Math.min(255, 128 + this.now[i + 1] * 127));
      this.pixels[j + 2] = Math.min(255, this.now[i + 2] * 220);
    }
  }
}
