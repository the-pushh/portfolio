"use client";

import { useEffect, useRef } from "react";

// The portrait is a drawing, not a photo: portrait.bin holds about 15,000 dots (skin, shirt, lenses)
// and 450 strokes (hair, frames), so every mark can move by itself.
// These numbers are the feel of it.
const REACH = 120; // px around the cursor that moves
const COMB = 0.5; // how far a mark is carried along with the cursor
const PUSH = 16; // px a mark is pushed away from it
const SWELL = 0.55; // how much fatter wet marks get
const DRY = 1.1; // seconds until it all settles
const WIND = 5; // px the loose ends of the hair drift
const DRAWN = 2600; // ms it takes to draw itself

// Where the figure sits inside its own drawing.
const LEFT = 200, RIGHT = 1245, TOP = 50, H = 1335, TRAIL = 14;

const MARK = `#version 300 es
in vec2 corner;
in vec4 a, b; // x, y, radius, place in the drawing order
uniform vec2 size;
uniform vec3 at; // left, top, scale
uniform float time, drawn, gone, under;
uniform vec4 drops[${TRAIL}]; // x, y, carried x, carried y
uniform float wet[${TRAIL}];
out vec2 p;
flat out vec2 from, to;
flat out vec2 radii;

vec3 place(vec4 m, bool alone) {
  vec2 q = at.xy + m.xy * at.z;
  float swell = 0., loose = alone ? 0. : smoothstep(290., 520., distance(m.xy, vec2(660., 340.)));
  q += loose * at.z * 2. * ${WIND.toFixed(1)} * vec2(sin(time * 1.1 + m.y * .008 + m.x * .003), .6 * cos(time * .9 + m.x * .007));
  vec2 start = q;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = start - drops[i].xy;
    float f = wet[i] * exp(-dot(d, d) / ${(REACH * REACH * 0.4).toFixed(1)});
    q += drops[i].zw * f + d / (length(d) + 12.) * f * ${PUSH.toFixed(1)};
    swell += f;
  }
  // Leaving the page, the picture comes apart from the bottom up.
  // Dots fall alone. Strokes follow a slow wave, so they bend and stay whole.
  float n = alone ? fract(sin(dot(m.xy, vec2(12.9898, 78.233))) * 43758.5453) : .5 + .25 * sin(m.x * .011 + m.y * .004) + .25 * sin(m.y * .013 - m.x * .005);
  float off = smoothstep(0., 1., gone * 1.7 - (1. - m.y / ${H}.) * .7);
  q += off * vec2(alone ? sin(n * 40.) * 90. : (n - .5) * 240., 60. + n * 260.);
  float grow = smoothstep(0., .22, drawn * 1.22 - m.w);
  return vec3(q, m.z * at.z * grow * (1. - off * .75) * (1. + ${SWELL} * min(swell, 1.)) + under * grow * (1. - off) * 9. * at.z);
}
void main() {
  bool single = a.xy == b.xy;
  vec3 s = place(a, single), e = place(b, single);
  vec2 along = e.xy - s.xy;
  float far = length(along), r = max(s.z, e.z) + 1.;
  along = far > .01 ? along / far : vec2(1., 0.);
  p = mix(s.xy, e.xy, step(0., corner.x)) + along * corner.x * r + vec2(-along.y, along.x) * corner.y * r;
  from = s.xy; to = e.xy; radii = vec2(s.z, e.z);
  if (r <= 1.) p = vec2(-99.);
  gl_Position = vec4(p / size * 2. - 1., 0., 1.);
  gl_Position.y *= -1.;
}`;
const FILL = `#version 300 es
precision highp float;
in vec2 p;
flat in vec2 from, to;
flat in vec2 radii;
uniform vec3 ink;
uniform float ratio;
out vec4 color;
void main() {
  vec2 d = to - from;
  float t = clamp(dot(p - from, d) / max(dot(d, d), .0001), 0., 1.), r = mix(radii.x, radii.y, t), thin = .5 / ratio;
  float a = clamp((max(r, thin) - distance(p, from + d * t)) * ratio + .5, 0., 1.) * min(1., r / thin);
  color = vec4(ink * a, a);
}`;
// 2 sets of rings, nudged apart. The slow bands are what the eye makes of the gap: that's the moiré.
const SHEET = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;
const RINGS = `#version 300 es
precision highp float;
uniform vec2 size, lean;
uniform vec3 at, ink;
uniform float ratio, drawn, gone, spread;
out vec4 color;
float rings(vec2 p, vec2 c, float gap) {
  float d = distance(p, c);
  return clamp((.42 - abs(fract(d / gap) - .5) * gap) * ratio + .5, 0., 1.);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio, c = at.xy + vec2(640., 430.) * at.z;
  float reach = spread * at.z, d = distance(p, c) / reach;
  float a = max(rings(p, c, 8.), rings(p, c + lean, 8.24)) * smoothstep(1., .45, d) * .34;
  a *= smoothstep(0., .2, drawn * 1.3 - d) * (1. - gone);
  color = vec4(ink * a, a);
}`;

