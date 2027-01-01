/** GLSL for the 3D stage (ADR-0016). Lengths are in flower radii, with y up and z toward the viewer. */

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
const float PI = 3.14159265;
const float FLOOR = -1.06; // the line the friends stand on
vec3 lin(vec3 c) { return pow(max(c, 0.), vec3(2.2)); }
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec3 sway(vec3 p, vec2 a) {
  float c = cos(a.x), s = sin(a.x);
  p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
  c = cos(a.y); s = sin(a.y);
  p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x);
  return p;
}
`;

/** Shared by petals, beads and sparks: the camera, its sway, and the mirrored camera of the floor. */
const CAMERA = `
uniform vec2 uSize, uCenter;
uniform float uRadius, uMirror;
uniform vec4 uTilt; // now.xy, a shutter ago.zw
const float EYE = 5.;
/** Screen position in xy (0 to 1), perspective divisor in z. */
vec3 screen(vec3 p) {
  if (uMirror > .5) p.y = 2. * FLOOR - p.y;
  float w = (EYE - p.z) / EYE;
  return vec3((uCenter + uRadius * p.xy / w) / uSize, w);
}
`;

/** A triangle that covers the screen. */
export const SCREEN_VS = `${HEAD}
out vec2 vUv;
void main() {
  vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(vUv * 2. - 1., 0., 1.);
}`;

/**
 * HDRI sky: a panorama in half floats, lit by the scene's own colours. Its mip levels stand in for
 * ever rougher reflections.
 */
export const SKY_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform vec3 uSky0, uSky1, uSky2, uBase, uHalo;
void main() {
  float az = (vUv.x - .5) * 2. * PI, el = (vUv.y - .5) * PI;
  vec3 d = vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
  vec3 up = mix(lin(uSky2), lin(uSky1), smoothstep(0., .4, d.y));
  up = mix(up, lin(uSky0), smoothstep(.35, 1., d.y));
  vec3 c = mix(lin(uBase) * 1.3, up * 1.5, smoothstep(-.12, .06, d.y));
  // The open sky behind the viewer keeps the petals lit in night scenes.
  c += vec3(.42, .43, .46) * smoothstep(-.5, .9, d.z) * (.55 + .45 * d.y);
  // Far above 1: this range is what makes the lacquer glint.
  float sun = dot(d, normalize(vec3(-.52, .66, .62)));
  c += mix(vec3(1.), lin(uSky2), .25) * (26. * smoothstep(.975, .99, sun) + 1.6 * pow(max(sun, 0.), 12.));
  vec2 panel = abs(vec2(az - .85, el - .38));
  c += vec3(3.6) * (1. - smoothstep(.16, .24, panel.x)) * (1. - smoothstep(.3, .4, panel.y));
  c += lin(uHalo) * 3. * smoothstep(.55, 1., -d.z);
  o = vec4(c, 1.);
}`;

/** Petal instances. Same outlines as the flat flower: its two Bezier curves, evaluated here. */
const PETAL = `
in vec2 aGrid;  // along 0..1, across -1..1
in vec4 aShape; // angle, base, tip, half width
in vec4 aPast;  // tip and half width a shutter ago, lift, rank 0..1
in vec2 aLast;  // lift a shutter ago
in vec4 aColor; // rgb, mark
in vec4 aInner; // rgb, glow
uniform sampler2D uMap;
bool pointed() { return aColor.a < .5 || (aColor.a > 1.5 && aColor.a < 2.5) || aColor.a > 3.5; }
vec2 outline(float p) {
  float i = 1. - p, a = 3. * i * i * p, b = 3. * i * p * p, c = p * p * p;
  return pointed() ? vec2(a * .25 + b * .72 + c, a * 1.25 + b * 1.05)
                   : vec2(a * .3 + b + c, a * .9 + b * 1.5);
}
vec3 place(vec2 q, float tip, float wide, float lift) {
  vec2 s = outline(q.x);
  float len = tip - aShape.y;
  // Displacement map: veins and swellings move the surface itself, not only its shading.
  float high = textureLod(uMap, vec2(s.x, q.y * .5 + .5), 0.).r - .5;
  float z = lift + len * .34 * sin(s.x * 2.3) + wide * .34 * s.y * (1. - q.y * q.y)
          + high * (.07 * len + .05 * wide) * smoothstep(0., .25, s.y);
  return vec3(aShape.y + len * s.x, wide * s.y * q.y, z);
}
vec3 turn(vec3 p) {
  float c = cos(aShape.x), s = sin(aShape.x);
  return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}
void build(out vec3 p, out vec3 was, out vec3 n, out vec3 t) {
  p = turn(place(aGrid, aShape.z, aShape.w, aPast.z));
  was = turn(place(aGrid, aPast.x, aPast.y, aLast.x));
  vec2 q = vec2(clamp(aGrid.x, .06, .94), aGrid.y * .96);
  vec3 a = turn(place(q + vec2(.04, 0.), aShape.z, aShape.w, aPast.z) - place(q - vec2(.04, 0.), aShape.z, aShape.w, aPast.z));
  vec3 b = turn(place(q + vec2(0., .04), aShape.z, aShape.w, aPast.z) - place(q - vec2(0., .04), aShape.z, aShape.w, aPast.z));
  t = normalize(a + vec3(1e-6, 0., 0.));
  n = normalize(cross(a, b) + vec3(0., 0., 1e-7));
  vUv = vec2(outline(aGrid.x).x, aGrid.y);
}
`;

