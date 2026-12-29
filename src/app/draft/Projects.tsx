"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { bezier } from "./ease";
import { BAYER, INKS, NOISE, build, dot, texture } from "./gl";
import { projects } from "./projects";

const LAST = projects.length - 1, BLANK = projects.length; // the blank sheet comes out too: it's the next one
// The section's timeline, in screens of scroll. It starts early, on top of the last folder while that one is still open.
const OUT = 0.06, FOLDER = 0.43, WOUND = 2.35, LANDED = 3.0, END = 4.6;
const SKIP = 1.7; // with less motion there's no spiral, so this much of the timeline is cut
const TURN = 62, TILT = -9;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const fly = bezier(0.45, 0.05, 0.35, 1), rise = bezier(0.4, 0.1, 0.6, 0.9), wind = bezier(0.3, 0.15, 0.6, 0.95), drop = bezier(0.5, 0, 0.25, 1);
// How each sheet happens to lie in the pile: turned, and off center.
const lie = [...projects, null].map((_, i) => [Math.sin(i * 4.7 + 1) * 6, Math.sin(i * 2.9) * 0.045, Math.cos(i * 3.7) * 0.05]);

const VERTEX = `#version 300 es
in vec2 corner;
uniform mat4 place;
uniform vec2 size;
uniform float bend, turn;
out vec2 uv;
out float facing;
void main() {
  if (bend < -.5) { gl_Position = vec4(corner * 2. - 1., 0., 1.); return; } // the night behind the sheets
  uv = corner;
  float a = (uv.x - .5) * bend;
  vec3 p = bend > .001 ? vec3(sin(a) / bend, (uv.y - .5) * .7, (cos(a) - 1.) / bend) : vec3(uv.x - .5, (uv.y - .5) * .7, 0.);
  facing = cos(a + turn);
  vec4 q = place * vec4(p, 1.);
  gl_Position = vec4(q.xy / size * 2., 0., q.w);
  gl_Position.y *= -1.;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
in float facing;
uniform vec3 ink, paper, night, lens;
uniform vec2 full;
uniform float liquid, cell, dark, bend, mouth, seen, blank, ratio;
uniform sampler2D noise, art;
out vec4 color;
${BAYER}

void main() {
  vec2 f = gl_FragCoord.xy;
  float size = cell, near = lens.z > 0. && bend == 0. ? length(f - lens.xy) - lens.z : 1e4;
  if (near < 0.) size = 1.;
  ivec2 c = ivec2(f / size);
  float grain = liquid > .5 ? texelFetch(noise, c & ${NOISE - 1}, 0).r : bayer(c);
  if (bend < -.5) {
    // Night comes up from the bottom of the page, dot by dot.
    if (dark < 1. && clamp(dark * 2.1 - f.y / full.y * 1.1, 0., 1.) <= grain) discard;
    color = vec4(night, 1.);
    return;
  }
  if (f.y < mouth || seen <= grain) discard; // still inside the folder
  vec2 dx = dFdx(uv), dy = dFdy(uv), off = (vec2(c) + .5) * size - f, at = uv + dx * off.x + dy * off.y;
  // Printers check their dots with a loupe. This one also enlarges.
  if (near < 0.) at = mix(uv + dx * (lens.x - f.x) + dy * (lens.y - f.y), at, .52);
  vec2 room = (at - vec2(.03, .0405)) / vec2(.94, .919);
  bool inside = room == clamp(room, 0., 1.);
  float l = 1.;
  if (blank < 0.) { if (inside) l = texture(art, room).r; }
  else if (inside) l = 1. - texture(art, room).r * .95 * smoothstep(0., .35, blank - room.y); // still printing
  float lit = gl_FrontFacing ? mix(.5, 1., smoothstep(.1, .95, facing)) : 0.;
  // From behind it's plain paper, in the shade, with the picture just showing through.
  l = gl_FrontFacing ? l * lit : (.3 + .14 * l) * (.55 + .45 * -facing);
  l = clamp(l, 0., .999);
  vec2 rim = min(uv, 1. - uv) / vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y)));
  if (min(rim.x, rim.y) < ratio) l = 0.;
  if (abs(near) < ratio * .75) l = 0.;
  ${INKS}
  color = vec4(liquid > .5 ? purple : l > grain ? paper : ink, 1.);
}`;

