"use client";

import { useEffect, useRef } from "react";

// The portrait is a bitmap: every dot is 1 flat ink, chosen by comparing the photo with blue noise. The dots are so
// fine that it reads as continuous tone. Left of the face the photo is dragged sideways, like the wind took it.
// "print" is navy on paper, in a band. "liquid" fills the page with 5 inks, from near black to violet, orange and cream.
export type Look = "print" | "liquid";
const W = 1422, TOP = 250, H = 1926; // the part of the photo that face.bin holds, in photo pixels
const COLUMNS = 548, ROWS = 646, NOISE = 128, TRAIL = 14; // what face.bin holds: noise, then the tone, then the figure's outline at half size
const MIDDLE = 1005; // the height of the photo that stays in the middle of the band
const REST = { print: 0.41, liquid: 0.52 }; // where the drag starts once it settles, as a share of the photo's width
const REACH = 80; // px around the cursor that smears
const DRY = 1.3; // seconds until it settles
const DRAWN = 2600; // ms it takes to come into focus

const SHEET = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;
const PRINT = `#version 300 es
precision highp float;
uniform vec2 size, dim, band; // band: top, height. dim: where the light falls off under the words
uniform vec3 at, ink; // at: left, top, scale
uniform float ratio, cell, drag, turn, faint, liquid;
uniform vec4 drops[${TRAIL}];
uniform float wet[${TRAIL}];
uniform sampler2D tone, figure, noise;
out vec4 color;

// How much light the figure gives off: 0 is the dark behind it.
float light(vec2 m) {
  vec2 uv = vec2(m.x / ${W}., (m.y - ${TOP}.) / ${H - TOP}.);
  float there = texture(figure, uv).r * step(0., uv.y);
  float dark = texture(tone, uv).r;
  return liquid > .5 ? (1. - dark) * there : 1. - mix(.05, dark, there);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  ivec2 c = ivec2(floor(p * ratio / cell));
  p = (vec2(c) + .5) * cell / ratio;
  float grain = texelFetch(noise, c & ${NOISE - 1}, 0).r;
  vec2 q = p, g = p;
  float swell = 0.;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = p - drops[i].xy;
    float f = wet[i] * exp(-dot(d, d) / ${(REACH * REACH * 0.4).toFixed(1)});
    q -= drops[i].zw * f;
    g -= drops[i].zw * wet[i] * .5 * exp(-dot(d, d) / 26000.);
    swell += f;
  }
  if (p.y >= band.x && p.y < band.x + band.y) {
    // Past the drag line, every row keeps repeating the bit of photo it started from, and runs into the rows around it.
    vec2 m = (q - at.xy) / at.z;
    float edge = drag * ${W}., far = max(0., edge - m.x), run = far * far / (far + 90.);
    float row = sin(m.y * .05) * .5 + sin(m.y * .021 + 2.) * .5;
    m.x += run * .92;
    float soft = min(run * (liquid > .5 ? .055 : .02), 26.), sum = 0., all = 0.;
    for (int i = -3; i <= 3; i++) {
      float w = exp(-float(i * i) * .22);
      sum += w * light(m + vec2(-float(i) * soft * .8, float(i) * soft));
      all += w;
    }
    float l = sum / all;
    if (liquid > .5) {
      l = pow(l, .85) * 1.12;
      // The face is lit. What the wind takes cools down to violet, then goes dark.
      float cool = 1. - exp(-run / 260.);
      l = mix(l, min(l, .3 + l * .3), cool) * exp(-pow(run / (1500. * (1. + .3 * row)), 2.));
      l *= mix(1., .19, smoothstep(dim.x, dim.y, (p.y - band.x) / band.y)) * (1. - smoothstep(.93, 1., (p.y - band.x) / band.y));
      l = clamp(l - .1 * min(swell, 1.), 0., .999);
      vec3 inks[5] = vec3[5](vec3(.094, .024, .19), vec3(.27, .05, .62), vec3(.55, .22, .96), vec3(1., .46, .2), vec3(1., .94, .86));
      float stops[5] = float[5](0., .2, .44, .68, 1.);
      int k = l < stops[1] ? 0 : l < stops[2] ? 1 : l < stops[3] ? 2 : 3;
      color = vec4((l - stops[k]) / (stops[k + 1] - stops[k]) > grain ? inks[k + 1] : inks[k], 1.);
      return;
    }
    float keep = exp(-pow(run / (1300. * (1. + .45 * row)), 2.));
    float a = step(grain, mix(.05, 1. - l, keep) + .14 * min(swell, 1.));
    color = vec4(ink * a, a);
    return;
  }
  // The page around it: a second copy of the faint grid in draft.css, turned a little, so the 2 make a moire.
  g -= size * .5;
  g += vec2(sin(g.y * .0041 + 1.), sin(g.x * .0033)) * 9.;
  g = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * g;
  float a = (1. - smoothstep(.7 - .5 / ratio, .7 + .5 / ratio, length(fract(g / 12.) - .5) * 12.)) * faint * (1. - smoothstep(.72, .98, p.y / size.y));
  color = vec4(ink * a, a);
}`;

