"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { DOOR } from "./door";
import { bezier } from "./ease";
import { BAYER, NOISE, TONES, build, density, dot, texture } from "./gl";
import { projects } from "./projects";
import { ROOMLESS } from "./sections";

const LAST = projects.length - 1, BLANK = projects.length; // the blank sheet comes out too: it's the next one
const ROOM = "https://my-listening-room.vercel.app";
// The section's timeline, in screens of scroll. It starts early, on top of the last folder while that one is still open.
const OUT = 0.06, FOLDER = 0.43, WOUND = 2.35, LANDED = 3.0, EACH = 0.42, LISTED = LANDED + EACH * LAST + 0.22;
const DISC = LISTED + 1.15, SHUT = DISC + 0.45, OPEN = SHUT + 0.95, END = OPEN + 0.35;
const SKIP = 1.7; // with less motion there's no spiral, so this much of the timeline is cut
const TURN = 62, TILT = -9;
const BLADE = 360 / (projects.length + 1);
const HOLD = 0.24; // how much of the way each blade stays put
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const near = (angle: number) => angle - Math.round(angle / 360) * 360;
const fly = bezier(0.45, 0.05, 0.35, 1), rise = bezier(0.4, 0.1, 0.6, 0.9), wind = bezier(0.3, 0.15, 0.6, 0.95), drop = bezier(0.5, 0, 0.25, 1), swing = bezier(0.5, 0.05, 0.3, 1), whirl = bezier(0.6, 0, 0.6, 0.9);

// 1 sheet is a net of 20 by 12, so it can bend any way paper does.
const VERTEX = `#version 300 es
in vec2 corner;
uniform mat4 place;
uniform vec2 size;
uniform float bend, far;
uniform vec4 air; // how much it flaps, where in the flap it is, and which way the wave runs
uniform vec3 curl; // the corner that lifts, and how much
out vec2 uv;
out vec3 normal;
vec3 shape(vec2 t) {
  vec3 p = vec3(t.x - .5, (t.y - .5) * .7, 0.);
  if (abs(bend) > .001) { float a = p.x * bend; p.x = sin(a) / bend; p.z = (cos(a) - 1.) / bend; }
  float s = dot(p.xy, air.zw), lift = max(0., dot(p.xy, curl.xy) - .12);
  p.z += air.x * (sin(s * 6.5 + air.y) * (.55 + abs(s)) + .3 * sin(dot(p.xy, air.wz) * 11. - air.y * 1.7));
  p.z += curl.z * lift * lift * 2.6;
  p.xy -= curl.xy * curl.z * lift * lift * .5;
  return p;
}
void main() {
  if (far < 0.) { gl_Position = vec4(corner * 2. - 1., 0., 1.); return; } // the night, and the door
  uv = corner;
  vec3 p = shape(uv);
  normal = mat3(place) * cross(shape(uv + vec2(.01, 0.)) - p, shape(uv + vec2(0., .01)) - p);
  vec4 q = place * vec4(p, 1.);
  gl_Position = vec4(q.xy / size * 2., 0., 1. - q.z / far);
  gl_Position.y *= -1.;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 normal;
uniform vec3 ink, paper, night, lens;
uniform vec2 full;
uniform float liquid, cell, dark, far, mouth, seen, blank, ratio, focus;
uniform vec2 veil;
uniform sampler2D noise, art;
out vec4 color;
${BAYER}

void main() {
  vec2 f = gl_FragCoord.xy;
  // Each picture comes into focus from the middle out: the dots get as fine as the screen.
  float sharp = length((uv - .5) * vec2(1., .7)) - focus * .75;
  float size = far > 0. && sharp < 0. ? 1. : cell, close = lens.z > 0. ? length(f - lens.xy) - lens.z : 1e4;
  ivec2 c = ivec2(f / size);
  float grain = liquid > .5 ? texelFetch(noise, c & ${NOISE - 1}, 0).r : bayer(c);
  if (far < 0.) {
    // Night comes up from the bottom of the page, dot by dot.
    if (clamp(dark * 2.1 - f.y / full.y * 1.1, 0., 1.) <= grain) discard;
    color = vec4(night, 1.);
    return;
  }
  if (f.y < mouth || seen <= grain) discard; // still inside the folder, or already wound into the record
  if (veil.x > 0. && smoothstep(veil.x, veil.x + 70. * ratio, f.x) <= grain || veil.y > 0. && smoothstep(veil.y, veil.y + 34. * ratio, f.y) <= grain) discard; // the list covers the rest of the wheel
  vec2 dx = dFdx(uv), dy = dFdy(uv), off = (vec2(c) + .5) * size - f, at = uv + dx * off.x + dy * off.y;
  if (close < 0.) at = mix(uv + dx * (lens.x - f.x) + dy * (lens.y - f.y), at, .5); // a magnifying glass
  vec2 hole = (at - vec2(.03, .043)) / vec2(.94, .895);
  bool inside = hole == clamp(hole, 0., 1.);
  float l = 1.;
  if (inside) l = blank < 0. ? textureLod(art, hole, max(0., log2(max(length(dx), length(dy) * .7) * 1296. * (close < 0. ? .5 : 1.) * size) - .4)).r : 1. - texture(art, hole).r * .95 * smoothstep(0., .35, blank - hole.y);
  // The lamp is up on the left, so every bend in the paper shows.
  vec3 n = normalize(normal);
  if (n.z < 0.) n = -n;
  float lit = mix(.55, 1., smoothstep(-.3, .72, dot(n, normalize(vec3(-.38, -.5, .78)))));
  // From behind it's plain paper, in the shade, with the picture just showing through.
  l = gl_FrontFacing ? l * lit : (.34 + .12 * l) * lit;
  vec2 rim = min(uv, 1. - uv) / vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y)));
  if (min(rim.x, rim.y) < ratio || abs(close) < ratio * .75) l = 0.;
  ${TONES}
  color = vec4(tone, 1.);
}`;