/** Bead instances: the heart, the dots on the petals and the ring of drum dots. */
const BEAD = `
in vec2 aGrid;  // a unit disc
in vec4 aShape; // x, y, radius, how domed
in vec4 aPast;  // x, y a shutter ago, lift, rank
in vec2 aLast;  // lift and radius a shutter ago
in vec4 aColor;
in vec4 aInner;
void build(out vec3 p, out vec3 was, out vec3 n, out vec3 t) {
  float up = sqrt(max(0., 1. - dot(aGrid, aGrid)));
  vec3 d = vec3(aGrid, up * aShape.w);
  p = vec3(aShape.xy, aPast.z) + d * aShape.z;
  was = vec3(aPast.xy, aLast.x) + d * aLast.y;
  n = normalize(vec3(aGrid * aShape.w, up + .05));
  t = normalize(vec3(n.z, 0., -n.x));
  vUv = vec2(.5, 0.);
}
`;

const solid = (shape: string): string => `${HEAD}${CAMERA}
out vec3 vPos, vN, vT, vColor, vInner;
out vec2 vUv;
out float vHigh;
flat out vec2 vKind; // mark, glow
out vec3 vWas; // homogeneous, so that it is divided after interpolation
${shape}
void main() {
  vec3 p, was, n, t;
  build(p, was, n, t);
  vHigh = p.z;
  p = sway(p, uTilt.xy);
  vPos = p;
  vN = sway(n, uTilt.xy);
  vT = sway(t, uTilt.xy);
  vec3 s = screen(p), old = screen(sway(was, uTilt.zw));
  vWas = vec3(old.xy * old.z, old.z);
  vColor = lin(aColor.rgb);
  vInner = lin(aInner.rgb);
  vKind = vec2(aColor.a, aInner.a);
  // Earlier notes sit on top, as in the flat flower, so depth follows the rank of the ring first.
  float depth = -(aPast.w * .8 + clamp(p.z, -1., 1.) * .05);
  gl_Position = vec4((s.xy * 2. - 1.) * s.z, depth * s.z, s.z);
}`;
export const PETAL_VS = solid(PETAL);
export const BEAD_VS = solid(BEAD);

