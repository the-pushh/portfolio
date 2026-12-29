"use client";

import { useEffect, useRef } from "react";

// The portrait is a bitmap: a tone for every cell, turned into ink or paper by an 8 by 8 Bayer grid.
// The turtleneck is drawn in lines, and the same lines are the page behind it.
const W = 1422, TOP = 275, H = 1926; // where the figure sits inside its own picture
const COLUMNS = 300, ROWS = 348, TRAIL = 14; // the size of tone.bin
const REACH = 110; // px around the cursor that smears
const DRY = 1.3; // seconds until it settles
const COLLAR = "17."; // ribs in the collar
const RIBS = "56."; // ribs over the shoulders
const NECK = "1362."; // the height the shoulders fall from
const REACHES = "8."; // how far they carry before they drop
const SHOULDER = "1.1161"; // where the cloth ends
const DRAWN = 2600; // ms it takes to come up

const SHEET = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;
const DITHER = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 at, ink; // at: left, top, scale
uniform float ratio, time, drawn, gone, cell, hero;
uniform vec4 drops[${TRAIL}];
uniform float wet[${TRAIL}];
uniform sampler2D tone;
out vec4 color;

float bayer(ivec2 c) {
  int v = 0, x = c.x ^ c.y, y = c.y;
  for (int i = 0; i < 3; i++) v |= (((x >> i) & 1) << (5 - 2 * i)) | (((y >> i) & 1) << (4 - 2 * i));
  return (float(v) + .5) / 64.;
}

// The turtleneck. Ribs run down the collar, over the shoulders and out across the page as 1 piece of cloth.
float fold(vec2 m) {
  float t = time * .12;
  return sin(m.x * .0042 + m.y * .0016 + t) * .6 + sin(m.x * .0023 - m.y * .0051 - t * .8 + 1.7) * .5 + sin(m.x * .0091 + m.y * .0033 + t * .6 + sin(m.y * .006)) * .22;
}
float knit(vec2 m, float grain) {
  float x = m.x - 738., side = abs(x), hem = 1655. - 235. * pow(side / 296., 2.2);
  float rib, tone, inside = 1.;
  if (m.y > 1180. && side < 292. - 26. * smoothstep(1420., 1330., m.y) && m.y < hem) {
    // The collar is a cylinder, so the ribs crowd towards its sides.
    float turn = asin(clamp(x / 296., -1., 1.));
    float crease = 1520. - 120. * pow(side / 296., 2.);
    rib = turn * ${COLLAR};
    tone = .66 + .2 * smoothstep(.5, 1.5, abs(turn)) + .34 * smoothstep(70., 0., m.y - 1468. + 215. * pow(side / 290., 2.)) + .3 * smoothstep(26., 0., hem - m.y);
    tone -= .22 * smoothstep(30., 0., abs(m.y - crease - 40.));
  } else {
    float away = max(side - 240., 0.) / 1800.;
    float lift = fold(m) * mix(5., 92., smoothstep(0., .5, away));
    vec2 n = vec2(side, m.y + lift - ${NECK});
    // In front the ribs hang almost straight. Towards the shoulders they swing out and run level.
    float turn = atan(side / pow(side + 150., .49) * ${REACHES}, n.y + 250. * smoothstep(470., 0., side));
    inside = step(turn, ${SHOULDER}) * step(1180., m.y);
    rib = turn * ${RIBS};
    float slope = fold(m + vec2(14., 22.)) - fold(m - vec2(14., 22.));
    tone = mix(.5, .2, smoothstep(0., .34, away)) + slope * 1.5 * smoothstep(.04, .4, away) + .25 * smoothstep(60., 0., m.y - hem) * smoothstep(400., 290., side);
  }
  float width = fwidth(rib), near = abs(fract(rib) - .5) * 2.;
  // Where ribs get closer than the screen can draw, they turn into the same pixels as the face.
  float inked = clamp(max(tone, min(width * 1.1, .62)), 0., .96);
  float line = clamp((inked - (1. - near)) / max(width * 2., .001) + .5, 0., 1.);
  return inside * mix(line, step(grain, inked), step(grain, smoothstep(.3, .52, width) * smoothstep(1000., 420., side))) * smoothstep(0., .25, drawn * 1.25 - side / 2400.);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  ivec2 c = ivec2(floor(p / cell));
  vec2 here = (vec2(c) + .5) * cell, q = here;
  vec2 pull = vec2(0.);
  float swell = 0.;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = here - drops[i].xy;
    float f = wet[i] * exp(-dot(d, d) / ${(REACH * REACH * 0.4).toFixed(1)});
    q -= drops[i].zw * f;
    vec2 e = p - drops[i].xy;
    pull += (drops[i].zw + e / (length(e) + 40.) * 26.) * wet[i] * exp(-dot(e, e) / 9000.);
    swell += f;
  }

  vec2 m = (q - at.xy) / at.z, uv = vec2(m.x / ${W}., (m.y - ${TOP}.) / ${H - TOP}.);
  vec2 t = uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1. ? texture(tone, uv).rg : vec2(0.);

  float d = distance(here, at.xy + vec2(720., 760.) * at.z) / at.z;

  float v = t.r * t.g + .16 * min(swell, 1.) * t.g;
  v *= smoothstep(0., .35, drawn * 1.35 - d / 2600.);
  // Leaving the page, the picture thins into grain from the bottom up.
  v *= 1. - smoothstep(0., .75, gone * 1.9 - (1. - uv.y) * .9);
  float shade = max(step(bayer(c), v - .008), knit((p - pull - at.xy) / at.z, bayer(c)) * (1. - smoothstep(.02, .3, t.g)) * (1. - smoothstep(1.02, 1.3, here.y / hero)));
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
      gl.uniform1f(at("time"), calm ? 0 : now / 1000);
      gl.uniform1f(at("drawn"), 1 - Math.pow(1 - drawn, 1.6));
      gl.uniform1f(at("gone"), calm ? 0 : Math.min(1, Math.max(0, (scrollY / h - 0.1) / 0.85)));
      gl.uniform1f(at("cell"), Math.max(1, Math.round((W * scale * ratio) / 270)) / ratio);
      gl.uniform1f(at("hero"), h);
      gl.uniform4fv(at("drops"), drops);
      gl.uniform1fv(at("wet"), wet);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (visible && !calm) frame = requestAnimationFrame(draw);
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
