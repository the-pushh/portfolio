"use client";

import { useEffect, useRef } from "react";
import { BLOCK, Heat } from "./heat";
import { BAYER, INKS, NOISE, build, dot, texture } from "./gl";

// The portrait is a bitmap: every dot is 1 flat ink. The light version has big square dots in a Bayer pattern, so you
// can see it's a bitmap. The purple one compares the photo with blue noise, so finely that it looks continuous. Left of the face the photo is dragged sideways, like the wind took it.
// "print" is navy on paper, in a band. "liquid" fills the page with 5 inks, from near black to violet, orange and cream.
export type Look = "print" | "liquid";
const W = 1422, TOP = 250, H = 1926; // the part of the photo that face.bin holds, in photo pixels
const COLUMNS = 548, ROWS = 646; // what face.bin holds: noise, then the tone, then the figure's outline at half size
const MIDDLE = 1005; // the height of the photo that stays in the middle of the band
const REST = { print: 0.41, liquid: 0.52 }; // where the drag starts once it settles, as a share of the photo's width
const PUSH = 96; // px that the hottest blocks tear away with the cursor
const DRAWN = 2600; // ms it takes to come into focus

const SHEET = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;
const PRINT = `#version 300 es
precision highp float;
uniform vec2 size, dim, band; // band: top, height. dim: where the light falls off under the words
uniform vec3 at, ink, paper; // at: left, top, scale
uniform float ratio, drag, liquid; // ratio: dots per CSS pixel. The canvas has 1 pixel per dot, and the browser enlarges it.
uniform sampler2D tone, figure, noise, heat;
out vec4 color;
${BAYER}

// How much light the figure gives off: 0 is the dark behind it.
float light(vec2 m) {
  vec2 uv = vec2(m.x / ${W}., (m.y - ${TOP}.) / ${H - TOP}.);
  float there = texture(figure, uv).r * step(0., uv.y);
  float dark = texture(tone, uv).r;
  return liquid > .5 ? (1. - dark) * there : 1. - dark * there;
}

float shape(vec2 m) { return texture(figure, vec2(m.x / ${W}., (m.y - ${TOP}.) / ${H - TOP}.)).r * step(${TOP}., m.y); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  ivec2 c = ivec2(floor(p * ratio));
  float grain = liquid > .5 ? texelFetch(noise, c & ${NOISE - 1}, 0).r : bayer(c);
  vec2 q = p;
  // Whole blocks move at once, so the picture tears. The glow is softer than that, so it's half block, half blur.
  ivec2 k = clamp(ivec2(p / ${BLOCK}.), ivec2(0), textureSize(heat, 0) - 1);
  vec3 block = texelFetch(heat, k, 0).rgb;
  float hot = mix(block.b, texture(heat, p / ${BLOCK}. / vec2(textureSize(heat, 0))).b, .4) * 1.16;
  // No 2 blocks burn the same, so it's ragged.
  float luck = fract(sin(dot(vec2(k), vec2(12.9898, 78.233))) * 43758.5453);
  hot *= mix(1., .55 + .75 * luck, smoothstep(.08, .4, hot));
  q -= (block.rg - .502) * 2. * (.6 + .8 * luck) * ${PUSH}. * smoothstep(.02, .5, hot);
  if (p.y >= band.x && p.y < band.x + band.y) {
    // Past the drag line, every row keeps repeating the bit of photo it started from, and runs into the rows around it.
    vec2 m = (q - at.xy) / at.z;
    float edge = drag * ${W}., far = max(0., edge - m.x), run = far * far / (far + 90.);
    float row = sin(m.y * .05) * .5 + sin(m.y * .021 + 2.) * .5;
    m.x += run * .92;
    // Only the figure catches fire, and whatever is torn off it.
    hot *= mix(shape(m), 1., smoothstep(0., 60., run));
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
      l = mix(l, .16 + 1.05 * smoothstep(.1, .85, hot) + (l - .4) * .35, smoothstep(.04, .32, hot));
      l = clamp(l, 0., .999);
      ${INKS}
      color = vec4(purple, 1.);
      return;
    }
    // Big dots lose small shapes, so the edges are drawn harder and the tones pulled apart first.
    float near = (light(m + vec2(15., 0.)) + light(m - vec2(15., 0.)) + light(m + vec2(0., 15.)) + light(m - vec2(0., 15.))) * .25;
    l += (l - near) * .85 * exp(-run / 60.);
    l = clamp((l - .5) * 1.15 + .53, 0., 1.);
    float keep = exp(-pow(run / (1300. * (1. + .45 * row)), 2.));
    float a = step(grain, mix((1. - l) * keep, .92 * (1. - smoothstep(.36, .8, hot)) + (.45 - l) * .3, smoothstep(.06, .34, hot)));
    color = vec4(mix(paper, ink, a), 1.); // opaque, so the page's grid never shows through the photo
    return;
  }
  discard;
}`;

