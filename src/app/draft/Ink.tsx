"use client";

import { useEffect, useRef, type ReactNode } from "react";

// How the ink behaves. These 5 numbers are the whole feel.
const REACH = 62; // px around the cursor that goes wet
const SPREAD = 0.12; // how far the ink runs, as a share of the font size
const SWELL = 0.24; // how much fatter the strokes get
const DRY = 0.95; // seconds for the trail to set again
const FORM = 1900; // ms for a headline to form when the page opens

const TRAIL = 24, PAD = 48;

const VERTEX = `#version 300 es
in vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 color;
uniform sampler2D text;
uniform vec2 size;
uniform float ratio, spread, time, birth;
uniform vec3 ink, drops[${TRAIL}];

float noise(vec2 p) {
  return sin(p.x * 1.7 + time * 1.3 + sin(p.y * 1.3 - time)) * .5 + sin(p.y * 1.9 - time * 1.1 + sin(p.x * 1.1 + time * .7)) * .5;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  float dry = 1.;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = (p - drops[i].xy) / ${REACH.toFixed(1)};
    dry *= 1. - drops[i].z * exp(-dot(d, d) * 2.2);
  }
  float raw = clamp(birth * 1.5 - p.x / size.x * .5, 0., 1.), wet = max(1. - dry, raw), a = textureLod(text, p / size, 0.).a;
  if (wet > .01) {
    // Blur the letters, then cut the blur back to a hard edge: corners melt and close strokes join.
    vec2 q = p + vec2(noise(p * .045), noise(p.yx * .045 + 9.)) * wet * spread * .32;
    float r = spread * wet, level = max(0., log2(r * ratio * .4)), sum = 0., all = 0.;
    for (int i = 0; i < 40; i++) {
      float n = (float(i) + .5) / 40., turn = float(i) * 2.39996;
      float w = exp(-n * 2.);
      sum += w * textureLod(text, (q + vec2(cos(turn), sin(turn)) * sqrt(n) * r * 1.6) / size, level).a;
      all += w;
    }
    // Hairlines would drown in the blur, so a tighter reading of the letters is added back.
    float body = sum / all + .45 * wet * textureLod(text, q / size, level).a;
    float edge = .5 - ${SWELL.toFixed(2)} * wet + raw * raw * .85, soft = mix(.5, .035, smoothstep(0., .35, wet));
    a = mix(a, smoothstep(edge - soft, edge + soft, body), smoothstep(.01, .12, wet));
  }
  color = vec4(ink * a, a);
}`;

function start(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "at");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  return { gl, where: (name: string) => gl.getUniformLocation(program, name) };
}

