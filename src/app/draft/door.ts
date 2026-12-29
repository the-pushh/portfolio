import { BAYER, NOISE, TONES } from "./gl";

// The record, the door it turns into, and the room behind it. All of it is worked out per dot, on 1 rectangle.
export const DOOR = `#version 300 es
precision highp float;
uniform vec3 ink, paper;
uniform vec4 door; // middle, floor, width, height, in CSS pixels
uniform vec2 full, look;
uniform float liquid, cell, ratio, disc, spin, leaf, swing;
uniform sampler2D noise, art, room;
out vec4 color;
${BAYER}

float arch(vec2 a) {
  float r = door.z * .5, up = -a.y;
  return up > door.w - r ? length(vec2(a.x, up - (door.w - r))) - r : max(abs(a.x) - r, -up);
}

// Light on the record. The grooves turn, the shine stays where the lamp is.
float record(vec2 c, float size) {
  float r = length(c) / size, turn = atan(c.y, c.x);
  float l = .07 + .09 * (.5 + .5 * sin(r * size * 1.7)) + .5 * step(.986, r);
  float shine = pow(abs(cos(turn - .75)), 18.) + .45 * pow(abs(cos(turn + .5)), 34.);
  l += shine * (.55 + .2 * sin(r * 44.)) * smoothstep(.36, .5, r);
  l += .16 * pow(abs(cos(turn - spin)), 60.);
  l *= 1. - .8 * (smoothstep(.012, .0, abs(r - .56)) + smoothstep(.012, .0, abs(r - .78)));
  if (r < .37) {
    vec2 f = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * c / (size * .37);
    l = 1. - texture(art, .5 + f * vec2(.5, .75) * .82).r;
    if (r > .355 || r < .02) l = 0.;
  }
  return l;
}

void main() {
  ivec2 c = ivec2(gl_FragCoord.xy / cell);
  float grain = liquid > .5 ? texelFetch(noise, c & ${NOISE - 1}, 0).r : bayer(c);
  vec2 p = (vec2(c) + .5) * cell / ratio;
  p.y = full.y - p.y;
  vec2 q = p - door.xy;
  float l = -1., inside = arch(q), lamp = smoothstep(.05, .9, swing);
  if (leaf > 0. && inside < 0. && swing > 0.) {
    // Further away than the door, so it slides a little when you move.
    vec2 at = vec2(.5, .985) + q / (door.w * 1.05) * vec2(.765, 1.) + look;
    l = texture(room, at).r * mix(.12, 1.06, lamp);
    l *= mix(.25, 1., smoothstep(0., 16., -inside)); // the thickness of the wall
  }
  if (leaf > 0. && q.y > 0.) {
    // Lamplight falls out over the floor.
    float side = abs(q.x) - door.z * .5 - q.y * .8;
    l = lamp * .62 * exp(-q.y / (door.w * .16)) * smoothstep(12., -30., side);
  }
  // The leaf hangs on the right and swings towards you. This finds which point of it is behind this dot.
  float turned = swing * 1.82, x = door.z * .5 - q.x, far = door.w * 2.4, under = far * cos(turned) + x * sin(turned), s = x * far / under;
  if (under * x > 0. && s < door.z || swing == 0.) {
    float k = far / (far - s * sin(turned)), eye = -door.w * .5;
    vec2 on = vec2(door.z * .5 - s, (q.y - eye) / k + eye);
    float edge = arch(on), size = disc * door.z;
    vec2 middle = on + vec2(0., door.w - door.z * .5);
    bool printed = edge < 0. && clamp(leaf * 1.7 + on.y / door.w * .7, 0., 1.) > grain;
    if (printed) {
      float groove = min(abs(edge + 13.), abs(edge + 17.));
      l = .1 + .055 * step(.5, fract(on.x / door.z * 5.5));
      if (groove < .8 || edge > -2.) l = .74;
      if (length(on - vec2(-door.z * .5 + 30., -door.w * .4)) < 7.) l = .97;
      l *= 1. - .5 * smoothstep(.2, 1., swing);
    }
    if (disc > 0. && length(middle) < size) l = record(middle, size) * (1. - .35 * swing);
    else if (printed && abs(length(middle) - size - 5.) < 1.) l = .74;
  }
  if (l < 0.) discard;
  ${TONES}
  if (l < .5 / 64.) discard;
  color = vec4(tone, 1.);
}`;