function build(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  gl.bindAttribLocation(program, 0, "corner");
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "The hero's shader didn't link");
  const seen = new Map<string, WebGLUniformLocation | null>();
  return { program, at: (name: string) => seen.get(name) ?? (seen.set(name, gl.getUniformLocation(program, name)), seen.get(name)!) };
}

export default function Portrait({ look }: { look: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const sheet = canvas.current!, gl = sheet.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const slot = sheet.parentElement!.querySelector<HTMLElement>(".v3-slot")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), { signal } = stop;
    type Drop = { x: number; y: number; dx: number; dy: number; born: number };
    let trail: Drop[] = [], last: { x: number; y: number; t: number } | null = null;
    let frame = 0, began = 0, visible = true, w = 0, h = 0, full = 0, ratio = 1;

    const { program, at } = build(gl, SHEET, PRINT);
    const css = getComputedStyle(sheet), rgb = (name: string) => css.getPropertyValue(name).trim().match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16) / 255) as [number, number, number];
    const ink = rgb("--ink"), liquid = look === "liquid";
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const draw = (now: number) => {
      frame = 0;
      if (!began || !w) return;
      const drawn = calm ? 1 : Math.min(1, (now - began) / DRAWN);
      trail = trail.filter((drop) => now - drop.born < DRY * 1000);
      const drops = new Float32Array(TRAIL * 4), wet = new Float32Array(TRAIL);
      trail.forEach((drop, i) => {
        const age = (now - drop.born) / 1000 / DRY;
        drops.set([drop.x, drop.y, drop.dx * 0.55, drop.dy * 0.55], i * 4);
        wet[i] = Math.min(1, age * 8) * (1 - age) * (1 - age);
      });
      const wide = w > 720, base = slot.offsetTop + slot.offsetHeight, top = liquid ? 0 : slot.offsetTop, tall = liquid ? h : slot.offsetHeight;
      let scale: number, left: number, up: number;
      if (liquid) {
        // The whole head, in the right half of a wide page and above the words on a phone.
        scale = wide ? Math.min(h / 1430, w / 1500) : base / 1290;
        left = wide ? Math.max(w * 0.71 - 745 * scale, w - W * scale) : w * 0.56 - 745 * scale;
        up = -(wide ? 262 : 170) * scale;
      } else {
        // Fill the band, but on a narrow page keep the whole face in it.
        scale = Math.min(tall / 570, w / 1250);
        left = w - W * scale;
        up = top + tall / 2 - MIDDLE * scale;
      }
      const gone = calm ? 0 : Math.min(1, Math.max(0, (scrollY / h - 0.08) / 0.6));
      gl.uniform2f(at("size"), w, full);
      gl.uniform2f(at("band"), top, tall);
      gl.uniform2f(at("dim"), wide ? 0.66 : (base - 50) / h, wide ? 0.92 : (base + 24) / h);
      gl.uniform3f(at("at"), left, up, scale);
      gl.uniform3f(at("ink"), ...ink);
      gl.uniform1f(at("ratio"), ratio);
      gl.uniform1f(at("cell"), Math.max(1, Math.round(ratio * 0.75)));
      gl.uniform1f(at("liquid"), liquid ? 1 : 0);
      // The page opens all wind, the face comes into focus, and scrolling blows it away again.
      const settled = 1 - Math.pow(1 - drawn, 3);
      gl.uniform1f(at("drag"), REST[look] + (1 - settled) * 0.75 + gone * gone * 0.7);
      gl.uniform1f(at("turn"), 0.04 + (1 - settled) * 0.16 + (calm ? 0 : (scrollY / h) * 0.05));
      gl.uniform1f(at("faint"), 0.2 * settled);
      gl.uniform4fv(at("drops"), drops);
      gl.uniform1fv(at("wet"), wet);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // Nothing moves on its own, so it only draws while something changes.
      if (visible && !calm && (drawn < 1 || trail.length)) frame = requestAnimationFrame(draw);
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };

    const resized = new ResizeObserver(() => {
      w = sheet.clientWidth;
      h = sheet.parentElement!.clientHeight;
      full = sheet.clientHeight;
      ratio = Math.min(3, Math.max(1, devicePixelRatio || 1));
      sheet.width = Math.round(w * ratio);
      sheet.height = Math.round(full * ratio);
      gl.viewport(0, 0, sheet.width, sheet.height);
      wake();
    });
    resized.observe(sheet);
    const watched = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
    watched.observe(sheet);

    fetch("/draft/face.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`face.bin: ${r.status}`); return r.arrayBuffer(); }).then((raw) => {
      const bytes = new Uint8Array(raw), start = NOISE * NOISE, half = (COLUMNS * ROWS) / 2;
      const halves = (from: number, count: number) => Uint8Array.from({ length: count }, (_, i) => ((bytes[from + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15) * 17);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const load = (unit: number, name: string, width: number, height: number, pixels: Uint8Array, filter: number, wrap: number) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, pixels);
        for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, filter);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, wrap);
        gl.uniform1i(at(name), unit);
      };
      load(0, "tone", COLUMNS, ROWS, halves(start, COLUMNS * ROWS), gl.LINEAR, gl.CLAMP_TO_EDGE);
      load(1, "figure", COLUMNS / 2, ROWS / 2, halves(start + half, (COLUMNS * ROWS) / 4), gl.LINEAR, gl.CLAMP_TO_EDGE);
      load(2, "noise", NOISE, NOISE, bytes.slice(0, start), gl.NEAREST, gl.REPEAT);
      began = performance.now();
      wake();
    }).catch((error) => { if (!signal.aborted) console.error(error); });

    if (!calm) {
      addEventListener("scroll", () => { if (visible) wake(); }, { passive: true, signal });
      addEventListener("pointermove", (e) => {
        if (!visible) return;
        const box = sheet.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top, t = performance.now();
        if (!last || t - last.t > 200) { last = { x, y, t }; return; }
        const dx = x - last.x, dy = y - last.y, far = Math.hypot(dx, dy);
        if (far < 16) return;
        const most = Math.min(1, 70 / far);
        trail = [...trail, { x, y, dx: dx * most, dy: dy * most * 0.4, born: t }].slice(-TRAIL);
        last = { x, y, t };
        wake();
      }, { passive: true, signal });
    }
    return () => {
      stop.abort();
      resized.disconnect();
      watched.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [look]);

  return <canvas className="v3-portrait" ref={canvas} role="img" aria-label="Bitmap close-up of Pushkar smiling in sunglasses, windblown hair streaking across the page" />;
}