export default function Portrait() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const sheet = canvas.current!, gl = sheet.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
    if (!gl) { sheet.dataset.ready = ""; return; }
    const slot = sheet.parentElement!.querySelector<HTMLElement>(".v3-slot")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), { signal } = stop;
    const heat = new Heat();
    let last: { x: number; y: number; t: number } | null = null, before = 0, sized = "";
    let frame = 0, began = 0, visible = true, w = 0, h = 0, full = 0, ratio = 1;

    const { program, at } = build(gl, SHEET, PRINT);
    const page = sheet.closest<HTMLElement>(".v3")!, css = getComputedStyle(sheet), rgb = (name: string) => css.getPropertyValue(name).trim().match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16) / 255) as [number, number, number];
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const draw = (now: number) => {
      frame = 0;
      if (!began || !w) return;
      const look: Look = page.dataset.look === "liquid" ? "liquid" : "print", liquid = look === "liquid", ink = rgb("--ink"), paper = rgb("--paper");
      const drawn = calm ? 1 : Math.min(1, (now - began) / DRAWN);
      heat.step(Math.min(0.05, (now - before) / 1000));
      before = now;
      gl.activeTexture(gl.TEXTURE3);
      const size = `${heat.columns} ${heat.rows}`;
      if (size !== sized) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, heat.columns, heat.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, heat.pixels);
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, heat.columns, heat.rows, gl.RGBA, gl.UNSIGNED_BYTE, heat.pixels);
      sized = size;
      const wide = w > 720, base = slot.offsetTop + slot.offsetHeight, tall = liquid ? h : slot.offsetHeight;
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
        up = tall / 2 - MIDDLE * scale;
      }
      const gone = calm ? 0 : Math.min(1, Math.max(0, (scrollY / h - 0.08) / 0.6));
      gl.uniform2f(at("size"), w, full);
      gl.uniform2f(at("band"), 0, tall);
      gl.uniform2f(at("dim"), wide ? 0.66 : (base - 50) / h, wide ? 0.92 : (base + 24) / h);
      gl.uniform3f(at("at"), left, up, scale);
      gl.uniform3f(at("ink"), ...ink);
      gl.uniform3f(at("paper"), ...paper);
      gl.uniform1f(at("ratio"), ratio);
      gl.uniform1f(at("liquid"), liquid ? 1 : 0);
      // The page opens all wind, the face comes into focus, and scrolling blows it away again.
      const settled = 1 - Math.pow(1 - drawn, 3);
      gl.uniform1f(at("drag"), REST[look] + (1 - settled) * 0.75 + gone * gone * 0.7);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // Nothing moves on its own, so it only draws while something changes.
      if (visible && !calm && (drawn < 1 || heat.warm)) frame = requestAnimationFrame(draw);
    };
    const wake = () => { if (!frame) { before = performance.now(); frame = requestAnimationFrame(draw); } };

    // In the light version the canvas is only as big as the band.
    const fit = () => {
      const liquid = page.dataset.look === "liquid", hero = sheet.parentElement!, screen = Math.max(1, devicePixelRatio || 1);
      w = hero.clientWidth;
      h = hero.clientHeight;
      ratio = screen / (liquid ? dot(screen) : dot(screen, w > 720 ? 3 : 2));
      full = liquid ? h : slot.offsetHeight;
      const columns = Math.ceil(w * ratio), rows = Math.ceil(full * ratio);
      sheet.style.cssText = `top:${liquid ? 0 : slot.offsetTop}px;width:${columns / ratio}px;height:${rows / ratio}px`;
      full = rows / ratio;
      if (sheet.width !== columns || sheet.height !== rows) { sheet.width = columns; sheet.height = rows; }
      gl.viewport(0, 0, columns, rows);
      heat.resize(w, full);
    };
    const resized = new ResizeObserver(() => { fit(); wake(); });
    resized.observe(sheet.parentElement!);
    const watched = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
    watched.observe(sheet);

    fetch("/draft/face.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`face.bin: ${r.status}`); return r.arrayBuffer(); }).then((raw) => {
      const bytes = new Uint8Array(raw), start = NOISE * NOISE, half = (COLUMNS * ROWS) / 2;
      const halves = (from: number, count: number) => Uint8Array.from({ length: count }, (_, i) => ((bytes[from + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15) * 17);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const load = (unit: number, name: string, width: number, height: number, pixels: Uint8Array, filter: number, wrap: number) => {
        texture(gl, unit, filter, wrap);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, pixels);
        gl.uniform1i(at(name), unit);
      };
      load(0, "tone", COLUMNS, ROWS, halves(start, COLUMNS * ROWS), gl.LINEAR, gl.CLAMP_TO_EDGE);
      load(1, "figure", COLUMNS / 2, ROWS / 2, halves(start + half, (COLUMNS * ROWS) / 4), gl.LINEAR, gl.CLAMP_TO_EDGE);
      texture(gl, 3, gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.uniform1i(at("heat"), 3);
      load(2, "noise", NOISE, NOISE, bytes.slice(0, start), gl.NEAREST, gl.REPEAT);
      began = performance.now();
      wake();
    }).catch((error) => { if (!signal.aborted) console.error(error); }).finally(() => { sheet.dataset.ready = ""; });
    // The wind blows in when the loading screen leaves, not behind it.
    addEventListener("open", () => { if (began) { began = performance.now(); wake(); } }, { signal });

    // The other version, drawn before the browser takes its picture of the page.
    addEventListener("look", () => { cancelAnimationFrame(frame); fit(); draw(performance.now()); }, { signal });
    if (!calm) {
      addEventListener("scroll", () => { if (visible) wake(); }, { passive: true, signal });
      addEventListener("pointermove", (e) => {
        if (!visible) return;
        const box = sheet.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top, t = performance.now();
        if (!last || t - last.t > 200) { last = { x, y, t }; return; }
        if (Math.hypot(x - last.x, y - last.y) < 3) return;
        heat.stroke(last.x, last.y, x, y);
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

  return <canvas className="v3-portrait" ref={canvas} role="img" aria-label="Bitmap close-up of Pushkar smiling in sunglasses, windblown hair streaking across the page" />;
}