function press(canvas: HTMLCanvasElement, prints: HTMLImageElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return null;
  const { program, at } = build(gl, VERTEX, FRAGMENT);
  // 1 sheet is 24 strips wide, so it can bend.
  const strip = new Float32Array(Array.from({ length: 25 }, (_, i) => [i / 24, 0, i / 24, 1]).flat());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const w = prints.naturalWidth / 3, h = prints.naturalHeight / 3;
  const pictures = [...projects, null].map((project, i) => {
    const sheet = document.createElement("canvas"), c = sheet.getContext("2d")!;
    sheet.width = w;
    sheet.height = h;
    if (project) c.drawImage(prints, (i % 3) * w, Math.floor(i / 3) * h, w, h, 0, 0, w, h);
    else {
      // Only the flower, waiting for its sentence. Same petal as Logo.tsx.
      c.fillRect(0, 0, w, h);
      c.translate(w / 2, h / 2);
      c.scale(h / 330, h / 330);
      c.fillStyle = "#fff";
      const petal = new Path2D("M0-20C14-37 13-69 36-89C61-111 100-96 100-62C100-29 72-22 48-15Q30-10 20 0Z");
      for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.fill(petal); }
    }
    const made = texture(gl, 1, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    return made;
  });
  gl.useProgram(program);
  gl.uniform1i(at("noise"), 0);
  gl.uniform1i(at("art"), 1);
  return { gl, at, pictures };
}

