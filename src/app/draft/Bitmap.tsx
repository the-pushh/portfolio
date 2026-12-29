"use client";

import { useEffect, useRef } from "react";

// The portrait is a bitmap: a tone for every cell, turned into ink or paper by an 8 by 8 Bayer grid.
// Its shoulders and chest thin out into loose cells, so it has no edge.
// The page behind it is the same grid with almost no tone: 1 dot in every 8 by 8 cells (drawn in draft.css).
// This adds a second copy of that page grid, turned a little. The 2 beat against each other into a faint moire,
// and only this copy bends under the cursor, so order and disorder come from 1 system.
const W = 1422, TOP = 275, H = 1926; // where the figure sits inside its own picture
const COLUMNS = 300, ROWS = 348, TRAIL = 14; // the size of tone.bin
const REACH = 70; // px around the cursor that smears
const DRY = 1.3; // seconds until it settles
const DRAWN = 2600; // ms it takes to come up

const SHEET = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;
const DITHER = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 at, ink, paper; // at: left, top, scale
uniform float ratio, drawn, gone, cell, turn;
uniform vec4 drops[${TRAIL}];
uniform float wet[${TRAIL}];
uniform sampler2D tone;
out vec4 color;

float bayer(ivec2 c) {
  int v = 0, x = c.x ^ c.y, y = c.y;
  for (int i = 0; i < 3; i++) v |= (((x >> i) & 1) << (5 - 2 * i)) | (((y >> i) & 1) << (4 - 2 * i));
  return (float(v) + .5) / 64.;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  ivec2 c = ivec2(floor(p / cell));
  vec2 here = (vec2(c) + .5) * cell, q = here;
  float swell = 0.;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = here - drops[i].xy;
    float f = wet[i] * exp(-dot(d, d) / ${(REACH * REACH * 0.4).toFixed(1)});
    q -= drops[i].zw * f;
    swell += f;
  }

  vec2 m = (q - at.xy) / at.z, uv = vec2(m.x / ${W}., (m.y - ${TOP}.) / ${H - TOP}.);
  vec2 t = uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1. ? texture(tone, uv).rg : vec2(0.);

  float d = distance(here, at.xy + vec2(720., 760.) * at.z) / at.z;

  float shown = smoothstep(0., .35, drawn * 1.35 - d / 2600.);
  // Leaving the page, the picture thins into grain from the bottom up.
  shown *= 1. - smoothstep(0., .75, gone * 1.9 - (1. - uv.y) * .9);
  // The figure brings its own paper, so the big word stays behind it.
  float grid = bayer(c) + .008, solid = step(grid, t.g * shown), shade = step(grid, (t.r + .16 * min(swell, 1.)) * t.g * shown);
  color = vec4(mix(paper * solid, ink, shade), max(solid, shade));

  vec2 g = p - at.xy - vec2(720., 900.) * at.z;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = p - drops[i].xy;
    g -= drops[i].zw * wet[i] * .5 * exp(-dot(d, d) / 26000.);
  }
  g += vec2(sin(g.y * .0041 + 1.), sin(g.x * .0033)) * 9.;
  g = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * g / (cell * 8.);
  float dot2 = 1. - smoothstep(.5 * cell - .5 / ratio, .5 * cell + .5 / ratio, length(fract(g) - .5) * cell * 8.);
  float faint = dot2 * .26 * smoothstep(0., .5, drawn) * (1. - color.a) * (1. - smoothstep(.72, .98, p.y / size.y));
  color += vec4(ink, 1.) * faint;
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

export default function Bitmap() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const sheet = canvas.current!, gl = sheet.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const slot = sheet.parentElement!.querySelector<HTMLElement>(".v3-slot")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), { signal } = stop;
    type Drop = { x: number; y: number; dx: number; dy: number; born: number };
    let trail: Drop[] = [], last: { x: number; y: number; t: number } | null = null;
    let frame = 0, began = 0, visible = true, w = 0, h = 0, full = 0, ratio = 1;

    const { program, at } = build(gl, SHEET, DITHER);
    const css = getComputedStyle(sheet), rgb = (name: string) => css.getPropertyValue(name).trim().match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16) / 255) as [number, number, number];
    const ink = rgb("--ink"), paper = rgb("--paper");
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
      const scale = slot.offsetWidth / W, left = slot.offsetLeft, top = slot.offsetTop - TOP * scale;
      gl.uniform2f(at("size"), w, full);
      gl.uniform3f(at("at"), left, top, scale);
      gl.uniform3f(at("ink"), ...ink);
      gl.uniform3f(at("paper"), ...paper);
      gl.uniform1f(at("ratio"), ratio);
      gl.uniform1f(at("drawn"), 1 - Math.pow(1 - drawn, 1.6));
      gl.uniform1f(at("gone"), calm ? 0 : Math.min(1, Math.max(0, (scrollY / h - 0.1) / 0.85)));
      const cell = Math.max(Math.ceil(1.5 * ratio), Math.round((W * scale * ratio) / 270)) / ratio, up = 1 - Math.pow(1 - drawn, 3);
      sheet.closest<HTMLElement>(".v3")!.style.setProperty("--cell", `${cell}px`);
      gl.uniform1f(at("cell"), cell);
      // The second grid swings in as the page opens, then turns a little more as you scroll.
      gl.uniform1f(at("turn"), 0.055 + (1 - up) * 0.16 + (calm ? 0 : (scrollY / h) * 0.05));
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
      // Whole device pixels per cell keep the grid even.
      ratio = Math.min(2, Math.max(1, Math.round(devicePixelRatio || 1)));
      sheet.width = w * ratio;
      sheet.height = full * ratio;
      gl.viewport(0, 0, sheet.width, sheet.height);
      wake();
    });
    resized.observe(sheet);
    const watched = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
    watched.observe(sheet);

    fetch("/draft/tone.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`tone.bin: ${r.status}`); return r.arrayBuffer(); }).then((raw) => {
      // Each byte holds the ink in its high half and how solid the figure is in its low half.
      const packed = new Uint8Array(raw), pixels = new Uint8Array(packed.length * 2);
      packed.forEach((byte, i) => { pixels[i * 2] = (byte >> 4) * 17; pixels[i * 2 + 1] = (byte & 15) * 17; });
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, COLUMNS, ROWS, 0, gl.RG, gl.UNSIGNED_BYTE, pixels);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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
        trail = [...trail, { x, y, dx: dx * most, dy: dy * most, born: t }].slice(-TRAIL);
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
  }, []);

  return <canvas className="v3-portrait" ref={canvas} role="img" aria-label="Bitmap portrait of Pushkar, smiling, with windblown hair and sunglasses" />;
}
