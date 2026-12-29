"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Ink from "./Ink";
import { COVERS } from "./covers";
import { bezier } from "./ease";
import { BAYER, INKS, NOISE, build, density, dot, texture } from "./gl";
import { jobs } from "./jobs";

const LAST = jobs.length - 1, LEAD = 0.45, SPAN = LAST + LEAD * 2;
const MONTHS = 60;
const STREAK = 1.5; // how far a cover's ink can run past its left edge, in folder widths
const travel = bezier(0.4, 0.12, 0.6, 0.88); // from 1 folder to the next: leaves right away, never rushes the middle
const settle = bezier(0.35, 0.2, 0.55, 0.95); // opening and closing
const REST = 0.05; // how much of the way a folder holds still on each side
const PULL = 10; // how eagerly the folders follow the scroll
const SPEED = 1.5; // the most folders per second that can go by, unless you jump far
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// Every part of a folder is 1 flat sheet, and every dot of it is 1 flat ink, on the same grid as the hero's portrait.
const VERTEX = `#version 300 es
in vec2 corner;
uniform mat4 place;
uniform vec4 box; // the part inside its folder: left, top, right, bottom
uniform vec2 size, center;
uniform float run;
out vec2 uv;
void main() {
  uv = corner * .5 + .5;
  uv.x = mix(-run, 1., uv.x);
  vec4 p = place * vec4(mix(box.xy, box.zw, uv), 0., 1.);
  gl_Position = vec4((p.xy + center * p.w) / size * 2. - p.w, 0., p.w);
  gl_Position.y *= -1.;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform vec4 box;
uniform vec3 ink, paper;
uniform float wind, radius, liquid, cell;
uniform int part; // 0 the back with its tab, 1 a sheet of paper, 2 the cover
uniform sampler2D noise, art, type;
out vec4 color;
${BAYER}

float round2(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

void main() {
  vec2 all = box.zw - box.xy, p = uv * all;
  ivec2 c = ivec2(gl_FragCoord.xy / cell);
  float grain = liquid > .5 ? texelFetch(noise, c & ${NOISE - 1}, 0).r : bayer(c), other = liquid > .5 ? texelFetch(noise, (c + ivec2(47, 71)) & ${NOISE - 1}, 0).r : grain;
  // Every pixel of a dot reads the same point of the picture, so the dots stay square.
  vec2 off = (vec2(c) + .5) * cell - gl_FragCoord.xy, at = uv + dFdx(uv) * off.x + dFdy(uv) * off.y;
  float l, there = 1., d, words = 0., title = 0., level = max(0., log2(length(dFdx(uv)) * 1024.));
  if (part == 0) {
    float tab = all.x * .095;
    d = round2(p - vec2(all.x * .5, (all.y + tab) * .5), vec2(all.x, all.y - tab) * .5, radius);
    d = min(d, round2(p - vec2(all.x * .2, tab), vec2(all.x * .2, tab), radius));
    l = liquid > .5 ? .68 : 1.;
    words = textureLod(type, uv, level).r;
  } else if (part == 1) {
    d = round2(p - all * .5, all * .5, radius * .3);
    l = 1.;
    words = textureLod(type, uv, level).r;
  } else {
    // Out of focus, every row of the cover runs off to the left, like the portrait does.
    d = round2(p - all * .5, all * .5, radius);
    float edge = mix(-.12, .6, wind), far = max(0., edge - at.x), run = far * far / (far + .07);
    float row = sin(uv.y * 41.) * .5 + sin(uv.y * 17. + 2.) * .5, soft = min(run * .035, .022), sum = 0., most = 0.;
    float loose = smoothstep(.0, .35, wind), keep = exp(-pow(run / (.62 * loose * loose * (1. + .5 * row) + 1e-3), 2.)); // the streak grows out of the edge
    there = uv.x > 0. ? mix(1., keep, loose) : keep * smoothstep(0., .1, loose);
    if (there < .03) discard;
    vec2 m = vec2(at.x + run * .93, at.y), name = uv - at;
    // Most of a streak is bare page, and a sharp cover needs 1 look at the picture. Only the rest is worth blurring.
    int reach = there < other ? -1 : soft * 720. < .6 ? 0 : 3;
    for (int i = -reach; i <= reach; i++) {
      float w = exp(-float(i * i) * .22);
      vec2 q = clamp(m + vec2(-float(i) * soft * .7, float(i) * soft), vec2(.004), vec2(.996));
      // The picture goes dark at the foot, where the name is.
      float foot = 1. - .88 * smoothstep(.62, .93, q.y + .12 * (q.x - 1.));
      sum += w * textureLod(art, q, level * .7).r * foot;
      if (q.y > .72) title += w * smoothstep(.3, .6, textureLod(type, q + name, level).r);
      most += w;
    }
    l = sum / max(most, .001);
    title /= max(most, .001);
    if (uv.x < radius / all.x || loose > 0.) d = mix(d, min(d, max(-uv.y, uv.y - 1.) * all.y), uv.x < 0. ? step(1e-4, loose) : uv.x < .3 ? loose : 0.);
    if (liquid > .5) l = mix(l, min(l, .3 + l * .35), 1. - exp(-run * 5.));
  }
  float line = step(-d, max(1e-3, fwidth(d)) * cell);
  if (d > 0. || there < .03) discard;
  // A hairline around each part, so 2 of them never run together.
  if (part == 2) l = mix(l, liquid > .5 ? .5 : 1., line * step(.02, uv.x) * step(.5, there)); else words = max(words, line);
  l = clamp(l, 0., .999);
  if (there < other) title = 0.;
  if (there < other) l = liquid > .5 ? 0. : .999; // bare page, without its grid: nothing shows through a picture
  ${INKS}
  // Type stays smooth. Only pictures are dithered.
  color = vec4(mix(liquid > .5 ? purple : l > grain ? paper : ink, liquid > .5 ? inks[0] : ink, words), 1.);
  color.rgb = mix(color.rgb, liquid > .5 ? inks[4] : paper, title);
}`;