/** Roughness-mapped petal under a clear coat, lit by the sky panorama and one sun. */
export const SOLID_FS = `${HEAD}
in vec3 vPos, vN, vT, vColor, vInner;
in vec2 vUv;
in float vHigh;
flat in vec2 vKind;
in vec3 vWas;
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oAux;
uniform sampler2D uSky, uMap;
uniform vec3 uGround, uSun;
uniform vec2 uSize;
uniform float uBead, uMirror;
vec3 sky(vec3 d, float lod) {
  return textureLod(uSky, vec2(atan(d.x, d.z) / (2. * PI) + .5, asin(clamp(d.y, -1., 1.)) / PI + .5), lod).rgb;
}
float lobe(float nh, float rough) {
  float a = rough * rough, a2 = a * a, d = nh * nh * (a2 - 1.) + 1.;
  return a2 / (PI * d * d);
}
float fresnel(float x) { return min(.04 + .96 * pow(1. - x, 5.), .4); } // capped: rims must not flare
void main() {
  vec3 view = normalize(vec3(0., uMirror * 2. * FLOOR, 5.) - vPos);
  vec3 smoothN = normalize(vN);
  if (dot(smoothN, view) < 0.) smoothN = -smoothN;
  vec3 n = smoothN, albedo = vColor;
  float rough = .34, cavity = 1.;
  if (uBead < .5) {
    vec2 uv = vec2(vUv.x, vUv.y * .5 + .5);
    vec3 map = texture(uMap, uv).rgb;
    vec2 e = vec2(1. / 256., 1. / 128.);
    float dx = texture(uMap, uv + vec2(e.x, 0.)).r - texture(uMap, uv - vec2(e.x, 0.)).r;
    float dy = texture(uMap, uv + vec2(0., e.y)).r - texture(uMap, uv - vec2(0., e.y)).r;
    vec3 t = normalize(vT - smoothN * dot(vT, smoothN));
    n = normalize(smoothN - t * dx * 1.1 - cross(smoothN, t) * dy * 1.1);
    rough = map.g;
    cavity = map.b;
    float edge = max(fwidth(vUv.y), .02);
    if (vKind.x < .5) {
      // A long note opens a second petal inside the first.
      vec2 m = vec2((vUv.x - .57) / .28, vUv.y / .56);
      albedo = mix(albedo, vInner, 1. - smoothstep(1. - edge * 3., 1. + edge * 3., dot(m, m)));
    } else if (vKind.x > 2.5 && vKind.x < 3.5) {
      float in2 = smoothstep(.26, .32, vUv.x) * (1. - smoothstep(.8, .88, vUv.x));
      albedo = mix(albedo, vInner, in2 * (1. - smoothstep(.1, .1 + edge * 2., abs(vUv.y))));
    }
    // A dark rim keeps neighbours apart, as the outline did.
    albedo = mix(albedo, lin(uGround), .75 * smoothstep(.84, .97, abs(vUv.y)));
  }
  vec3 h = normalize(uSun + view);
  float nv = max(dot(n, view), .02), nl = max(dot(n, uSun), 0.);
  vec3 c = albedo * (sky(n, 6.) * .8 + vec3(.2) + nl * .95) * cavity;
  c += sky(reflect(-view, n), rough * 7.) * fresnel(nv) * cavity * (1. - rough * .6);
  c += lobe(max(dot(n, h), 0.), rough) * nl * .07;
  // Clear coat: a second, glassy layer over the veins. It uses the smooth normal.
  float cv = max(dot(smoothN, view), .02), coat = fresnel(cv) * .9;
  c *= 1. - coat;
  c += sky(reflect(-view, smoothN), 1.2) * coat;
  c += lobe(max(dot(smoothN, h), 0.), .13) * max(dot(smoothN, uSun), 0.) * .035;
  c += albedo * vKind.y * .55; // the note sounding now lights up
  oColor = vec4(min(c, 9.), 1.);
  oAux = vec4(gl_FragCoord.xy / uSize - vWas.xy / vWas.z, vHigh, 1.);
}`;

/** Sparks and motes. Each is stretched along its own path, which is its motion blur. */
export const SPARK_VS = `${HEAD}${CAMERA}
in vec2 aGrid;
in vec4 aShape; // x, y, z, size
in vec4 aPast;  // motion over the shutter in xyz, brightness
in vec4 aColor;
out vec2 vQ;
out vec3 vColor;
void main() {
  vec3 s = screen(aShape.xyz), e = screen(aShape.xyz - aPast.xyz);
  vec2 path = (s.xy - e.xy) * uSize;
  float len = length(path);
  vec2 along = len > .01 ? path / len : vec2(1., 0.);
  float r = aShape.w * uRadius;
  vec2 px = along * aGrid.x * (r + len * .5) + vec2(-along.y, along.x) * aGrid.y * r - path * .5;
  vQ = aGrid;
  vColor = lin(aColor.rgb) * aPast.w * (r / (r + len * .25));
  gl_Position = vec4((s.xy + px / uSize) * 2. - 1., aShape.z > 0. ? -.95 : .9, 1.);
}`;
export const SPARK_FS = `${HEAD}
in vec2 vQ;
in vec3 vColor;
layout(location = 0) out vec4 o;
void main() {
  float d = dot(vQ, vQ);
  if (d > 1.) discard;
  float soft = (1. - d) * (1. - d);
  o = vec4(vColor * (soft * .7 + 2. * smoothstep(.72, 1., 1. - d)), 0.);
}`;