const NET = [20, 12];

function press(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return null;
  const sheets = build(gl, VERTEX, FRAGMENT), door = build(gl, `#version 300 es\nin vec2 corner; void main() { gl_Position = vec4(corner * 2. - 1., 0., 1.); }`, DOOR);
  const [across, down] = NET, points: number[] = [], net: number[] = [];
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    points.push(i / across, j / down);
    if (i < across && j < down) { const a = j * (across + 1) + i, b = a + across + 1; net.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(net), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Plain paper until its picture is here.
  const empty = () => {
    const made = texture(gl, 1, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([225]));
    return made;
  };
  const pictures = [...projects, null, null].map(empty); // then the flower, then the room
  const fill = (i: number, picture: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pictures[i]);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  // Only the flower, waiting for its sentence. Same petal as Logo.tsx.
  const sheet = document.createElement("canvas"), c = sheet.getContext("2d")!;
  sheet.width = 720;
  sheet.height = 480;
  c.fillRect(0, 0, 720, 480);
  c.translate(360, 240);
  c.scale(1.45, 1.45);
  c.fillStyle = "#fff";
  const petal = new Path2D("M0-20C14-37 13-69 36-89C61-111 100-96 100-62C100-29 72-22 48-15Q30-10 20 0Z");
  for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.fill(petal); }
  fill(BLANK, sheet);
  for (const { program, at } of [sheets, door]) {
    gl.useProgram(program);
    gl.uniform1i(at("noise"), 0);
    gl.uniform1i(at("art"), 1);
    gl.uniform1i(at("room"), 2);
  }
  return { gl, sheets, door, pictures, fill };
}