function build(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  gl.bindAttribLocation(program, 0, "corner");
  gl.bindAttribLocation(program, 1, "a");
  gl.bindAttribLocation(program, 2, "b");
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "The portrait's shader didn't link");
  const seen = new Map<string, WebGLUniformLocation | null>();
  return { program, at: (name: string) => seen.get(name) ?? (seen.set(name, gl.getUniformLocation(program, name)), seen.get(name)!) };
}

/** Every mark becomes a line from a to b with a radius at each end. A dot is a line with no length. */
function unpack(raw: Uint16Array) {
  const dots = raw[0], strokes = raw[1], marks: number[] = [];
  let at = 2 + strokes;
  const read = () => { const mark = [raw[at] / 32, raw[at + 1] / 32, raw[at + 2] / 256]; at += 3; return mark; };
  for (let i = 0; i < dots; i++) {
    const [x, y, r] = read(), turn = 0.25 + 0.75 * Math.min(1, Math.hypot(x - 520, y - 420) / 900);
    marks.push(x, y, r, turn, x, y, r, turn);
  }
  for (let i = 0; i < strokes; i++) {
    const length = raw[2 + i], start = ((i * 0.618) % 1) * 0.55;
    let last = read();
    for (let k = 1; k < length; k++) {
      const next = read(), step = 0.45 / length;
      marks.push(...last, start + (k - 1) * step, ...next, start + k * step);
      last = next;
    }
  }
  return new Float32Array(marks);
}