/** Ambient occlusion from the height of nearby petals, including a soft shadow on the scene behind. */
export const OCCLUSION_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uAux;
uniform vec2 uSize;
uniform float uRadius;
float high(vec2 uv) {
  vec4 a = texture(uAux, uv);
  return a.a > .01 ? mix(-.16, a.z / a.a, a.a) : -.16;
}
void main() {
  float here = high(vUv), sum = 0.;
  float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 2. * PI;
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + .5) / 14., a = float(i) * 2.399963 + spin;
    vec2 at = vec2(cos(a), sin(a)) * sqrt(f) * .1 * uRadius / uSize;
    float up = high(vUv + at) - here;
    sum += smoothstep(.006, .07, up) * (1. - .6 * f) * (1. - smoothstep(.25, .6, up) * .5);
  }
  o = vec4(1. - clamp(sum / 14. * 1.25, 0., .8));
}`;

/**
 * Volumetric fog: each ray marches through drifting noise, thicker near the floor, lit by the light
 * behind the flower. Petals hide the fog behind them and cast shafts of shade; the shafts treat the
 * flower as one flat sheet.
 */
export const FOG_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uAux;
uniform vec2 uSize, uCenter;
uniform vec3 uHalo;
uniform vec4 uTilt;
uniform float uRadius, uClock, uEnergy, uFloor;
float h3(vec3 p) { return hash(p.xy + p.z * 17.13); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
void main() {
  vec2 p = (vUv * uSize - uCenter) / uRadius;
  vec4 aux = texture(uAux, vUv);
  float solid = aux.a;
  float surface = solid > .01 ? sway(vec3(p, aux.z / solid), uTilt.xy).z : -9.;
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 light = vec3(0., .1, -.45), halo = lin(uHalo);
  halo *= min(1., .16 / (dot(halo, vec3(.2126, .7152, .0722)) + .001)); // a pale halo must not hide the friends
  vec3 glow = halo * (1.6 + uEnergy) + .05;
  vec3 sum = vec3(0.);
  float through = 1.;
  for (int i = 0; i < 9; i++) {
    float z = .7 - (float(i) + jitter) / 9. * 1.9;
    vec3 q = vec3(p * (1. - z / 5.), z);
    vec3 drift = q * vec3(1.5, 2.6, 1.8) + vec3(uClock * .16, -uClock * .03, uClock * .07);
    float n = noise(drift) * .65 + noise(drift * 2.3 + 7.) * .35;
    float low = exp(-max(q.y - FLOOR, 0.) * 2.6) * uFloor;
    float thick = smoothstep(.3, .85, n) * (.13 + 1.15 * low) * .2667;
    if (z < surface) thick *= 1. - solid;
    vec3 to = light - q;
    float shade = 1.;
    if (z > 0.) {
      vec2 mid = q.xy + to.xy * (z / (z - light.z));
      shade = 1. - .75 * texture(uAux, (mid * uRadius + uCenter) / uSize).a;
    }
    sum += through * thick * (glow * shade / (.35 + dot(to, to)) + halo * .25 + .012);
    through *= 1. - thick;
  }
  o = vec4(sum, 1. - through);
}`;

