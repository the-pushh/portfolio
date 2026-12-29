// What the bitmap canvases share: the hero (Portrait.tsx), the folders (Folders.tsx) and the projects with the door (Projects.tsx).
export const NOISE = 128; // the blue noise tile is this wide. It sits at the start of face.bin.

export function build(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  gl.bindAttribLocation(program, 0, "corner");
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "A shader didn't link");
  const seen = new Map<string, WebGLUniformLocation | null>();
  return { program, at: (name: string) => seen.get(name) ?? (seen.set(name, gl.getUniformLocation(program, name)), seen.get(name)!) };
}

export function texture(gl: WebGL2RenderingContext, unit: number, filter: number, wrap: number) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  const made = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return made;
}

/** Device pixels per CSS pixel. More than 2 can't be seen in dots this size, and costs a lot. */
export const density = () => Math.min(2, Math.max(1, devicePixelRatio || 1));

/** The size of 1 dot of the bitmap, in device pixels. The purple version is so fine that it reads as continuous. */
export const dot = (ratio: number, size = 0.75) => Math.max(1, Math.round(ratio * size));

/** The light version's pattern: the classic 8 by 8 Bayer grid of an old 1-bit screen. */
export const BAYER = `
float bayer(ivec2 c) {
  int x = c.x & 7, y = c.y & 7, z = x ^ y;
  return (float((z & 1) << 5 | (y & 1) << 4 | (z & 2) << 2 | (y & 2) << 1 | (z & 4) >> 1 | (y & 4) >> 2) + .5) / 64.;
}`;

/** The 5 inks of the purple version, dark to light, and the light each one stands for. */
export const INKS = `
  vec3 inks[5] = vec3[5](vec3(.094, .024, .19), vec3(.27, .05, .62), vec3(.55, .22, .96), vec3(1., .46, .2), vec3(1., .94, .86));
  float stops[5] = float[5](0., .2, .44, .68, 1.);
  int k = l < stops[1] ? 0 : l < stops[2] ? 1 : l < stops[3] ? 2 : 3;
  vec3 purple = (l - stops[k]) / (stops[k + 1] - stops[k]) > grain ? inks[k + 1] : inks[k];`;


/** Prints a light `l` with 5 flat inks in either version, so pictures stay clear. */
export const TONES = `
  l = clamp(l, 0., .999);
  ${INKS}
  float level = l * 4.;
  vec3 tone = liquid > .5 ? purple : mix(ink, paper, (floor(level) + step(grain, fract(level))) / 4.);`;