export default function Portrait() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const sheet = canvas.current!, gl = sheet.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), { signal } = stop;
    type Drop = { x: number; y: number; dx: number; dy: number; born: number };
    let trail: Drop[] = [], lean = { x: 5, y: 2 }, aim = { ...lean }, last: { x: number; y: number; t: number } | null = null;
    let frame = 0, count = 0, began = 0, before = 0, visible = true, w = 0, h = 0, full = 0, ratio = 1;

    const marks = build(gl, MARK, FILL), rings = build(gl, SHEET, RINGS);
    const css = getComputedStyle(sheet), rgb = (name: string) => css.getPropertyValue(name).trim().match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16) / 255) as [number, number, number];
    let ink = rgb("--ink"), paper = rgb("--paper");
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const draw = (now: number) => {
      frame = 0;
      if (!count || !w) return;
      const drawn = calm ? 1 : Math.min(1, (now - began) / DRAWN), ease = 1 - Math.pow(1 - drawn, 1.6);
      const gone = calm ? 0 : Math.min(1, Math.max(0, (scrollY / h - 0.12) / 0.8)), dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      lean.x += (aim.x - lean.x) * (1 - Math.exp(-dt * 3));
      lean.y += (aim.y - lean.y) * (1 - Math.exp(-dt * 3));
      trail = trail.filter((drop) => now - drop.born < DRY * 1000);
      const drops = new Float32Array(TRAIL * 4), wet = new Float32Array(TRAIL);
      trail.forEach((drop, i) => {
        const age = (now - drop.born) / 1000 / DRY;
        drops.set([drop.x, drop.y, drop.dx * COMB, drop.dy * COMB], i * 4);
        wet[i] = Math.min(1, age * 8) * (1 - age) * (1 - age);
      });
      // On a wide page the figure stands on the right. On a phone it fills the bottom.
      const wide = w > 720, scale = wide ? Math.min((h * 0.9) / (H - TOP), (w * 0.47) / (RIGHT - LEFT)) : Math.min((w * 0.94) / (RIGHT - LEFT), (h * 0.53) / (H - TOP));
      const left = wide ? w * 0.965 - RIGHT * scale : w / 2 - ((LEFT + RIGHT) / 2) * scale, top = (wide ? (h - (H - TOP) * scale) / 2 : h * 0.98 - (H - TOP) * scale) - TOP * scale;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(rings.program);
      gl.uniform2f(rings.at("size"), w, full);
      gl.uniform3f(rings.at("at"), left, top, scale);
      gl.uniform3f(rings.at("ink"), ...ink);
      gl.uniform2f(rings.at("lean"), lean.x, lean.y);
      gl.uniform1f(rings.at("ratio"), ratio);
      gl.uniform1f(rings.at("drawn"), ease);
      gl.uniform1f(rings.at("gone"), gone);
      gl.uniform1f(rings.at("spread"), wide ? 1050 : 760);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.useProgram(marks.program);
      gl.uniform2f(marks.at("size"), w, full);
      gl.uniform3f(marks.at("at"), left, top, scale);
      gl.uniform1f(marks.at("ratio"), ratio);
      gl.uniform1f(marks.at("time"), calm ? 0 : now / 1000);
      gl.uniform1f(marks.at("drawn"), ease);
      gl.uniform1f(marks.at("gone"), gone);
      gl.uniform4fv(marks.at("drops"), drops);
      gl.uniform1fv(marks.at("wet"), wet);
      // First the paper the figure is printed on, so the rings stay behind it. Then the ink.
      for (const [under, color] of [[1, paper], [0, ink]] as const) {
        gl.uniform1f(marks.at("under"), under);
        gl.uniform3f(marks.at("ink"), ...color);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      }
      if (visible && !calm) frame = requestAnimationFrame(draw);
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };

    addEventListener("v3-palette", () => { ink = rgb("--ink"); paper = rgb("--paper"); wake(); }, { signal });

    const resized = new ResizeObserver(() => {
      w = sheet.clientWidth;
      // The canvas hangs below the hero, so falling dots drift into the next section.
      h = sheet.parentElement!.clientHeight;
      full = sheet.clientHeight;
      ratio = Math.min(2, devicePixelRatio || 1);
      sheet.width = w * ratio;
      sheet.height = full * ratio;
      gl.viewport(0, 0, sheet.width, sheet.height);
      wake();
    });
    resized.observe(sheet);
    const watched = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
    watched.observe(sheet);

    fetch("/draft/portrait.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`portrait.bin: ${r.status}`); return r.arrayBuffer(); }).then((raw) => {
      const data = unpack(new Uint16Array(raw));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const i of [1, 2]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16);
        gl.vertexAttribDivisor(i, 1);
      }
      count = data.length / 8;
      began = before = performance.now();
      wake();
    }).catch((error) => { if (!signal.aborted) console.error(error); });

    if (!calm) {
      addEventListener("pointermove", (e) => {
        if (!visible) return;
        const box = sheet.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top, t = performance.now();
        aim = { x: (x / w - 0.5) * 22, y: (y / h - 0.5) * 16 };
        if (!last || t - last.t > 200) { last = { x, y, t }; return; }
        const dx = x - last.x, dy = y - last.y, far = Math.hypot(dx, dy);
        if (far < 16) return;
        const most = Math.min(1, 70 / far);
        trail = [...trail, { x, y, dx: dx * most, dy: dy * most, born: t }].slice(-TRAIL);
        last = { x, y, t };
      }, { passive: true, signal });
    }
    return () => {
      stop.abort();
      resized.disconnect();
      watched.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas className="v3-portrait" ref={canvas} role="img" aria-label="Ink portrait of Pushkar looking up and away, in hexagonal sunglasses, a woven shirt and a pendant" />;
}
