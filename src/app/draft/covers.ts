// The 5 covers, drawn once by the graphics card when the page opens: a picture as the folder's texture, and the
// company's logo printed over it. Each function returns how light a point is.
// In order: OMEGALabs, folioX, ngram, Nuance, OnboardStudio.
export const COVERS = `#version 300 es
precision highp float;
uniform int which;
uniform vec2 size;
uniform sampler2D mark; // the logo, light on black
out vec4 color;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float wave(vec2 p) { return sin(p.x * 1.7 + sin(p.y * 1.3)) * .5 + sin(p.y * 1.9 + sin(p.x * 1.1 + 2.)) * .5; }
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

// An eye with the screen it's watching reflected in it.
float eye(vec2 p) {
  p = turn(-.08) * p;
  vec2 e = p - vec2(.05, .02);
  float x = e.x / .98, open = max(0., 1. - x * x);
  float upper = .56 * pow(open, .8) - .05 * x * open, lower = -.36 * pow(open, .9) - .03 * x * open;
  float r = length(e - vec2(.02, .07)), a = atan(e.y - .07, e.x - .02);
  // skin, folded around the lids
  float up = e.y - upper, down = lower - e.y, brow = e.y - .57 * exp(-x * x * .8);
  float skin = .5 + .2 * p.x - .18 * p.y;
  skin -= .5 * exp(-pow((up - .13 - .05 * x) / .025, 2.)) * smoothstep(1.02, .7, abs(x));
  skin += .22 * exp(-pow((up - .06) / .05, 2.)) * smoothstep(1.05, .8, abs(x));
  skin -= .3 * exp(-pow((down - .12) / .07, 2.)) * smoothstep(1., .3, abs(x));
  skin -= .55 * smoothstep(.3, .8, brow + .1 * sin(x * 2. + .4)) * (.75 + .25 * sin(p.x * 90. + p.y * 60. + 4. * sin(p.y * 9.)));
  // lashes
  float lash = sin((e.x + up * (x * 1.4)) * 62. + sin(e.x * 21.) * 1.5);
  skin = mix(skin, .02, smoothstep(.1, .7, lash) * smoothstep(.17, .02, up) * step(0., up) * smoothstep(1.02, .85, abs(x)));
  float ball = .86 - .5 * dot(e, e) - .5 * smoothstep(.16, 0., -up) - .2 * smoothstep(.1, 0., -down);
  float fibre = .5 + .5 * sin(a * 46. + 5. * sin(a * 7.) + 9. * r);
  float iris = mix(.16, .62, fibre * smoothstep(.12, .3, r)) * (.75 - .5 * (e.y - .07) / .4) + .1;
  iris *= smoothstep(.405, .33, r);
  iris = mix(iris, .0, smoothstep(.165, .15, r));
  float l = mix(ball, iris, smoothstep(.41, .395, r));
  // the screen: a bright window, bent by the eye, with 3 lines of work on it
  vec2 s = (e - vec2(-.1, .2)) * (1. + .5 * r); s = turn(.1) * s;
  vec2 b = abs(s) - vec2(.15, .1);
  float glass = 1. - smoothstep(-.006, .006, max(b.x, b.y));
  float lines = step(.35, fract((s.y + .1) * 15.)) * step(abs(s.y + .005), .085) * step(-.12, s.x) * step(s.x, .02 + .09 * hash(floor((s.y + .1) * 15.) + 3.));
  l = mix(l, 1. - .85 * lines, glass);
  l *= .35 + .65 * smoothstep(0., .13, -up);
  return mix(l, skin, max(smoothstep(-.012, .012, up), smoothstep(-.012, .012, down)));
}

// Loose threads, combed straight.
float threads(vec2 p) {
  float l = 0.;
  float mess = smoothstep(.45, -1.1, p.x);
  for (int i = 0; i < 34; i++) {
    float n = float(i), h = hash(n), y0 = (n - 16.5) * .062;
    float bend = wave(vec2(p.x * 2.6 + h * 40., n * .7)) * .75 + wave(vec2(p.x * 6. + h * 9., n)) * .2;
    float y = y0 * (1. - .35 * mess) + bend * mess * mess * 1.25;
    float slope = 1. + 2.2 * mess;
    float d = (p.y - y) / (.024 * slope * (.8 + .5 * h));
    if (abs(d) < 1.) {
      float lit = pow(max(0., 1. - pow(d - .35, 2.) * 1.1), 1.4) * (.5 + .5 * h);
      l = (lit + .03) * (.42 + .58 * smoothstep(-1.2, .5, p.x));
    }
  }
  return l;
}

float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float scene(vec3 p) {
  if (which == 1) {
    // Many drops running into 1.
    float d = length(p - vec3(.4, .04, 0.)) - .6;
    for (int i = 0; i < 9; i++) {
      float n = float(i), a = n * 2.4 + .6, far = .84 + .62 * hash(n + 2.);
      vec3 c = vec3(.3 + cos(a) * far * 1.08, .04 + sin(a) * far * .86, .5 * hash(n + 9.) - .1);
      d = melt(d, length(p - c) - (.09 + .13 * hash(n + 5.)), .3);
    }
    return d * .8;
  }
  if (which == 3) {
    // Rings spreading from the first word.
    float r = length(p.xz - vec2(.35, .1));
    return (p.y + .35 - .11 * cos(r * 13. ) * exp(-r * .62) - .2 * exp(-r * r * 26.)) * .5;
  }
  // Stones in a ring, all the same height: nobody sits at the head.
  float ground = p.y + .5, a = atan(p.z, p.x), part = 6.28318 / 9., id = floor(a / part + .5);
  vec3 q = p; q.xz = turn(-id * part) * q.xz; q.x -= 1.05;
  q.xz = turn((hash(id + 3.) - .5) * .5) * q.xz;
  vec3 b = abs(q - vec3(0., .02, 0.)) - vec3(.09, .5, .2);
  return min(ground, length(max(b, 0.)) + min(max(b.x, max(b.y, b.z)), 0.) - .05) * .8;
}
float solid(vec2 p) {
  vec3 from = which == 1 ? vec3(0., 0., 4.) : which == 3 ? vec3(0., 1.55, 2.9) : vec3(.1, 1.5, 3.5);
  vec3 to = which == 1 ? vec3(0.) : which == 3 ? vec3(.05, -.4, 0.) : vec3(.0, -.12, 0.);
  vec3 f = normalize(to - from), r = normalize(cross(f, vec3(0., 1., 0.))), u = cross(r, f);
  vec3 way = normalize(f * (which == 1 ? 3.6 : which == 3 ? 2.3 : 2.75) + r * p.x + u * p.y);
  float t = 1.; bool hit = false;
  for (int i = 0; i < 130; i++) { float d = scene(from + way * t); if (d < .0008) { hit = true; break; } t += d; if (t > 14.) break; }
  if (!hit) return .03;
  vec3 at = from + way * t; vec2 e = vec2(.0015, 0.);
  vec3 n = normalize(vec3(scene(at + e.xyy) - scene(at - e.xyy), scene(at + e.yxy) - scene(at - e.yxy), scene(at + e.yyx) - scene(at - e.yyx)));
  if (which == 4) {
    // Lit from the middle, by whatever they're gathered around.
    vec3 lamp = vec3(0., .12, 0.) - at; float far = length(lamp); lamp /= far;
    float seen = 1.; for (float s = .04; s < far; ) { float d = scene(at + n * .004 + lamp * s); if (d < .001) { seen = 0.; break; } seen = min(seen, 14. * d / s); s += max(d, .02); }
    float l = max(0., dot(n, lamp)) * seen * 1.25 / (.35 + far * far * .75);
    l += .09 * max(0., n.y) + .16 * max(0., dot(n, normalize(vec3(.8, .3, .6))));
    return l + .9 * exp(-dot(at.xz, at.xz) * 20.) * step(at.y, -.49);
  }
  vec3 lamp = normalize(vec3(.75, .7, which == 1 ? .55 : -.5)), half2 = normalize(lamp - way);
  float rim = pow(1. - max(0., dot(n, -way)), 3.);
  float l = .5 * pow(max(0., dot(n, lamp)), 1.3) + 1.1 * pow(max(0., dot(n, half2)), which == 1 ? 38. : 26.) + .38 * rim + .03;
  // a window in the drops
  vec3 back = reflect(way, n);
  if (which == 1) l += .4 * smoothstep(.55, .75, back.x) * smoothstep(.35, .0, abs(back.y - .1)) + .16 * smoothstep(-.3, -.9, back.x);
  if (which == 3) l *= exp(-max(0., length(at.xz - vec2(.35, .1)) - 1.) * .42);
  return l;
}

void main() {
  float l = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 p = ((gl_FragCoord.xy + vec2(i & 1, i >> 1) * .5 - .25) * 2. - size) / size.y * vec2(1., -1.);
    float one = which == 0 ? eye(p) : which == 2 ? threads(p) : solid(p);
    l += clamp(one, 0., 1.) * .25;
  }
  // The texture stays in the darker half, and darker still around the logo, so the logo is what you see first.
  vec2 at = gl_FragCoord.xy / size;
  float near = 0.;
  for (int i = 0; i < 8; i++) { float a = float(i) * .7854; near += textureLod(mark, at + vec2(cos(a), sin(a) * size.x / size.y) * .03, 4.5).r * .125; }
  l = clamp(l * .62 - .025, 0., .5) * (1. - .8 * smoothstep(.02, .5, near));
  color = vec4(max(l, texture(mark, at).r), 0., 0., 1.);
}`;
