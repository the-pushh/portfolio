"use client";

import { useEffect, useRef } from "react";

// The portrait is a newspaper halftone: round dots on a grid turned 45 degrees, fat where the photo is dark.
// The page below is the same grid with almost no ink in it (drawn in draft.css), plus a second copy, turned a
// little, that makes a faint moire. Left of the face the photo is dragged sideways, like the wind took it.
const W = 1422, TOP = 480, H = 1560; // the part of the photo that face.bin holds, in photo pixels
const COLUMNS = 355, ROWS = 270, TRAIL = 14; // the size of face.bin
const MIDDLE = 1005; // the height of the photo that stays in the middle of the band
const REST = 0.3; // where the drag starts once it settles, as a share of the photo's width
const REACH = 80; // px around the cursor that smears
const DRY = 1.3; // seconds until it settles
const DRAWN = 2600; // ms it takes to come into focus

const SHEET = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;
const PRINT = `#version 300 es
precision highp float;
uniform vec2 size, band; // band: top, height
uniform vec3 at, ink; // at: left, top, scale
uniform float ratio, drag, tile, turn, faint;
uniform vec4 drops[${TRAIL}];
uniform float wet[${TRAIL}];
uniform sampler2D tone;
out vec4 color;

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio, q = p, g = p - size * .5;
  float swell = 0.;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = p - drops[i].xy;
    float f = wet[i] * exp(-dot(d, d) / ${(REACH * REACH * 0.4).toFixed(1)});
    q -= drops[i].zw * f;
    g -= drops[i].zw * wet[i] * .5 * exp(-dot(d, d) / 26000.);
    swell += f;
  }
  float a = 0.;
  if (p.y >= band.x && p.y < band.x + band.y) {
    // Past the drag line, every row keeps repeating the bit of photo it started from.
    vec2 m = (q - at.xy) / at.z;
    float far = max(0., drag * ${W}. - m.x), row = sin(m.y * .05) * .5 + sin(m.y * .021 + 2.) * .5;
    float keep = exp(-pow(far / (1300. * (1. + .45 * row)), 2.));
    m.x += far * .91;
    float t = mix(.1, texture(tone, vec2(m.x / ${W}., (m.y - ${TOP}.) / ${H - TOP}.)).r, keep) + .14 * min(swell, 1.);
    vec2 u = vec2(p.x + p.y, p.x - p.y) * 6.28319 / tile;
    a = clamp((t - .5 + .25 * (cos(u.x) + cos(u.y))) * tile * .45 * ratio + .5, 0., 1.);
  } else {
    g += vec2(sin(g.y * .0041 + 1.), sin(g.x * .0033)) * 9.;
    g = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * g;
    vec2 c = fract(vec2(g.x + g.y, g.x - g.y) / tile) - .5;
    a = (1. - smoothstep(.9 - .5 / ratio, .9 + .5 / ratio, length(vec2(c.x + c.y, c.x - c.y)) * .5 * tile)) * faint * (1. - smoothstep(.72, .98, p.y / size.y));
  }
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

export default function Halftone() {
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
    const ink = rgb("--ink");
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
      // Fill the band, but on a narrow page keep the whole face in it.
      const tall = slot.offsetHeight, scale = Math.max(tall / 1060, Math.min(tall / 570, w / 1250));
      const tile = Math.max(10, Math.round(scale * 23.4)), gone = calm ? 0 : Math.min(1, Math.max(0, (scrollY / h - 0.08) / 0.6));
      sheet.closest<HTMLElement>(".v3")!.style.setProperty("--tile", `${tile}px`);
      gl.uniform2f(at("size"), w, full);
      gl.uniform2f(at("band"), slot.offsetTop, tall);
      gl.uniform3f(at("at"), w - W * scale, slot.offsetTop + tall / 2 - MIDDLE * scale, scale);
      gl.uniform3f(at("ink"), ...ink);
      gl.uniform1f(at("ratio"), ratio);
      gl.uniform1f(at("tile"), tile);
      // The page opens all wind, the face comes into focus, and scrolling blows it away again.
      const settled = 1 - Math.pow(1 - drawn, 3);
      gl.uniform1f(at("drag"), REST + (1 - settled) * 0.75 + gone * gone * 0.7);
      gl.uniform1f(at("turn"), 0.032 + (1 - settled) * 0.16 + (calm ? 0 : (scrollY / h) * 0.05));
      gl.uniform1f(at("faint"), 0.13 * settled);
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
      ratio = Math.min(2, Math.max(1, devicePixelRatio || 1));
      sheet.width = w * ratio;
      sheet.height = full * ratio;
      gl.viewport(0, 0, sheet.width, sheet.height);
      wake();
    });
    resized.observe(sheet);
    const watched = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
    watched.observe(sheet);

    fetch("/draft/face.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`face.bin: ${r.status}`); return r.arrayBuffer(); }).then((raw) => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, COLUMNS, ROWS, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(raw));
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
  }, []);

  return <canvas className="v3-portrait" ref={canvas} role="img" aria-label="Halftone close-up of Pushkar smiling in sunglasses, windblown hair streaking across the page" />;
}
