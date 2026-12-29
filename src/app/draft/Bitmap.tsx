"use client";

import { useEffect, useRef } from "react";

// The portrait is a bitmap: a tone for every cell, turned into ink or paper by an 8 by 8 Bayer grid.
// Behind it there is only 1 thing: straight lines that all meet at the eyes.
const W = 1422, TOP = 275, H = 1926; // where the figure sits inside its own picture
const COLUMNS = 300, ROWS = 348, TRAIL = 14; // the size of tone.bin
const REACH = 110; // px around the cursor that smears
const DRY = 1.3; // seconds until it settles
const STEP = 0.3; // how far apart the lines are
const LINES = 10; // lines on each side of the middle one
const DRAWN = 2600; // ms it takes to come up

const SHEET = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;
const DITHER = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 at, ink; // at: left, top, scale
uniform float ratio, drawn, gone, cell, hero;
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

  // The lines: evenly spaced along the bottom of the page, and all aimed at the eyes.
  vec2 eyes = at.xy + vec2(745., 940.) * at.z, away = p - eyes;
  float slope = away.x / max(away.y, 1.), nth = slope / ${STEP}, off = abs(fract(nth) - .5);
  float gap = (.5 - off) * ${STEP} * max(away.y, 0.) / sqrt(1. + slope * slope);
  float line = clamp((.5 - gap) * ratio + .5, 0., 1.) * step(1., away.y) * step(abs(nth), ${LINES}.5);
  line *= smoothstep(300., 760., length(away) / at.z) * smoothstep(0., .5, drawn * 1.5 - length(away) / size.x);
  float d = distance(here, at.xy + vec2(720., 760.) * at.z) / at.z;

  float solid = t.g * (1. - smoothstep(.78, 1., here.y / hero));
  float v = t.r * solid + .16 * min(swell, 1.) * t.g;
  v *= smoothstep(0., .35, drawn * 1.35 - d / 2600.) * (1. - smoothstep(.55, 1., gone));
  // Leaving the page, the picture thins into grain from the bottom up.
  v *= 1. - smoothstep(0., .75, gone * 1.9 - (1. - uv.y) * .9);
  float on = step(bayer(c), v - .008), shade = max(on, line * (1. - smoothstep(0., .4, t.g * (1. - smoothstep(.8, 1.05, here.y / hero)))) * .5 * (1. - smoothstep(1.12, 1.33, here.y / hero)));
  color = vec4(ink * shade, shade);
}`;

/** Where the figure stands: on the right of a wide page, along the bottom of a phone. */
function stand(w: number, h: number) {
  const wide = w > 720, scale = wide ? Math.min((h * 0.95) / (H - TOP), (w * 0.56) / W) : Math.min((w * 1.16) / W, (h * 0.56) / (H - TOP));
  return { wide, scale, left: wide ? w - W * scale : (w - W * scale) / 2, top: h - H * scale + 8 };
}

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
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), { signal } = stop;
    type Drop = { x: number; y: number; dx: number; dy: number; born: number };
    let trail: Drop[] = [], last: { x: number; y: number; t: number } | null = null;
    let frame = 0, began = 0, visible = true, w = 0, h = 0, full = 0, ratio = 1;

    const { program, at } = build(gl, SHEET, DITHER);
    const ink = getComputedStyle(sheet).getPropertyValue("--ink").trim().match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16) / 255) as [number, number, number];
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
      const { scale, left, top } = stand(w, h);
      gl.uniform2f(at("size"), w, full);
      gl.uniform3f(at("at"), left, top, scale);
      gl.uniform3f(at("ink"), ...ink);
      gl.uniform1f(at("ratio"), ratio);
      gl.uniform1f(at("drawn"), 1 - Math.pow(1 - drawn, 1.6));
      gl.uniform1f(at("gone"), calm ? 0 : Math.min(1, Math.max(0, (scrollY / h - 0.1) / 0.85)));
      gl.uniform1f(at("cell"), Math.max(1, Math.round((W * scale * ratio) / 270)) / ratio);
      gl.uniform1f(at("hero"), h);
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