/** The words on a part, as a picture for the shader: white where there's ink. */
function set(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const sheet = document.createElement("canvas");
  sheet.width = width;
  sheet.height = height;
  const c = sheet.getContext("2d")!;
  c.fillRect(0, 0, width, height);
  c.fillStyle = "#fff";
  draw(c);
  return sheet;
}
function wrap(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, height: number) {
  let line = "";
  for (const word of text.split(" ")) {
    if (line && c.measureText(`${line} ${word}`).width > width) { c.fillText(line, x, y); y += height; line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  c.fillText(line, x, y);
  return y + height;
}

/** A company's logo, light on black. logos.png holds them side by side: from the first site, and OMEGALabs' from its GitHub. */
const mark = (logos: HTMLImageElement, logo: number) => set(720, 518, (c) => {
  const size = logos.naturalHeight, big = 350;
  c.drawImage(logos, logo * size, 0, size, size, 360 - big / 2, 30, big, big);
});

function press(canvas: HTMLCanvasElement, logos: HTMLImageElement, serif: string, mono: string) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return null;
  const covers = build(gl, `#version 300 es\nin vec2 corner; void main() { gl_Position = vec4(corner, 0., 1.); }`, COVERS), { program, at } = build(gl, VERTEX, FRAGMENT);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const picture = (sheet: HTMLCanvasElement) => {
    const made = texture(gl, 2, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    return made;
  };
  const target = gl.createFramebuffer();
  gl.useProgram(covers.program);
  gl.uniform1i(covers.at("mark"), 2);
  gl.uniform2f(covers.at("size"), 720, 518);
  const folders = jobs.map((job, i) => {
    const art = texture(gl, 1, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 720, 518, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    const logo = picture(mark(logos, job.logo));
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, art, 0);
    gl.viewport(0, 0, 720, 518);
    gl.uniform1i(covers.at("which"), i);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE1);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.deleteTexture(logo);
    return {
      art,
      back: picture(set(1024, 916, (c) => { c.font = `28px ${mono}`; c.fillText(job.when, 32, 60); })),
      cover: picture(set(1024, 737, (c) => { c.font = `92px ${serif}`; c.textAlign = "right"; c.letterSpacing = "-3px"; c.fillText(job.company, 980, 690); })),
      sheets: (job.sheets.length > 1 ? job.sheets : [null, ...job.sheets]).map((sheet) => picture(set(1024, 846, (c) => {
        if (!sheet) return;
        c.font = `66px ${serif}`;
        const y = wrap(c, sheet.title, 56, 108, 900, 80);
        c.font = `41px ${serif}`;
        wrap(c, sheet.text, 56, y + 6, 900, 62);
      }))),
    };
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(program);
  gl.uniform1i(at("noise"), 0);
  gl.uniform1i(at("art"), 1);
  gl.uniform1i(at("type"), 2);
  return { gl, at, folders };
}

export default function Folders() {
  const track = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), cursor = useRef<HTMLElement>(null);

  useEffect(() => {
    const items = [...stage.current!.querySelectorAll<HTMLElement>(".v3-item")];
    const notes = [...stage.current!.querySelectorAll<HTMLElement>(".v3-note")];
    const bars = [...stage.current!.querySelectorAll<HTMLElement>(".v3-bar")];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), { signal } = stop;
    const page = stage.current!.closest<HTMLElement>(".v3")!, sheet = canvas.current!;
    let at = NaN, speed = 0, frame = 0, before = 0, front = -1, hovered = -1, ready: ReturnType<typeof press> = null;
    const held = jobs.map(() => 0); // 1 while the cursor is on a folder that isn't open: it comes into focus

    // Where the scroll is, counted in folders: 0 is the first one, 1.5 is halfway from the second to the third.
    const wanted = () => {
      const box = track.current!.getBoundingClientRect();
      return Math.min(1, Math.max(0, -box.top / (box.height - innerHeight))) * SPAN - LEAD;
    };

    const print = (order: number[], places: DOMMatrix[], open: number[], wind: number[], width: number) => {
      const box = sheet.getBoundingClientRect();
      if (!ready || box.bottom < 0 || box.top > innerHeight) return;
      const { gl, at: spot, folders } = ready, liquid = page.dataset.look === "liquid", css = getComputedStyle(page);
      const rgb = (name: string) => css.getPropertyValue(name).trim().match(/[\da-f]{2}/gi)!.map((n) => parseInt(n, 16) / 255) as [number, number, number];
      const ratio = density();
      const w = sheet.clientWidth, h = sheet.clientHeight, height = width * 0.8;
      if (sheet.width !== Math.round(w * ratio) || sheet.height !== Math.round(h * ratio)) { sheet.width = Math.round(w * ratio); sheet.height = Math.round(h * ratio); }
      gl.viewport(0, 0, sheet.width, sheet.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(spot("size"), w, h);
      gl.uniform2f(spot("center"), items[0].offsetLeft, items[0].offsetTop);
      gl.uniform3f(spot("ink"), ...rgb("--ink"));
      gl.uniform3f(spot("paper"), ...rgb("--paper"));
      gl.uniform1f(spot("liquid"), liquid ? 1 : 0);
      gl.uniform1f(spot("cell"), liquid ? dot(ratio) : dot(ratio, w > 720 ? 2 : 1.34));
      gl.uniform1f(spot("radius"), width * 0.028);
      const part = (kind: number, place: DOMMatrix, [x0, y0, x1, y1]: number[], type: WebGLTexture) => {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, type);
        gl.uniform1i(spot("part"), kind);
        gl.uniformMatrix4fv(spot("place"), false, place.toFloat32Array());
        gl.uniform4f(spot("box"), x0, y0, x1, y1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      for (const i of order) {
        const o = open[i], folder = folders[i], x = width / 2, y = height / 2, two = jobs[i].sheets.length > 1;
        gl.uniform1f(spot("run"), 0);
        part(0, places[i], [-x, -y - width * 0.095, x, y], folder.back);
        const paper = [-x * 0.9, -y * 0.93, x * 0.9, y * 0.93];
        // The sheets slide up out of the folder as it opens.
        part(1, places[i].translate(-width * (two ? 0.08 : 0.035) * o, -height * (two ? 0.56 : 0.34) * o, 1).rotate(0, 0, -1 - o * 3), paper, folder.sheets[0]);
        part(1, places[i].translate(width * 0.09 * o, -height * 0.27 * o, 2).rotate(0, 0, 1 + o * 2), paper, folder.sheets[1]);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, folder.art);
        gl.uniform1f(spot("run"), wind[i] > 0.01 ? STREAK : 0);
        gl.uniform1f(spot("wind"), wind[i]);
        part(2, places[i].translate(0, y, 4).rotate(-3 - o * 22, 0, 0), [-x, -height * 0.9, x, 0], folder.cover);
      }
    };

    const render = (moving: number) => {
      const near = Math.min(LAST, Math.max(0, Math.round(at))), off = Math.min(at, LAST) - near; // the last one stays open: Projects.tsx takes sheets out of it
      const low = Math.min(LAST, Math.max(0, Math.floor(at))), position = Math.min(LAST, low + travel(Math.max(0, at - low)));
      // It closes over the first half of the way and the next one opens over the second half. Lifting off and folding shut overlap.
      const open = 1 - Math.min(1, Math.max(0, (Math.abs(off) - REST) / (0.5 - REST)));
      const focus = settle(open), hinge = settle((open - 0.3) / 0.7);
      const wide = innerWidth > 720, width = items[0].offsetWidth;

      const places = items.map((item, i) => {
        const d = i - position, show = i === near, t = show ? focus : 0, rest = 1 - t;
        const z = -d * 0.62 - (show ? 0 : Math.sign(i - near) * (wide ? 0.95 : 0.8) * focus);
        // The others step out of the way of the open folder and its text.
        const away = show ? 0 : Math.sign(i - near) * focus * width;
        const place = new DOMMatrix(`perspective(${width * 3.82 * (1 + 2 * t)}px)
          translate3d(${away * (wide ? 0.42 : 0.3) - (wide ? width * 0.62 * t : 0)}px,${away * (wide ? 0.5 : 0) + width * 0.12 * t}px,0)
          rotateX(${34 * rest}deg) rotateY(${-50 * rest}deg) translateZ(${width * z * rest}px)
          rotateZ(${-0.34 * d * rest}rad) scale(${1 + 0.06 * t})`);
        // The element itself is empty. It's what you can click.
        item.style.zIndex = String(show && t > 0.1 ? 100 : 50 - i);
        item.style.transform = `translate(-50%,-50%) ${place}`;
        return place;
      });
      const order = items.map((_, i) => i).sort((a, b) => Number(items[a].style.zIndex) - Number(items[b].style.zIndex));
      // On a phone the text sits right below, so the streaks pull in while a folder is open.
      const calmer = wide ? 1 : 1 - 0.9 * focus;
      print(order, places, items.map((_, i) => (i === near ? hinge : 0)), items.map((_, i) => Math.min(1, (i === near ? 1 - focus : 1) * (0.72 + moving * 0.5) * calmer * (1 - 0.85 * smooth(held[i])))), width);

      notes.forEach((note, i) => {
        const seen = i === near ? smooth((open - 0.45) / 0.55) : 0;
        note.style.opacity = String(seen);
        note.style.visibility = seen ? "visible" : "hidden";
        note.style.setProperty("--rise", `${(1 - seen) * 18 * (Math.sign(off) || 1) * -1}px`);
      });
      const middle = (j: number) => (jobs[j].from + jobs[j].to) / 2;
      const month = middle(low) + (middle(Math.min(LAST, low + 1)) - middle(low)) * (position - low);
      cursor.current!.style.left = `${(1 - month / MONTHS) * 100}%`;
      if (near !== front) {
        front = near;
        bars.forEach((bar, i) => bar.setAttribute("aria-current", String(i === near)));
        track.current!.dataset.aside = jobs[near].aside;
      }
    };

    const tick = (now: number) => {
      const goal = wanted(), dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      if (calm || Number.isNaN(at)) at = goal;
      // A spring that never swings past: it eases in as well as out, and it has a top speed.
      const top = Math.max(SPEED, Math.abs(goal - at) * 1.6);
      for (let left = dt; left > 0; left -= 0.004) {
        const step = Math.min(left, 0.004);
        speed = Math.min(top, Math.max(-top, speed + (PULL * PULL * (goal - at) - 2 * PULL * speed) * step));
        at += speed * step;
      }
      if (Math.abs(at - goal) < 0.0005 && Math.abs(speed) < 0.01) { at = goal; speed = 0; }
      let settled = true;
      held.forEach((was, i) => {
        const to = i === hovered ? 1 : 0;
        held[i] = calm ? to : Math.max(0, Math.min(1, was + Math.sign(to - was) * dt * 3.5));
        if (Math.abs(held[i] - to) < 0.02) held[i] = to; else settled = false;
      });
      render(calm ? 0 : Math.min(1, Math.abs(speed) / SPEED));
      frame = at === goal && settled ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); } };
    wake();
    addEventListener("scroll", () => { const box = track.current!.getBoundingClientRect(); if (box.top < innerHeight * 1.2 && box.bottom > -innerHeight * 0.2) wake(); }, { passive: true, signal });
    addEventListener("resize", wake, { signal });
    items.forEach((item, i) => {
      item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hovered = i; wake(); } }, { signal });
      item.addEventListener("pointerleave", () => { hovered = -1; wake(); }, { signal });
    });
    // The switch changes the inks. This can't wait for the next frame: see burn.ts.
    addEventListener("look", () => { if (!Number.isNaN(at)) render(0); }, { signal });

    const css = getComputedStyle(stage.current!), serif = css.fontFamily, mono = `${css.getPropertyValue("--font-mono") || "monospace"}, monospace`;
    const plain = () => stage.current?.classList.add("plain"); // no graphics card: boxes with names
    const logos = new Image();
    logos.src = "/draft/logos.png";
    Promise.all([
      fetch("/draft/face.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`face.bin: ${r.status}`); return r.arrayBuffer(); }),
      // Next's stand-in fonts may be missing on this computer, and that's fine.
      Promise.allSettled([document.fonts.load(`40px ${serif}`), document.fonts.load(`40px ${mono}`)]),
      logos.decode(),
      // Drawing the covers is work, so it waits for the hero to settle, or for the first scroll.
      new Promise<void>((go) => { setTimeout(go, 2800); addEventListener("scroll", () => go(), { once: true, signal }); if (scrollY) go(); }),
    ]).then(([raw]) => {
      if (signal.aborted) return;
      ready = press(sheet, logos, serif, mono);
      if (!ready) return plain();
      const { gl } = ready;
      texture(gl, 0, gl.NEAREST, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, NOISE, NOISE, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(raw, 0, NOISE * NOISE));
      sheet.dataset.printed = "";
      wake();
    }).catch((error) => { if (!signal.aborted) { console.error(error); plain(); } });

    return () => {
      stop.abort();
      cancelAnimationFrame(frame);
    };
  }, []);

  function go(i: number) {
    const box = track.current!.getBoundingClientRect();
    scrollTo({ top: scrollY + box.top + ((i + LEAD) / SPAN) * (box.height - innerHeight) });
  }

  return (
    <section className="v3-work" id="work" ref={track} aria-label="Work" style={{ height: `${100 + SPAN * 95}vh` }}>
      <div className="v3-stage" ref={stage}>
        <canvas className="v3-folders" ref={canvas} aria-hidden />
        <div className="v3-wave" aria-hidden>
          {jobs.map((job, i) => <div key={job.slug} className="v3-item" onClick={() => go(i)}>{job.company}</div>)}
        </div>
        {jobs.map((job) => (
          <article key={job.slug} className="v3-note">
            <h2><Ink>{job.headline}</Ink></h2>
            <p>{job.text}</p>
            <dl className="v3-facts">
              <div><dt>Company</dt><dd>{job.company}</dd></div>
              <div><dt>Role</dt><dd>{job.role}</dd></div>
              <div><dt>When</dt><dd>{job.when}</dd></div>
              {job.number && (
                <div><dt>{job.numberName}</dt><dd>
                  <b>{job.number}<svg viewBox="0 0 120 60" preserveAspectRatio="none" aria-hidden><path pathLength="1" d="M84 7C52 1 12 8 6 28c-5 19 30 27 60 25 30-1 52-13 49-29C112 8 74 3 40 9 27 11 16 16 11 22" /></svg></b> {job.numberLabel}
                </dd></div>
              )}
            </dl>
          </article>
        ))}
        <nav className="v3-time" aria-label="Jobs by date">
          {[2026, 2025, 2024, 2023, 2022].map((year) => (
            <span key={year} style={{ left: `${(1 - ((year - 2022) * 12) / MONTHS) * 100}%` }}>{year}</span>
          ))}
          {jobs.map((job, i) => (
            <button key={job.slug} type="button" className="v3-bar" aria-label={`${job.company}, ${job.when}`} onClick={() => go(i)}
              style={{ left: `${(1 - job.to / MONTHS) * 100}%`, width: `${((job.to - job.from) / MONTHS) * 100}%`, "--row": job.slug === "nuance" ? 1 : 0 } as CSSProperties} />
          ))}
          <i ref={cursor} />
        </nav>
      </div>
    </section>
  );
}