/** Copies the text exactly where the browser laid it out, letter by letter. */
function trace(host: HTMLElement, width: number, height: number, ratio: number) {
  const sheet = document.createElement("canvas"), box = host.getBoundingClientRect();
  sheet.width = width * ratio;
  sheet.height = height * ratio;
  const g = sheet.getContext("2d")!, range = document.createRange();
  g.scale(ratio, ratio);
  const walk = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const letters = node.textContent!, style = getComputedStyle(node.parentElement!);
    g.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const rise = g.measureText("H").fontBoundingBoxAscent;
    for (let i = 0; i < letters.length; i++) {
      if (!letters[i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const spot = range.getBoundingClientRect();
      g.fillText(letters[i], spot.left - box.left + PAD, spot.top - box.top + PAD + rise);
    }
  }
  return sheet;
}

/** Text that turns to wet ink under the cursor and dries back into type. It stays real text underneath. With `forms`, it also pools into letters when the page opens. */
export default function Ink({ children, forms }: { children: ReactNode; forms?: boolean }) {
  const host = useRef<HTMLSpanElement>(null), canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = host.current!, sheet = canvas.current!;
    type Drop = { x: number; y: number; born: number };
    let press: ReturnType<typeof start> | undefined, trail: Drop[] = [], head = { x: 0, y: 0, wet: 0, on: false };
    let frame = 0, before = 0, width = 0, height = 0, traced = "", began = 0, ended = false;

    const prepare = () => {
      press ??= start(sheet);
      if (!press) return false;
      const ratio = Math.min(2, devicePixelRatio || 1, Math.max(1, Math.sqrt(1.5e6 / (el.offsetWidth * el.offsetHeight)))), style = getComputedStyle(el), now = [el.offsetWidth, el.offsetHeight, ratio, style.fontSize, style.color].join();
      if (now === traced) return true;
      traced = now;
      const { gl, where } = press;
      width = el.offsetWidth + PAD * 2;
      height = el.offsetHeight + PAD * 2;
      sheet.width = width * ratio;
      sheet.height = height * ratio;
      gl.viewport(0, 0, sheet.width, sheet.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, trace(el, width, height, ratio));
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform2f(where("size"), width, height);
      gl.uniform1f(where("ratio"), ratio);
      gl.uniform1f(where("spread"), Math.min(26, parseFloat(style.fontSize) * SPREAD));
      const [r, g, b] = getComputedStyle(el.parentElement!).color.match(/[\d.]+/g)!.map((n) => Number(n) / 255);
      gl.uniform3f(where("ink"), r, g, b);
      return true;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - before) / 1000), { gl, where } = press!;
      before = now;
      head.wet += ((head.on ? 1 : 0) - head.wet) * (1 - Math.exp(-dt * (head.on ? 10 : 4)));
      trail = trail.filter((drop) => now - drop.born < DRY * 1000);
      const drops = new Float32Array(TRAIL * 3);
      drops.set([head.x, head.y, head.wet * 0.95]);
      trail.forEach((drop, i) => {
        const age = (now - drop.born) / 1000 / DRY;
        drops.set([drop.x, drop.y, Math.min(1, age * 9) * (1 - age) * (1 - age) * 0.6], (i + 1) * 3);
      });
      const birth = began ? Math.max(0, 1 - (now - began) / FORM) : 0;
      if (began && !birth) { began = 0; el.classList.remove("forms"); }
      const wet = birth > 0 || trail.length > 0 || head.wet > 0.01;
      gl.uniform3fv(where("drops"), drops);
      gl.uniform1f(where("time"), now / 1000);
      gl.uniform1f(where("birth"), birth);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      el.classList.toggle("wet", wet);
      frame = wet ? requestAnimationFrame(tick) : 0;
    };

    const point = (e: PointerEvent) => {
      const box = el.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      const near = x > -PAD && y > -PAD && x < box.width + PAD && y < box.height + PAD && el.checkVisibility({ visibilityProperty: true });
      if (!near) { head.on = false; return; }
      if (!prepare()) return;
      const last = trail[trail.length - 1], next = { x: x + PAD, y: y + PAD, born: performance.now() };
      if (!last || Math.hypot(last.x - next.x, last.y - next.y) > REACH * 0.3) trail = [...trail, next].slice(1 - TRAIL);
      head = { ...head, x: next.x, y: next.y, on: true };
      if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); }
    };
    const leave = () => { head.on = false; };
    const lift = (e: PointerEvent) => { if (e.pointerType !== "mouse") leave(); };

    if (forms) document.fonts.ready.then(() => {
      if (ended || !prepare()) return;
      began = before = performance.now();
      if (!frame) frame = requestAnimationFrame(tick);
    });

    addEventListener("pointermove", point, { passive: true });
    addEventListener("pointerdown", point, { passive: true });
    addEventListener("pointerup", lift);
    addEventListener("pointercancel", leave);
    addEventListener("scroll", leave, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      ended = true;
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", point);
      removeEventListener("pointerdown", point);
      removeEventListener("pointerup", lift);
      removeEventListener("pointercancel", leave);
      removeEventListener("scroll", leave);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [forms]);

  return (
    <span className={forms ? "v3-ink forms" : "v3-ink"} ref={host}>
      {children}
      <canvas ref={canvas} aria-hidden style={{ inset: -PAD, width: `calc(100% + ${PAD * 2}px)`, height: `calc(100% + ${PAD * 2}px)` }} />
    </span>
  );
}