export default function Projects() {
  const track = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const $ = <T extends HTMLElement>(what: string) => [...stage.current!.querySelectorAll<T>(what)];
    const rows = $("li"), [list] = $("ol"), [panel] = $(".v3-list"), [slot] = $<HTMLAnchorElement>(".v3-print"), [caption] = $(".v3-passing"), [way] = $(".v3-way"), [words] = $(".v3-door");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, small = matchMedia(ROOMLESS), stop = new AbortController(), { signal } = stop;
    const page = track.current!.closest<HTMLElement>(".v3")!, root = document.documentElement, sheet = canvas.current!;
    const folder = page.querySelector<HTMLElement>(".v3-item:last-child");
    let at = NaN, speed = 0, frame = 0, before = 0, row = -1, passing = -1, loupe = 0, gust = 0, air = 0, spin = 0, playing = false, turning = 0, aside = "", lens: [number, number] | null = null, ready: ReturnType<typeof press> = null;
    let look = [0, 0], seen = [0, 0];
    // Sizes only change when the window does, so they're measured once.
    let w = 0, h = 0, wide = true, ratio = 1, home = { x: 0, y: 0, w: 1, h: 1 }, edge = 0, arch = { x: 0, y: 0, w: 1, h: 1 };
    const measure = () => {
      w = sheet.clientWidth;
      h = sheet.clientHeight;
      wide = innerWidth > 720;
      ratio = density();
      home = { x: slot.offsetLeft + slot.offsetWidth / 2, y: slot.offsetTop + slot.offsetHeight / 2, w: slot.offsetWidth, h: slot.offsetHeight };
      edge = wide ? list.offsetLeft + list.offsetWidth + 12 : 0;
      arch = { x: way.offsetLeft + way.offsetWidth / 2, y: way.offsetTop + way.offsetHeight, w: way.offsetWidth, h: way.offsetHeight };
      sheet.width = Math.round(w * ratio);
      sheet.height = Math.round(h * ratio);
    };

    const wanted = () => {
      const u = -track.current!.getBoundingClientRect().top / innerHeight;
      return Math.min(small.matches ? LISTED : END, Math.max(-0.01, calm && u > 1.3 ? Math.max(1.3, u) + SKIP : u));
    };

    const pick = (i: number) => {
      if (i === row) return;
      row = i;
      rows.forEach((el, k) => {
        el.toggleAttribute("data-on", k === i);
        el.toggleAttribute("data-after", k > i);
        el.querySelector("button")!.setAttribute("aria-expanded", String(k === i));
      });
      list.style.setProperty("--at", String(i));
      slot.href = projects[i].live ?? projects[i].code;
      slot.style.setProperty("--picture", `url(/draft/prints/${projects[i].slug}.webp)`);
    };

    const render = () => {
      const u = at, dark = clamp((u - 0.62) / 0.75), landed = clamp((u - WOUND) / (LANDED - WOUND)), wound = calm ? clamp((u - LISTED) / 0.4) : clamp((u - LISTED) / (DISC - LISTED));
      const leaf = clamp((u - DISC + 0.12) / (SHUT - DISC)), open = swing((u - SHUT) / (OPEN - SHUT));
      const box = track.current!.getBoundingClientRect();
      root.toggleAttribute("data-night", dark > 0.8 && box.bottom > 48);
      const shown = clamp((landed - 0.72) / 0.28) * (1 - clamp(wound / 0.16));
      panel.style.opacity = String(shown);
      panel.style.visibility = shown ? "visible" : "hidden";
      const said = clamp((open - 0.35) / 0.5);
      words.style.opacity = String(said);
      words.style.visibility = said ? "visible" : "hidden";
      words.style.setProperty("--rise", `${(1 - said) * 22}px`);
      way.style.pointerEvents = open > 0.3 ? "auto" : "none";

      // Where the wheel is, counted in projects. Every blade holds still for a moment before the next one comes round.
      const raw = Math.min(LAST, Math.max(0, (u - LANDED) / EACH)), whole = Math.floor(raw), turned = Math.min(LAST, whole + drop((raw - whole - HOLD) / (1 - 2 * HOLD)));
      const pos = calm ? Math.round(raw) : turned;
      pick(Math.round(pos));
      const say = wound > 0.6 ? "Shoes off. The beanbag is mine." : projects[row].aside;
      if (say !== aside) track.current!.dataset.aside = aside = say;

      // The newest is the last to come round, and the first in the list.
      const s = calm ? 0 : (LAST + 1.2) * (1 - wind(clamp((u - 0.5) / (WOUND - 0.5))));
      const front = Math.min(LAST, Math.max(0, Math.round(s))), named = calm ? 0 : clamp((u - 1.05) / 0.25) * (1 - clamp(landed / 0.2));
      caption.style.opacity = String(named * (1 - clamp((Math.abs(s - front) - 0.3) / 0.2)));
      if (front !== passing) { passing = front; caption.firstElementChild!.textContent = projects[front].name; caption.lastElementChild!.textContent = projects[front].when; }

      if (!ready || !w || box.top > innerHeight || box.bottom < 0) return;
      const { gl, sheets: { program, at: spot }, door, pictures } = ready, liquid = page.dataset.look === "liquid", css = getComputedStyle(root);
      const rgb = (name: string) => css.getPropertyValue(name).trim().match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16) / 255) as [number, number, number];
      const night = rgb("--night"), print = rgb("--print"), white = rgb("--sheet"), H = sheet.height;
      gl.viewport(0, 0, sheet.width, H);
      gl.disable(gl.SCISSOR_TEST);
      if (dark < 1) gl.clearColor(0, 0, 0, 0); else gl.clearColor(...night, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(spot("size"), w, h);
      gl.uniform2f(spot("full"), sheet.width, H);
      gl.uniform3f(spot("ink"), ...print);
      gl.uniform3f(spot("paper"), ...white);
      gl.uniform3f(spot("night"), ...night);
      gl.uniform1f(spot("liquid"), liquid ? 1 : 0);
      gl.uniform1f(spot("ratio"), ratio);
      const count = NET[0] * NET[1] * 6, dots = liquid ? dot(ratio) : dot(ratio, 1);
      if (dark > 0 && dark < 1) {
        gl.uniform1f(spot("dark"), dark);
        gl.uniform1f(spot("cell"), dot(ratio, wide ? 3 : 2));
        gl.uniform1f(spot("far"), -1);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }

      // The sheets spin into the middle of the door, and what's left is a record.
      const eye = { x: arch.x - w / 2, y: arch.y - arch.h + arch.w / 2 - h / 2 }, pull = calm ? wound : whirl(wound), made = clamp((wound - 0.42) / 0.58);
      const disc = 0.36 * mix(1.5, 1, rise(leaf)) * drop(made);
      if (disc > 0) {
        const x0 = arch.x - arch.w * 1.3, y0 = arch.y - arch.h * 1.25, x1 = arch.x + arch.w * 1.5, y1 = h;
        gl.useProgram(door.program);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.max(0, x0 * ratio), Math.max(0, (h - y1) * ratio), (x1 - Math.max(0, x0)) * ratio, (y1 - Math.max(0, y0)) * ratio);
        gl.uniform3f(door.at("ink"), ...print);
        gl.uniform3f(door.at("paper"), ...white);
        gl.uniform4f(door.at("door"), arch.x, arch.y, arch.w, arch.h);
        gl.uniform2f(door.at("full"), w, h);
        gl.uniform2f(door.at("look"), seen[0] * 0.035, seen[1] * 0.02);
        gl.uniform1f(door.at("liquid"), liquid ? 1 : 0);
        gl.uniform1f(door.at("cell"), dots);
        gl.uniform1f(door.at("ratio"), ratio);
        gl.uniform1f(door.at("disc"), disc);
        gl.uniform1f(door.at("spin"), spin + pull * 9 + (u - DISC) * 3);
        gl.uniform1f(door.at("leaf"), leaf);
        gl.uniform1f(door.at("swing"), open);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, pictures[BLANK + 1]);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pictures[BLANK]);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        gl.disable(gl.SCISSOR_TEST);
        gl.useProgram(program);
      }
      if (wound >= 1) return;

      // Where the sheets come from. After that, the wheel: its middle is behind the list, and only 1 blade is ever all the way out.
      const from = u < 1.6 ? folder?.getBoundingClientRect() : null, top = box.top > 0 ? box.top : 0;
      const start = { x: from ? from.left + from.width / 2 - w / 2 : 0, y: from ? from.top + from.height * 0.2 - top - h / 2 : 0, w: from ? from.width * 0.78 : 200 };
      const reach = wide ? home.x - w * 0.17 : home.h * 0.5 + h * 0.42, hub = wide ? { x: home.x - reach - w / 2, y: home.y - h / 2 } : { x: home.x - w / 2, y: home.y + reach - h / 2 };
      const roll = Math.min(w * (wide ? 0.27 : 0.5), h * 0.5), far = roll * 3.4, radius = 1.04, step = Math.min(h * 0.135, roll * 0.36);
      const placed = [...projects, null].map((_, i) => {
        const place = i === BLANK ? -1 : i, order = LAST - place; // the oldest is the first one out
        const out = OUT + order * 0.034, up = calm ? 1 : rise((u - out) / 0.13), f = calm ? 1 : fly((u - out - 0.1) / 0.75);
        const l = calm ? 1 : drop((landed - order * 0.025) / 0.75), d = place - s;
        // Paper never flies straight. It swings from side to side, noses down, and slides back.
        const loose = f * (1 - l) * (1 - 0.45 * clamp(1 - Math.abs(d))) + 1.1 * Math.sin(Math.PI * clamp(f)) * (1 - l), sway = u * 5.2 + i * 2.4 + air * 0.35;
        const yaw = (d * TURN * f - near(d * TURN * f) + near(d * TURN * f) * (1 - l)) + Math.sin(sway * 0.8 + 1) * 13 * loose, th = (d * TURN * f * Math.PI) / 180;
        const r = radius * f * (1 - l);
        // On the wheel.
        const blade = near((place - pos) * BLADE), away = Math.abs(blade) / BLADE, focus = clamp(1 - away) * l;
        const angle = blade + (1 - l) * 70 - pull * pull * 620, a = (angle * Math.PI) / 180, long = mix(reach, arch.w * 0.1, pull);
        const cx = mix(hub.x, eye.x, pull), cy = mix(hub.y, eye.y, pull);
        const big = mix(home.w * mix(0.94, 1, clamp(1 - away)), arch.w * 0.62, pull), size = mix(mix(start.w, roll, f), big, l);
        const wx = wide ? cx + Math.cos(a) * long : cx + Math.sin(a) * long, wy = wide ? cy + Math.sin(a) * long : cy - Math.cos(a) * long;
        const x = mix(start.x * (1 - f) + (Math.sin(th) * r + Math.sin(sway) * 0.13 * loose) * size, wx, l);
        const y = mix((start.y + (0.36 - 0.72 * up) * start.w) * (1 - f) + (d * step + Math.cos(sway * 2) * 0.05 * loose * size) * f, wy, l);
        const z = (Math.cos(th) - 1) * r * size, tilt = f * (1 - l);
        const flap = calm ? 0 : (0.03 + 0.075 * gust) * loose + (0.012 + 0.03 * gust) * l * clamp(away * 1.6) + 0.05 * pull;
        const turn = mix((TILT * 0.8 + Math.cos(sway) * 11) * tilt + Math.sin(i * 4.7 + 1) * 2.4 * (1 - f), angle, l);
        return {
          i, up, f, l, flap, focus: focus * (1 - pull), phase: sway * 1.6 + air,
          bend: (r > 0.02 ? Math.min(1 / radius, r / radius) * tilt : 0) + 1.6 * pull,
          curl: (0.3 + 0.25 * Math.sin(i * 3)) * loose + 0.45 * l * clamp(away * 1.4),
          depth: l > 0.5 ? 1e5 - away * 10 : f > 0.02 ? z : -1e5 + order,
          place: new DOMMatrix(`translate3d(${x}px,${y}px,${z}px) rotateX(${TILT * tilt + Math.sin(sway * 1.1 + 2) * 20 * loose}deg) rotateZ(${turn}deg) rotateY(${yaw}deg) scale(${size})`),
          // What can't be seen isn't drawn.
          gone: up <= 0 || (l === 1 && (wide ? x + size * 0.62 < edge - w / 2 : false)) || Math.abs(y) > h / 2 + size * 0.65 || x > w / 2 + size * 0.65,
        };
      }).sort((p, q) => p.depth - q.depth);
      gl.activeTexture(gl.TEXTURE1);
      gl.uniform1f(spot("far"), far);
      gl.uniform1f(spot("cell"), dots);
      const covers = ratio * drop(landed) * (1 - clamp(wound / 0.25));
      gl.uniform2f(spot("veil"), wide ? edge * covers : 0, wide ? 0 : (h - list.offsetTop) * covers);
      gl.uniform1f(spot("seen"), (calm ? clamp((dark - 0.7) / 0.3) : 1) * (1 - clamp((pull - 0.55) / 0.45)) * 1.01);
      const mouth = (h / 2 - start.y) * ratio;
      for (const { i, up, f, l, bend, flap, phase, curl, focus, place, gone } of placed) {
        if (gone) continue;
        const wave = i * 1.9 + 0.5, corner = i * 2.1 + 0.7;
        gl.bindTexture(gl.TEXTURE_2D, pictures[i]);
        gl.uniform1f(spot("mouth"), f < 0.02 && up < 1 ? mouth : -1e4);
        gl.uniform1f(spot("bend"), bend);
        gl.uniform4f(spot("air"), flap, phase, Math.cos(wave), Math.sin(wave));
        gl.uniform3f(spot("curl"), l > 0.5 ? 0.82 : Math.cos(corner), l > 0.5 ? 0.57 : Math.sin(corner), curl);
        gl.uniform1f(spot("focus"), l > 0.5 ? clamp((focus - 0.45) / 0.5) : 0);
        gl.uniform1f(spot("blank"), i === BLANK ? clamp((u - 1) / 2) * 0.72 : -1);
        gl.uniform3f(spot("lens"), lens ? lens[0] * ratio : 0, lens ? (h - lens[1]) * ratio : 0, i === row && focus > 0.97 ? loupe * (wide ? 92 : 62) * ratio : 0);
        gl.uniformMatrix4fv(spot("place"), false, place.toFloat32Array());
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
    };

    const tick = (now: number) => {
      // Nothing comes out of the last folder until it's open.
      const asks = wanted(), early = asks > OUT && asks < 1 && folder && folder.style.zIndex !== "100", goal = early ? OUT : asks, dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      // The same spring as the folders: it eases in and out, and never swings past.
      if (calm || Number.isNaN(at)) at = goal;
      const most = Math.max(1.4, Math.abs(goal - at) * 2.4);
      for (let left = dt; left > 0 && at !== goal; left -= 0.004) {
        const step = Math.min(left, 0.004);
        speed = Math.min(most, Math.max(-most, speed + (121 * (goal - at) - 22 * speed) * step));
        at += speed * step;
      }
      if (Math.abs(at - goal) < 0.0005 && Math.abs(speed) < 0.01) { at = goal; speed = 0; }
      let settled = at === goal && !early;
      // Air. Moving stirs it up, and it takes a moment to calm down again.
      if (!calm && at > OUT && at < DISC) {
        gust += (Math.min(1, Math.abs(speed) / 1.2) - gust) * (1 - Math.exp(-dt * (Math.abs(speed) > 0.05 ? 7 : 2.2)));
        air += dt * 4.5 * gust;
        if (gust > 0.02) settled = false; else gust = 0;
      }
      if (!calm && at > DISC - 0.3 && Math.abs(speed) > 0.02) spin += speed * dt * 2;
      // Point at the room and the record on its door starts to play.
      turning += ((playing && at > SHUT ? 3.4 : 0) - turning) * (1 - Math.exp(-dt * 3));
      spin += turning * dt;
      if (turning > 0.03) settled = false; else turning = 0;
      seen.forEach((was, i) => { const to = at > SHUT && !calm ? look[i] : 0; seen[i] = was + (to - was) * (1 - Math.exp(-dt * 6)); if (Math.abs(seen[i] - to) > 0.004) settled = false; });
      const open = lens ? 1 : 0;
      if (loupe !== open) { loupe = calm ? open : clamp(loupe + Math.sign(open - loupe) * dt * 6); settled = false; }
      render();
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); } };
    const scrolled = () => {
      // Far away from here there's nothing to do.
      const box = track.current!.getBoundingClientRect();
      if (box.top < innerHeight * 1.2 && box.bottom > -innerHeight || root.hasAttribute("data-night")) wake();
    };
    measure();
    wake();
    addEventListener("scroll", scrolled, { passive: true, signal });
    addEventListener("resize", () => { measure(); wake(); }, { signal });
    addEventListener("look", () => { if (!Number.isNaN(at)) render(); }, { signal });
    // The scroll turns the wheel, so choosing a row scrolls there.
    rows.forEach((el, i) => el.addEventListener("click", (e) => {
      if ((e.target as Element).closest("a")) return;
      const u = LANDED + EACH * i + (i ? 0 : 0.03) - (calm ? SKIP : 0);
      scrollTo({ top: scrollY + track.current!.getBoundingClientRect().top + u * innerHeight, behavior: calm ? "instant" : "smooth" });
    }, { signal }));
    const over = (e: PointerEvent) => { const top = stage.current!.getBoundingClientRect(); lens = [e.clientX - top.left, e.clientY - top.top]; wake(); }, leave = () => { lens = null; wake(); };
    if (!calm) {
      way.addEventListener("pointerenter", () => { playing = true; wake(); }, { signal });
      way.addEventListener("pointerleave", () => { playing = false; }, { signal });
    }
    slot.addEventListener("pointermove", over, { signal });
    slot.addEventListener("pointerdown", over, { signal });
    slot.addEventListener("pointerleave", leave, { signal });
    slot.addEventListener("pointercancel", leave, { signal });
    addEventListener("pointermove", (e) => { if (at < SHUT || Number.isNaN(at) || e.pointerType !== "mouse") return; look = [0.5 - e.clientX / innerWidth, 0.5 - e.clientY / innerHeight]; scrolled(); }, { passive: true, signal });

    // Nothing is loaded before you're on your way here. Pictures are unpacked off the main thread and handed over 1 per frame.
    const plain = () => stage.current?.classList.add("plain");
    const start = async () => {
      const raw = await fetch("/draft/face.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`face.bin: ${r.status}`); return r.arrayBuffer(); });
      if (signal.aborted) return;
      ready = press(sheet);
      if (!ready) return plain();
      const { gl, fill } = ready;
      texture(gl, 0, gl.NEAREST, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, NOISE, NOISE, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(raw, 0, NOISE * NOISE));
      sheet.dataset.ready = "";
      wake();
      const load = async (i: number, file: string) => {
        const picture = await fetch(`/draft/${file}.webp`, { signal }).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.blob(); }).then((blob) => createImageBitmap(blob));
        await new Promise(requestAnimationFrame);
        if (signal.aborted) return;
        fill(i, picture);
        picture.close();
        wake();
      };
      for (let i = LAST; i >= 0; i--) await load(i, `prints/${projects[i].slug}`);
      sheet.dataset.ready = "all";
      if (small.matches) await new Promise<void>((widened) => {
        const check = () => { if (!small.matches) { small.removeEventListener("change", check); widened(); } };
        small.addEventListener("change", check, { signal });
      });
      await load(BLANK + 1, "room");
    };
    const coming = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      coming.disconnect();
      start().catch((error) => { if (!signal.aborted) { console.error(error); if (!ready) plain(); } });
    }, { rootMargin: "350% 0px" });
    coming.observe(track.current!);

    return () => {
      stop.abort();
      coming.disconnect();
      cancelAnimationFrame(frame);
      root.removeAttribute("data-night");
    };
  }, []);

  return (
    <section className="v3-projects" ref={track} aria-label="Projects" style={{ "--screens": END + 1, "--roomless": LISTED + 1, "--skip": SKIP, "--early": 1 + FOLDER } as CSSProperties}>
      <span className="v3-stop" id="projects" style={{ "--at": LANDED + 0.03 } as CSSProperties} />
      <span className="v3-stop" id="room" style={{ "--at": OPEN + 0.1 } as CSSProperties} />
      <div className="v3-table" ref={stage}>
        <canvas ref={canvas} aria-hidden />
        <p className="v3-passing" aria-hidden><span /><small /></p>
        <div className="v3-list">
          <h2>Things I made to see if I could.</h2>
          <ol>
            <svg className="v3-arrow" viewBox="0 0 44 24" aria-hidden><path d="M1 13C12 10 25 11 41 12M31 3C34 7 38 10 42 12C37 14 33 18 31 22" /></svg>
            {projects.map((project, i) => (
              <li key={project.slug} style={{ "--i": i } as CSSProperties}>
                <button type="button">{project.name}</button><span>{project.when}</span>
                <div>
                  <p>{project.text}</p>
                  {project.live && <a href={project.live} target="_blank" rel="noreferrer">Try it</a>}
                  <a href={project.code} target="_blank" rel="noreferrer">Read the code</a>
                </div>
              </li>
            ))}
          </ol>
          <a className="v3-print" target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden />
        </div>
        <a className="v3-way" href={ROOM} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden />
        <div className="v3-door">
          <h2>Somewhere to sit down.</h2>
          <p>I built a room for my records. Flip through the crate, put one on, stay for a side.</p>
          <a href={ROOM} target="_blank" rel="noreferrer">Come in</a>
        </div>
      </div>
    </section>
  );
}