export default function Projects() {
  const track = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const $ = <T extends HTMLElement>(what: string) => [...stage.current!.querySelectorAll<T>(what)];
    const rows = $("li"), notes = $(".v3-about"), [list] = $("ol"), [arrow] = $(".v3-arrow"), [slot] = $<HTMLAnchorElement>(".v3-print"), [caption] = $(".v3-passing");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), { signal } = stop;
    const page = track.current!.closest<HTMLElement>(".v3")!, root = document.documentElement, sheet = canvas.current!;
    const folder = page.querySelector<HTMLElement>(".v3-item:last-child");
    let at = NaN, speed = 0, frame = 0, before = 0, row = -1, byScroll = -1, passing = -1, loupe = 0, lens: [number, number] | null = null, ready: ReturnType<typeof press> = null;
    const pile = [BLANK, ...projects.map((_, i) => LAST - i)]; // bottom to top
    const lifted = lie.map(() => 1); // 0 to 1: on its way from inside the pile to the top

    const wanted = () => {
      const u = -track.current!.getBoundingClientRect().top / innerHeight;
      return Math.min(END, Math.max(-0.01, calm && u > 1.3 ? Math.max(1.3, u) + SKIP : u));
    };

    const pick = (i: number) => {
      if (i === row) return;
      row = i;
      rows.forEach((el, k) => el.toggleAttribute("data-on", k === i));
      notes.forEach((el, k) => el.toggleAttribute("data-on", k === i));
      arrow.style.transform = `translateY(${rows[i].offsetTop + rows[i].offsetHeight / 2}px)`;
      slot.href = projects[i].live ?? projects[i].code;
      track.current!.dataset.aside = projects[i].aside;
      if (pile[pile.length - 1] !== i) lifted[i] = calm ? 0.5 : 0;
      wake();
    };

    const render = () => {
      const w = sheet.clientWidth, h = sheet.clientHeight, u = at, wide = innerWidth > 720;
      const dark = clamp((u - 0.62) / 0.75), landed = clamp((u - WOUND) / (LANDED - WOUND)), shown = clamp((landed - 0.72) / 0.28);
      root.toggleAttribute("data-night", dark > 0.8);
      list.parentElement!.style.opacity = String(shown);
      list.parentElement!.style.visibility = shown ? "visible" : "hidden";
      // The newest is the last to come round, and the first in the list.
      const s = calm ? 0 : (LAST + 1.2) * (1 - wind(clamp((u - 0.5) / (WOUND - 0.5))));
      const front = Math.min(LAST, Math.max(0, Math.round(s))), named = calm ? 0 : clamp((u - 1.05) / 0.25) * (1 - clamp(landed / 0.2));
      caption.style.opacity = String(named * (1 - clamp((Math.abs(s - front) - 0.3) / 0.2)));
      if (front !== passing) { passing = front; caption.firstElementChild!.textContent = projects[front].name; caption.lastElementChild!.textContent = projects[front].when; }

      const box = track.current!.getBoundingClientRect();
      if (!ready || box.top > innerHeight || box.bottom < 0) return;
      const { gl, at: spot, pictures } = ready, liquid = page.dataset.look === "liquid", css = getComputedStyle(root);
      const rgb = (name: string) => css.getPropertyValue(name).trim().match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16) / 255) as [number, number, number];
      const ratio = Math.min(3, Math.max(1, devicePixelRatio || 1));
      if (sheet.width !== Math.round(w * ratio) || sheet.height !== Math.round(h * ratio)) { sheet.width = Math.round(w * ratio); sheet.height = Math.round(h * ratio); }
      gl.viewport(0, 0, sheet.width, sheet.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(spot("size"), w, h);
      gl.uniform2f(spot("full"), sheet.width, sheet.height);
      gl.uniform3f(spot("ink"), ...rgb("--print"));
      gl.uniform3f(spot("paper"), ...rgb("--sheet"));
      gl.uniform3f(spot("night"), ...rgb("--night"));
      gl.uniform1f(spot("liquid"), liquid ? 1 : 0);
      gl.uniform1f(spot("ratio"), ratio);
      gl.uniform1f(spot("dark"), dark);
      if (dark > 0) {
        gl.uniform1f(spot("cell"), dot(ratio, wide ? 3 : 2));
        gl.uniform1f(spot("bend"), -1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4 + 46);
      }
      gl.uniform1f(spot("cell"), liquid ? dot(ratio) : dot(ratio, wide ? 2 : 1.34));

      // Where the sheets come from, and where they end up, from the middle of the screen.
      const from = folder?.getBoundingClientRect(), home = slot.getBoundingClientRect(), top = sheet.getBoundingClientRect();
      const start = { x: from ? from.left + from.width / 2 - w / 2 : 0, y: from ? from.top + from.height * 0.2 - top.top - h / 2 : 0, w: from ? from.width * 0.78 : 200 };
      const end = { x: home.left + home.width / 2 - w / 2, y: home.top + home.height / 2 - top.top - h / 2, w: home.width };
      const wound = Math.min(w * (wide ? 0.27 : 0.5), h * 0.5), radius = 1.04, step = Math.min(h * 0.135, wound * 0.36);
      const sheets = lie.map(([turned, dx, dy], i) => {
        const place = i === BLANK ? -1 : i, order = LAST - place; // the oldest is the first one out
        const out = OUT + order * 0.034, up = calm ? 1 : rise((u - out) / 0.13), f = calm ? 1 : fly((u - out - 0.1) / 0.75);
        const l = calm ? 1 : drop((landed - order * 0.03) / 0.7), d = place - s;
        let angle = d * TURN * f;
        if (l > 0) angle = (angle - Math.round(angle / 360) * 360) * (1 - l);
        const r = radius * f * (1 - l), size = mix(mix(start.w, wound, f), end.w, l), th = (angle * Math.PI) / 180;
        // Going to the top of the pile: out to the side, then back down on it.
        const t = lifted[i], away = i === BLANK || t >= 1 ? 0 : Math.sin(Math.PI * rise(t)), on = l * (i === row ? drop(t) : 1);
        const flat = i === row ? 1 - 0.85 * on : 1;
        const x = mix(start.x * (1 - f), end.x + (dx * flat + (wide ? -0.5 : 0.62) * away) * end.w, l);
        const y = mix((start.y + (0.36 - 0.72 * up) * start.w) * (1 - f) + d * step * f, end.y + dy * flat * end.w, l);
        const tilt = f * (1 - l), z = (Math.cos(th) - 1) * r * size;
        return {
          i, u: out, up, f, l, th, z, bend: r > 0.02 ? Math.min(1 / radius, r / radius) * tilt : 0,
          depth: l > 0.5 ? 1e5 + pile.indexOf(i) : f > 0.02 ? z : -1e5 + order,
          place: new DOMMatrix(`perspective(${wound * 3.4}px) translate3d(${x}px,${y}px,0) rotateX(${TILT * tilt}deg) rotateZ(${TILT * tilt * 0.8}deg)
            translate3d(${Math.sin(th) * r * size}px,0,${z}px) rotateZ(${turned * flat * l + away * 5 + (1 - f) * turned * 0.4}deg) rotateY(${angle}deg) scale(${size})`),
        };
      }).sort((a, b) => a.depth - b.depth);
      gl.activeTexture(gl.TEXTURE1);
      const mouth = (h / 2 - start.y) * ratio;
      for (const { i, up, f, l, th, bend, place } of sheets) {
        if (up <= 0) continue;
        gl.bindTexture(gl.TEXTURE_2D, pictures[i]);
        gl.uniform1f(spot("mouth"), f < 0.02 && up < 1 ? mouth : -1e4);
        gl.uniform1f(spot("seen"), calm ? clamp((dark - 0.7) / 0.3) * 1.01 : 1.01);
        gl.uniform1f(spot("bend"), Math.max(0, bend));
        gl.uniform1f(spot("turn"), th);
        gl.uniform1f(spot("blank"), i === BLANK ? clamp((u - 1) / 2) * 0.72 : -1);
        gl.uniform3f(spot("lens"), lens ? (lens[0] - top.left) * ratio : 0, lens ? (h - lens[1] + top.top) * ratio : 0, i === row && l === 1 ? loupe * (wide ? 84 : 62) * ratio : 0);
        gl.uniformMatrix4fv(spot("place"), false, place.toFloat32Array());
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 50);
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
      const asked = Math.min(LAST, Math.floor(clamp((at - LANDED) / (END - LANDED - 0.1)) * projects.length));
      if (asked !== byScroll) { byScroll = asked; pick(asked); }
      lifted.forEach((t, i) => {
        if (t >= 1) return;
        lifted[i] = Math.min(1, t + dt / 0.62);
        // Halfway, while it's clear of the others, it goes on top.
        if (lifted[i] >= 0.5 && t < 0.5 || calm) { pile.splice(pile.indexOf(i), 1); pile.push(i); if (row !== i && lifted[row] >= 0.5) { pile.splice(pile.indexOf(row), 1); pile.push(row); } }
        settled = false;
      });
      const open = lens ? 1 : 0;
      if (loupe !== open) { loupe = calm ? open : clamp(loupe + Math.sign(open - loupe) * dt * 6); settled = false; }
      render();
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); } };
    wake();
    addEventListener("scroll", wake, { passive: true, signal });
    addEventListener("resize", () => { const was = Math.max(0, row); row = -1; pick(was); wake(); }, { signal });
    addEventListener("look", () => { if (!Number.isNaN(at)) render(); }, { signal });
    rows.forEach((el, i) => {
      el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pick(i); }, { signal });
      el.addEventListener("focusin", () => pick(i), { signal });
      el.addEventListener("click", () => pick(i), { signal });
    });
    const look = (e: PointerEvent) => { lens = [e.clientX, e.clientY]; wake(); }, leave = () => { lens = null; wake(); };
    slot.addEventListener("pointermove", look, { signal });
    slot.addEventListener("pointerdown", look, { signal });
    slot.addEventListener("pointerleave", leave, { signal });
    slot.addEventListener("pointercancel", leave, { signal });

    const prints = new Image();
    prints.src = "/draft/prints.webp";
    Promise.all([
      fetch("/draft/face.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`face.bin: ${r.status}`); return r.arrayBuffer(); }),
      prints.decode(),
    ]).then(([raw]) => {
      if (signal.aborted) return;
      ready = press(sheet, prints);
      if (!ready) return stage.current!.classList.add("plain");
      const { gl } = ready;
      texture(gl, 0, gl.NEAREST, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, NOISE, NOISE, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(raw, 0, NOISE * NOISE));
      sheet.dataset.ready = "";
      wake();
    }).catch((error) => { if (!signal.aborted) { console.error(error); stage.current?.classList.add("plain"); } });

    return () => {
      stop.abort();
      cancelAnimationFrame(frame);
      root.removeAttribute("data-night");
    };
  }, []);

  return (
    <section className="v3-projects" id="projects" ref={track} aria-label="Projects" style={{ "--screens": END + 1, "--skip": SKIP, "--early": 1 + FOLDER } as CSSProperties}>
      <div className="v3-table" ref={stage}>
        <canvas ref={canvas} aria-hidden />
        <p className="v3-passing" aria-hidden><span /><small /></p>
        <div className="v3-list">
          <h2>Things I made to see if I could.</h2>
          <ol>
            <svg className="v3-arrow" viewBox="0 0 44 24" aria-hidden><path d="M1 13C12 10 25 11 41 12M31 3C34 7 38 10 42 12C37 14 33 18 31 22" /></svg>
            {projects.map((project) => <li key={project.slug}><button type="button">{project.name}</button><span>{project.when}</span></li>)}
          </ol>
          <a className="v3-print" target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden />
          {projects.map((project) => (
            <div key={project.slug} className="v3-about">
              <p>{project.text}</p>
              {project.live && <a href={project.live} target="_blank" rel="noreferrer">Try it</a>}
              <a href={project.code} target="_blank" rel="noreferrer">Read the code</a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