/** Everything together: motion blur, occlusion, the floor's reflection, fog and the colour grade. */
export const FINAL_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uBack, uOver, uColor, uAux, uShade, uFog, uMirrorTex;
uniform vec2 uSize, uCenter;
uniform vec3 uSky0, uSky2, uBase;
uniform float uRadius, uClock, uFloor, uMoving;
vec3 over(vec3 c, vec2 uv) {
  vec4 t = texture(uOver, uv);
  return t.a > .002 ? mix(c, lin(t.rgb / t.a), t.a) : c;
}
vec2 motion(vec2 uv) {
  // The fastest neighbour, so that blur reaches past the edge of a moving petal.
  vec2 best = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec4 a = texture(uAux, uv + vec2(x, y) * .05 * uRadius / uSize);
    vec2 v = a.a > .01 ? a.xy / a.a : vec2(0.);
    if (dot(v, v) > dot(best, best)) best = v;
  }
  return best;
}
vec4 flower(vec2 uv) {
  if (uMoving < .5) return texture(uColor, uv);
  vec2 v = motion(uv);
  if (length(v * uSize) < .75) return texture(uColor, uv);
  vec4 sum = vec4(0.);
  for (int i = 0; i < 11; i++) sum += texture(uColor, uv + v * (float(i) / 10. - .5));
  return sum / 11.;
}
/** Four reads between texels average the 4 by 4 pattern that the occlusion and fog passes leave. */
vec4 smoothed(sampler2D tex, vec2 uv) {
  vec2 e = 1. / vec2(textureSize(tex, 0));
  return (texture(tex, uv + e * vec2(-1., -1.)) + texture(tex, uv + e * vec2(1., -1.)) +
          texture(tex, uv + e * vec2(-1., 1.)) + texture(tex, uv + e)) / 4.;
}
float ripple(vec2 p) {
  return sin(p.x * 9. + uClock * 1.1 + sin(p.y * 21. - uClock)) * .5
       + sin(p.x * 17. - uClock * .8 + p.y * 34.) * .3;
}
void main() {
  vec2 p = (vUv * uSize - uCenter) / uRadius;
  vec4 f = flower(vUv);
  float ao = smoothed(uShade, vUv).r;
  vec3 c = lin(texture(uBack, vUv).rgb) * mix(1., ao, .6) * (1. - f.a) + f.rgb * ao;
  c = over(c, vUv);

  // Planar reflection: the flower again through a mirrored camera, with the scene and friends.
  float below = FLOOR - p.y;
  float wet = uFloor * smoothstep(0., .015, below);
  if (wet > 0.) {
    vec2 uv = vec2(vUv.x, (uCenter.y + uRadius * (2. * FLOOR - p.y)) / uSize.y);
    vec2 wave = vec2(ripple(vec2(p.x, below * 3.)) * (.008 + .05 * below), 0.) * uRadius / uSize;
    vec3 r = lin(texture(uBack, uv + wave).rgb);
    vec4 m = vec4(0.);
    for (int i = -2; i <= 2; i++)
      m += texture(uMirrorTex, vUv + wave + vec2(float(i) * (.004 + below * .02), 0.) * uRadius / uSize) * .2;
    r = over(r * (1. - m.a) + m.rgb, uv + wave);
    float grazing = mix(.62, .3, smoothstep(0., .4, below));
    c = mix(c, mix(lin(uBase), r, grazing), wet * (1. - smoothstep(.3, .6, below)));
  }

  vec4 fog = smoothed(uFog, vUv);
  c = c * (1. - fog.a) + fog.rgb;

  // Colour grade: shadows lean to the top of the sky, lights to its horizon.
  vec3 g = mix(c, .62 + .38 * tanh((c - .62) / .38), step(.62, c));
  float y = dot(g, vec3(.2126, .7152, .0722));
  vec3 cool = lin(uSky0), warm = lin(uSky2);
  cool /= dot(cool, vec3(.2126, .7152, .0722)) + .02;
  warm /= dot(warm, vec3(.2126, .7152, .0722)) + .02;
  g *= mix(vec3(1.), mix(min(cool, 1.8), min(warm, 1.4), smoothstep(.02, .5, y)), .09);
  g = mix(vec3(y), g, 1.1);
  vec3 s = pow(max(g, 0.), vec3(1. / 2.2));
  s = mix(s, s * s * (3. - 2. * s), .22);
  vec2 far = vUv - .5;
  s *= 1. - .5 * smoothstep(.25, .75, dot(far, far) * 1.6);
  // The lowest strip is the page's own ground, so the words below join without a seam.
  s = mix(s, uBase, uFloor * (1. - smoothstep(0., .07, vUv.y)));
  o = vec4(s + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}`;
