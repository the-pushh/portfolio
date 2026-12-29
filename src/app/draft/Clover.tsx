"use client";

import { useEffect, useRef } from "react";
import { BAYER, INKS, NOISE, build, dot, texture } from "./gl";
import { PETAL } from "./Logo";

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec3 ink, paper, night;
uniform vec4 clover; // middle x, middle y, half its size, turn
uniform vec3 fall; // where the dark starts, where it's complete, the whole height
uniform float liquid, dots; // dots per CSS pixel. The canvas has 1 pixel per dot.
uniform sampler2D noise, flower;
out vec4 color;
${BAYER}

void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  float grain = liquid > .5 ? texelFetch(noise, c & ${NOISE - 1}, 0).r : bayer(c);
  vec2 p = (vec2(c) + .5) / dots;
  p.y = fall.z - p.y;
  float down = clamp((p.y - fall.x) / (fall.y - fall.x), 0., 1.), dark = down * down * (3. - 2. * down);
  vec2 q = (p - clover.xy) / clover.z;
  q = mat2(cos(clover.w), -sin(clover.w), sin(clover.w), cos(clover.w)) * q;
  float petal = max(abs(q.x), abs(q.y)) < 1. ? texture(flower, q * .5 + .5).r : 0.;
  // The clover comes up as the paper goes dark, and sinks again before the last line.
  float y = (p.y - clover.y) / clover.z, seen = petal * dark * (1. - smoothstep(-.2, .78, y));
  if (liquid > .5) {
    float l = clamp(seen * .74, 0., .999);
    ${INKS}
    vec3 ground = dark > texelFetch(noise, (c + 53) & ${NOISE - 1}, 0).r ? night : paper;
    if (purple == inks[0]) { if (dark < .004) discard; color = vec4(ground, 1.); }
    else color = vec4(purple, 1.);
  } else {
    if (dark <= 0.) discard;
    color = vec4(mix(1. - dark, 1., seen * .8) > grain ? paper : night, 1.);
  }
}`;

/** The end of the page: paper turning dark, with the brand's clover behind it. It turns a little as you scroll. */
export default function Clover() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const sheet = canvas.current!, foot = sheet.parentElement!, page = sheet.closest<HTMLElement>(".v3")!, stop = new AbortController(), { signal } = stop;
    const gl = sheet.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true });
    if (!gl) { foot.classList.add("plain"); return; }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, ready = false, near = false, ratio = 1, w = 0, h = 0, start = 0;
    const { program, at } = build(gl, "#version 300 es\nin vec2 corner; void main() { gl_Position = vec4(corner, 0., 1.); }", FRAGMENT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(at("noise"), 0);
    gl.uniform1i(at("flower"), 1);

    const picture = document.createElement("canvas"), c = picture.getContext("2d")!, petal = new Path2D(PETAL);
    picture.width = picture.height = 1024;
    c.translate(512, 512);
    c.scale(5, 5);
    c.fillStyle = "#fff";
    for (let i = 0; i < 4; i++) { c.fill(petal); c.rotate(Math.PI / 2); }
    texture(gl, 1, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);

    const fit = () => {
      const screen = Math.max(1, devicePixelRatio || 1);
      w = foot.clientWidth;
      h = foot.clientHeight;
      ratio = screen / (page.dataset.look === "liquid" ? dot(screen) : dot(screen, w > 720 ? 3 : 2));
      const columns = Math.ceil(w * ratio), rows = Math.ceil(h * ratio);
      if (sheet.width !== columns || sheet.height !== rows) { sheet.width = columns; sheet.height = rows; }
      sheet.style.cssText = `width:${columns / ratio}px;height:${rows / ratio}px`;
      start = foot.querySelector<HTMLElement>(".v3-hello")!.offsetHeight;
      gl.viewport(0, 0, columns, rows);
    };
    const draw = () => {
      frame = 0;
      if (!ready) return;
      const style = getComputedStyle(page), half = Math.min(innerHeight * 0.47, w * 0.52), left = foot.getBoundingClientRect().bottom - innerHeight;
      const ink = (name: string) => { const n = parseInt(style.getPropertyValue(name).trim().slice(1), 16); gl.uniform3f(at(name.slice(2)), (n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
      ink("--paper");
      ink("--night");
      gl.uniform1f(at("liquid"), page.dataset.look === "liquid" ? 1 : 0);
      gl.uniform1f(at("dots"), ratio);
      gl.uniform3f(at("fall"), start - 30, start + (h - start) * 0.62, sheet.height / ratio);
      gl.uniform4f(at("clover"), w / 2, h - innerHeight * 0.44, half, calm ? 0 : left / innerHeight * -0.9);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      sheet.dataset.ready = "";
    };
    const wake = () => { if (near && !frame) frame = requestAnimationFrame(draw); };

    texture(gl, 0, gl.NEAREST, gl.REPEAT);
    const watched = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (!near) return;
      if (ready) return wake();
      fetch("/draft/face.bin", { signal }).then((r) => { if (!r.ok) throw new Error(`face.bin: ${r.status}`); return r.arrayBuffer(); }).then((raw) => {
        gl.activeTexture(gl.TEXTURE0);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, NOISE, NOISE, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(raw, 0, NOISE * NOISE));
        ready = true;
        fit();
        wake();
      }).catch((error) => { if (!signal.aborted) { console.error(error); foot.classList.add("plain"); } });
    }, { rootMargin: "60%" });
    watched.observe(foot);
    const resized = new ResizeObserver(() => { fit(); if (ready) draw(); });
    resized.observe(foot);
    if (!calm) addEventListener("scroll", wake, { passive: true, signal });
    addEventListener("look", () => { cancelAnimationFrame(frame); fit(); draw(); }, { signal });
    return () => { stop.abort(); watched.disconnect(); resized.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  return <canvas ref={canvas} aria-hidden />;
}
