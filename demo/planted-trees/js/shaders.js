/* Instructions for the graphics card, which has never seen a hillside and has to be told. */
(function () {
    'use strict';
    const VALE = globalThis.VALE;

    const FRAME = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler2DArray;
layout(std140) uniform Frame {
    mat4 uVP; mat4 uSVP;
    vec4 uEye;   // where we are, and the time
    vec4 uSun;   // which way the light is, and how much shadows count
    vec4 uSunC;  // its colour, and the size of a shadow's pixel
    vec4 uSkyC;  // light from above, snow
    vec4 uGndC;  // light from below, wet
    vec4 uFogC;  // distance, and how soon it starts
    vec4 uFogP;  // thins with height, glow round the sun, night, cloud shadows
    vec4 uWind;  // x, z, how hard
    vec4 uRight; vec4 uUp; vec4 uFwd; // and in uUp.w, how much room to leave in front of the lens
    vec4 uPeek;  // who mustn't be hidden, and how wide a gap to leave
    vec4 uYear;  // spring, summer, autumn, winter
    vec4 uMisc;  // contour lines, wash, how green the far hills are, flowers
};
const float PI = 3.14159265;
`;
    const NOISE = `
uniform sampler2D uNoise; uniform sampler2D uStroke;
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float cloudAt(vec2 p) { vec2 q = p * .00052 + uWind.xy * uEye.w * .0011; float n = texture(uNoise, q).r * .65 + texture(uNoise, q * 2.7 + .3).g * .35; return 1. - uFogP.w * smoothstep(.5, .66, n); }
`;
    /* for things that are only partly there: a fine even grain, so they come and go smoothly instead of in steps */
    const SOFT = `
float grain() { return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); }
/* while one version of a tree takes over from another they share the pixels out between them. m > 0: the first m of them, m < 0: the last -m */
bool spare(float m) { float n = grain(); return m >= 0. ? n >= m : n < 1. + m; }
float soft(float a) { return a > .995 || a < .02 ? a : clamp(a + (grain() - .5) * .24, 0., 1.); }
`;
    /* nothing right up against the lens. e: how big it is */
    const LENS = `
float lens(vec3 p, float e) { return smoothstep(uUp.w * .27, uUp.w, length(p - uEye.xyz) - e * .6); }
/* what's left of a tree that's going, nearest leaves first */
float going(vec3 p, float e, float there) { return there > .99 ? 1. : mix(smoothstep(1., 4.2, length(p - uEye.xyz) - e * .6), 1., smoothstep(.4, .99, there)); }
/* a tree that's gone thin is clear glass just round whoever's behind it. there: how much of the tree there is */
float pane(vec3 p, float there) { if (there > .97 || uPeek.w <= 0.) return 1.; vec3 a = uPeek.xyz - uEye.xyz, v = p - uEye.xyz; float L = length(a), t = dot(v, a) / L, r = t > 0. ? length(v - a * t / L) * L / t : 9.; return mix(smoothstep(max(.9, uPeek.w * .16), max(2.3, uPeek.w * .46), r), 1., smoothstep(.55, .97, there)); }
`;
    /* walls and roofs between the eye and whoever we're watching step aside. Trees do it for themselves, in view.js */
    const PEEK = `
float peek(vec3 p, float e) {
    vec3 v = p - uEye.xyz; float close = smoothstep(uUp.w * .27, uUp.w, length(v) - e * .6); if (uPeek.w <= 0.) return close;
    vec3 a = uPeek.xyz - uEye.xyz; float L = length(a); a /= L; float t = dot(v, a), r = max(0., length(v - a * t) - e);
    return close * (1. - .95 * smoothstep(uPeek.w, uPeek.w * .5, r) * smoothstep(L - .9, L - 2.6, t) * step(0., t));
}
float peek(vec3 p) { return peek(p, 0.); }
`;
    const LIGHT = NOISE + `
uniform sampler2DShadow uShadow;
float shadowAt(vec3 p, vec3 n) {
    vec4 q = uSVP * vec4(p + n * uSunC.w * 1.7, 1.); vec3 s = q.xyz * .5 + .5; float edge = smoothstep(.8, .97, max(abs(q.x), abs(q.y))); if (edge >= 1. || s.z > 1.) return 1.;
    /* a soft edge that stays put: nine looks at it, weighed so that there are no steps in between and no speckle to boil when the eye moves */
    float wide = float(textureSize(uShadow, 0).x), v = 0.; s.z -= .0009; vec2 uv = s.xy * wide, b = floor(uv + .5), f = uv + .5 - b; b -= .5;
    vec2 w0 = 4. - 3. * f, w1 = vec2(7.), w2 = 1. + 3. * f, o0 = (3. - 2. * f) / w0 - 2., o1 = (3. + f) / w1, o2 = f / w2 + 2.;
    v += w0.x * w0.y * texture(uShadow, vec3((b + o0) / wide, s.z)) + w1.x * w0.y * texture(uShadow, vec3((b + vec2(o1.x, o0.y)) / wide, s.z)) + w2.x * w0.y * texture(uShadow, vec3((b + vec2(o2.x, o0.y)) / wide, s.z));
    v += w0.x * w1.y * texture(uShadow, vec3((b + vec2(o0.x, o1.y)) / wide, s.z)) + w1.x * w1.y * texture(uShadow, vec3((b + o1) / wide, s.z)) + w2.x * w1.y * texture(uShadow, vec3((b + vec2(o2.x, o1.y)) / wide, s.z));
    v += w0.x * w2.y * texture(uShadow, vec3((b + vec2(o0.x, o2.y)) / wide, s.z)) + w1.x * w2.y * texture(uShadow, vec3((b + vec2(o1.x, o2.y)) / wide, s.z)) + w2.x * w2.y * texture(uShadow, vec3((b + o2) / wide, s.z));
    return mix(v / 144., 1., edge);
}
/* soft: how far light creeps round. back: how much comes through from behind */
vec3 lit(vec3 alb, vec3 n, vec3 p, float ao, float soft, float back) {
    float nl = dot(n, uSun.xyz), sh = mix(1., shadowAt(p, n), uSun.w) * cloudAt(p.xz), d = clamp((nl + soft) / (1. + soft), 0., 1.); d = mix(d, d * d * (3. - 2. * d), .55);
    vec3 amb = mix(uGndC.rgb, uSkyC.rgb, n.y * .5 + .5) * ao, sun = uSunC.rgb * d * sh * mix(1., ao, .4);
    if (back > 0.) sun += uSunC.rgb * back * sh * pow(max(dot(normalize(p - uEye.xyz), uSun.xyz), 0.), 2.) * vec3(1.05, 1., .55);
    return alb * (sun + amb);
}
vec3 haze(vec3 c, vec3 p) {
    vec3 v = p - uEye.xyz; float d = length(v), g = pow(max(dot(v / d, uSun.xyz), 0.), 7.), h = exp(-max(p.y - 40., 0.) * uFogP.x), f = 1. - exp(-d * uFogC.w * h);
    return mix(c, uFogC.rgb + uSunC.rgb * uFogP.y * g, f);
}
/* paint doesn't fade from one colour to another, it stops somewhere near the edge */
float brush(float w, float s, float soft) { return smoothstep(.5 - soft, .5 + soft, w + (s - .5) * .8); }
`;
    const LAND = `
uniform sampler2D uH; uniform sampler2D uHF;
float tap(sampler2D t, vec2 a, int n) { a = clamp(a, vec2(0.), vec2(float(n) - 1.001)); ivec2 i = ivec2(a); vec2 f = a - vec2(i); return mix(mix(texelFetch(t, i, 0).r, texelFetch(t, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(t, i + ivec2(0, 1), 0).r, texelFetch(t, i + ivec2(1, 1), 0).r, f.x), f.y); }
float hgt(vec2 p) { return max(abs(p.x), abs(p.y)) < 511.99 ? tap(uH, (p + 512.) * .5, 513) : tap(uHF, (p + 4096.) / 16., 513); }
`;
    const T = VALE.Shaders = {};

    /* ================================================================ the ground */
    T.ground = [FRAME + LAND + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aI; out vec3 vP;
void main() { vec2 p = aI.xy + aP.xy * aI.z; float h = hgt(p); vP = vec3(p.x, h, p.y); gl_Position = uVP * vec4(p.x, h - aP.z * aI.z * .07, p.y, 1.); }`,
    FRAME + LIGHT + `
in vec3 vP; out vec4 o;
uniform sampler2D uN, uNF, uG1, uG2, uPlan, uOver; uniform vec3 uPal[20];
// 0-2 grass light, dark, dry | 3-4 leaf litter | 5-6 soil | 7-8 rock | 9-10 scrub | 11 path | 12 dug | 13 damp | 14 char | 15 snow | 16-17 far woods | 18-19 fields
void main() {
    vec2 p = vP.xz; float d = distance(vP, uEye.xyz), in_ = step(max(abs(p.x), abs(p.y)), 511.);
    vec3 nf = texture(uNF, (p + 4096.) / 8208. + .5 / 513.).xyz * 2. - 1., n = nf; float dip = .5; if (in_ > .5) { vec4 t = texture(uN, (p + 512.) / 1026. + .5 / 513.); n = t.xyz * 2. - 1.; dip = t.a; } n = normalize(n);
    vec4 nz = texture(uNoise, p * .0061); vec2 bent = p + (nz.rg - .5) * 34. + n.xz * 22.; vec4 s1 = texture(uStroke, bent * .0148), s2 = texture(uStroke, mat2(.8, .6, -.6, .8) * (p + (nz.gr - .5) * 9.) * .061), s3 = texture(uStroke, mat2(.6, -.8, .8, .6) * p * .29);
    float mid = smoothstep(620., 60., d), near = smoothstep(70., 8., d), st = mix(mix(s1.r, s2.g, .55 * mid), s3.b, .34 * near), st2 = mix(s1.g, s2.r, .6), big = nz.r;
    float cliff = 1. - n.y; vec3 c; float ao = 1., petals = 0.;
    if (in_ > .5) {
        vec2 q = p / 1024. + .5; vec4 a = texture(uG1, q), b = texture(uG2, q), pl = texture(uPlan, q);
        float wild = (nz.g - .5) * .3, stony = clamp(smoothstep(.16, .34, cliff + (st - .5) * .14) + (1. - b.g) * .72 - .3 + wild * .6, 0., 1.);
        c = mix(uPal[6], uPal[5], smoothstep(.25, .75, st)); c = mix(c, uPal[13], smoothstep(.45, .85, a.a) * .5);
        c = mix(c, mix(uPal[8], uPal[7], smoothstep(.22, .72, st * .75 + s2.b * .25 + n.y * .16 - .1)), brush(stony, st2, .16));
        float wet = smoothstep(.2, .75, a.a + (big - .5) * .35); vec3 gr = mix(mix(uPal[2], uPal[1], smoothstep(.35, .72, 1. - st + (big - .5) * .5)), mix(uPal[0], uPal[1], smoothstep(.3, .75, 1. - st)), wet);
        c = mix(c, gr, brush(a.r * 1.12 - stony * .5 + wild, st, .17)); c = mix(c, mix(uPal[10], uPal[9], st), brush(a.g * .9 + wild * .8, st2, .15) * .86);
        c = mix(c, mix(uPal[4], uPal[3], smoothstep(.2, .8, st2)), brush(a.b * 1.1 + wild * .5, s2.b, .18) * (1. - stony * .4));
        c = mix(c, mix(uPal[14] * .7, uPal[14] * 1.5, st), brush(b.r * 1.15, st, .2)); ao = 1. - b.b * .42; c *= mix(vec3(.64, .7, .68), vec3(1.26, 1.22, 1.16), smoothstep(.18, .82, dip + (st - .5) * .16));
        c = mix(c, mix(uPal[12] * .72, uPal[12] * 1.12, st), brush(pl.g * 1.1 + pl.a * .46, st2, .22)); c = mix(c, uPal[13] * mix(.75, 1.1, st), brush(pl.b, st, .22)); c = mix(c, uPal[11] * mix(.76, 1.14, mix(st, s3.g, near * .6)), brush(pl.r * 1.05, mix(st2, s3.r, near * .5), .24) * .94);
        if (uMisc.y > 0.) { vec4 w = texture(uOver, q); float k = w.a * uMisc.y * smoothstep(.12, .62, st2 * .7 + w.a * .4); c = mix(c, w.rgb * w.rgb * mix(.78, 1.2, st), k * .8); }
    } else {
        float h = vP.y, r = texture(uNoise, p * .0009).g, f = texture(uNoise, p * .0031).r, wood = smoothstep(.62 - uMisc.z * .34, .86 - uMisc.z * .22, r * .72 + f * .42 - smoothstep(260., 620., h) * .3), vale = exp(-pow((p.y - 1320.) / 480., 2.));
        c = mix(mix(uPal[2], uPal[1], smoothstep(.3, .75, st)), mix(uPal[8], uPal[7], st), brush(smoothstep(.12, .3, cliff) + smoothstep(330., 700., h) * .8 + (1. - f) * .24, st2, .22));
        vec2 fd = p / 74.; fd = mat2(.94, .34, -.34, .94) * fd; vec2 id = floor(fd); float k = rnd(id), e = min(min(fract(fd.x), 1. - fract(fd.x)), min(fract(fd.y), 1. - fract(fd.y)));
        c = mix(c, mix(mix(uPal[19], uPal[18], k), uPal[1], step(.72, k)) * mix(.9, 1.1, st), vale * step(.32 - uMisc.z * .2, rnd(id + 7.)) * smoothstep(.02, .06, e) * smoothstep(.14, .06, cliff) * .8); c = mix(c, uPal[17], vale * smoothstep(.05, .02, e) * .6 * smoothstep(.14, .06, cliff));
        c = mix(c, mix(uPal[17], uPal[16], smoothstep(.3, .7, st)), brush(wood, st2, .16)); c *= mix(.82, 1.1, big);
    }
    float sn = uSkyC.w; if (sn > 0.) c = mix(c, uPal[15] * mix(.86, 1.04, st), brush(sn * 1.5 - .2 - cliff * 1.1 - (1. - ao) * .5 + (big - .5) * .5, st2, .2)); c *= mix(1., .7, uGndC.w * (1. - sn));
    n = normalize(n + vec3(s2.r - .5, 0., s2.g - .5) * .34 * mid + vec3(s3.r - .5, 0., s3.b - .5) * .4 * near); n = normalize(n * vec3(1.75, 1., 1.75)); c = lit(c, n, vP, ao, .02, 0.);
    if (uMisc.x > 0. && in_ > .5) { float h = vP.y / 2.5, w = fwidth(h), l = 1. - smoothstep(.5, 1.5, abs(fract(h - .5) - .5) / max(w, .0001)), m = 1. - smoothstep(.7, 1.9, abs(fract(h * .2 - .5) - .5) / max(w * .2, .0001)); c = mix(c, vec3(.16, .1, .055) * (uSkyC.rgb + uSunC.rgb * .3), uMisc.x * max(l * .4, m * .7) * smoothstep(900., 250., d) * (.55 + st * .7)); }
    o = vec4(haze(c, vP), 1.);
}`];
    T.groundD = [FRAME + LAND + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aI;
void main() { vec2 p = aI.xy + aP.xy * aI.z; gl_Position = uSVP * vec4(p.x, hgt(p) - .25 - aP.z * aI.z * .07, p.y, 1.); }`, `#version 300 es
precision mediump float; void main() {}`];

    /* ================================================================ trees */
    const TREE = `
layout(location=6) in vec4 iA; // x, y, z, turned
layout(location=7) in vec4 iB; // height, spread, luck, how much leaf it still has
layout(location=8) in vec4 iC; // tone, dry, burnt, fade
vec3 stand(vec3 q) {
    float c = cos(iA.w), s = sin(iA.w), k = q.y * q.y * iB.x * .03 * uWind.z, t = uEye.w; vec3 p = vec3(q.x * iB.y, q.y * iB.x, q.z * iB.y); p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
    p.xz += uWind.xy * k * (sin(t * 1.15 + iA.x * .11 + iA.z * .08) * .55 + sin(t * 2.7 + iB.z * 40.) * .16 + .62); return iA.xyz + p;
}
vec3 turn(vec3 n) { float c = cos(iA.w), s = sin(iA.w); return vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z); }
/* iC.w holds two things: how much of it can be seen (0 to 255) and, after the point, its share of the pixels */
vec2 there() { float m = (fract(iC.w) - .001) / .998 * 2. - 1.; return vec2(floor(iC.w) / 255., abs(m) > .985 ? sign(m) * 1.1 : m); }
`;
    const LEAF = TREE + `
layout(location=0) in vec4 aC; layout(location=1) in vec4 aN; layout(location=2) in vec4 aQ; uniform vec4 uLf[6];
// light, evergreen | dark, leaves out | autumn light, turned | autumn dark, fallen | twig, blossom | petals, shine-through
out vec2 vUV; out vec3 vN, vP, vA, vB, vF; out vec4 vK; flat out vec2 vD;
vec3 card(out float tile) {
    float luck = fract(aQ.w) / .99, ev = uLf[0].w, turned = (1. - ev) * smoothstep(0., 1., uLf[2].w * 1.75 - iB.z * .75), gone = (1. - ev) * clamp(uLf[3].w * 1.6 - iB.z * .6, 0., 1.), open = mix(uLf[1].w, 1., ev), size = aC.w, full = clamp((iB.w * 1.34 - luck) / .34, 0., 1.); tile = floor(aQ.w);
    /* leaves on this one? flowers? 0 no, 1 yes, and in between it's folding one thing away to open out the other */
    float lv = min(clamp(((1. - gone) * iB.w * 1.34 - luck) / .34, 0., 1.), clamp((open * 1.4 - fract(luck * 3.3) * .2 - .02) / .18, 0., 1.)), fw = min(full, clamp((uLf[4].w * 1.34 - fract(luck * 7.31)) / .34, 0., 1.)), leafy = step(.5, lv), bl = step(.5, fw), fold = abs(fw * 2. - 1.); if (bl < .5) fold *= abs(lv * 2. - 1.); vA = uLf[0].rgb; vB = uLf[1].rgb; vF = vec3(0.); vK = vec4(aN.w, uLf[5].w, 0., 1.); vec3 al = mix(uLf[2].rgb, uLf[3].rgb, fract(luck * 3.7) * .5 + iB.z * .35);
    vA = mix(vA, al, turned); vB = mix(vB, uLf[3].rgb * .55, turned); float dry = iC.y; vA = mix(vA, vec3(.42, .3, .12), dry * .8); vB = mix(vB, vec3(.2, .12, .05), dry * .8); vA *= 1. + iC.x * .5; vB *= 1. + iC.x * .4; size *= mix(.4, 1., open) * mix(1., .72, dry);
    if (bl > .5) { tile = 16.; vF = uLf[5].rgb; leafy = 1.; size = aC.w * .92; vK.z = 1.; }
    else if (leafy < .5) { if (ev > .5 || tile > 7.5) size = luck < .7 ? aC.w * clamp((.56 - iB.w) / .12, 0., 1.) : 0.; tile = 4.; { float leafed = open * (1. - gone) * smoothstep(.45, .85, iB.w); vec3 tw = mix(uLf[4].rgb, vec3(dot(uLf[4].rgb, vec3(.33))) * vec3(1.1, 1., .84), leafed * .75); vA = tw * mix(1.5, .62, leafed); vB = tw * mix(.8, .36, leafed); } vK.y = 0.; vK.z = -1.; if (ev < .5) size = aC.w * 1.1; }
    size *= fold;
    vA = mix(vA, vec3(.05, .045, .04), iC.z); vB = mix(vB, vec3(.02), iC.z); return stand(aC.xyz) + vec3(0., 1., 0.) * sin(uEye.w * 3.1 + luck * 60.) * .012 * size * iB.y * uWind.z * vK.y + vec3(size * iB.x);
}`;
    T.leaf = [FRAME + LENS + LEAF + `
void main() {
    float tile, s; vec3 w = card(tile); vec3 c = stand(aC.xyz); s = w.x - c.x; float yy = w.y - s; c.y = yy; s *= mix(1., iB.y / iB.x, .5);
    float r = tile == 5. || tile == 4. || tile > 7.5 && tile < 15.5 ? (fract(aQ.w * 3.1) - .5) * .5 : aQ.z + sin(uEye.w * 1.7 + aQ.w * 9.) * .05 * uWind.z, cr = cos(r), sr = sin(r); vec2 q = aQ.xy, k = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y) * .5;
    vec3 up = tile == 5. || tile > 7.5 && tile < 15.5 ? normalize(vec3(0., 1., 0.) + uUp.xyz * .5) : uUp.xyz, p = c + (uRight.xyz * k.x + up * k.y) * s; vP = p; vN = turn(aN.xyz); vD = there(); vK.w *= vD.x * lens(c, s * .5) * going(c, s * .5, vD.x);
    /* no two of them lean the same way, so when they sway past one another they slide through. Flat ones change places all at once, and it shows */
    p += normalize(p - uEye.xyz) * dot(k, fract(aQ.w * vec2(13.7, 41.3)) - .5) * min(s, 1.5) * 1.3;
    vec2 cell = vec2(mod(tile, 8.), floor(tile / 8.)); vUV = (cell + vec2(q.x * .5 + .5, .5 - q.y * .5) * .97 + .015) / vec2(8., 4.); gl_Position = uVP * vec4(p, 1.); if (s <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}`, FRAME + LIGHT + SOFT + `
in vec2 vUV; in vec3 vN, vP, vA, vB, vF; in vec4 vK; flat in vec2 vD; uniform sampler2D uLeaf; out vec4 o;
${LENS}
void main() {
    if (spare(vD.y)) discard; vec4 t = texture(uLeaf, vUV); float bare = step(vK.z, -.5), a = clamp((t.a - mix(.42, .2, bare)) / max(fwidth(t.a), .001) + .5, 0., 1.) * vK.w * pane(vP, vD.x); if (vK.w < .995) a = soft(a); if (a < .04) discard;
    vec3 alb = mix(vB, vA, smoothstep(.12, .82, t.r)); alb *= mix(vec3(.93, 1.02, .82), vec3(1.08, .98, 1.02), t.g); if (vK.z > .5) alb = mix(alb, vF * (.62 + t.r * .5), t.b);
    vec3 n = normalize(vN); alb = mix(alb, vec3(.82, .86, .93), smoothstep(.25, .9, uSkyC.w * 1.2 * (n.y * .6 + .4) + (t.r - .5) * .7) * mix(.85, .3, bare));
    vec3 c = lit(alb, normalize(n + vec3(0., (t.r - .5) * .7, 0.)), vP, vK.x * (.72 + t.r * .42), .42, vK.y * .8); o = vec4(haze(c, vP), a);
}`];
    T.leafD = [FRAME + LEAF + `
out vec2 vU;
void main() { vD = there(); float tile, s; vec3 w = card(tile); vec3 c = stand(aC.xyz); s = w.x - c.x; s *= mix(1., iB.y / iB.x, .5); vec3 R = normalize(cross(vec3(0., 1., .01), uSun.xyz)), U = cross(uSun.xyz, R); float cr = cos(aQ.z), sr = sin(aQ.z); vec2 q = aQ.xy, k = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y) * .5; vec3 p = c + (R * k.x + U * k.y) * s; vec2 cell = vec2(mod(tile, 8.), floor(tile / 8.)); vU = (cell + vec2(q.x * .5 + .5, .5 - q.y * .5) * .97 + .015) / vec2(8., 4.); gl_Position = uSVP * vec4(p, 1.); if (s <= 0. || iC.w < 128.) gl_Position = vec4(2., 2., 2., 1.); }`,
    `#version 300 es
precision highp float; in vec2 vU; flat in vec2 vD; uniform sampler2D uLeaf; ${SOFT} void main() { if (texture(uLeaf, vU).a < .5 || spare(vD.y)) discard; }`];

    /* ================================================================ solid things: one of them, many of them, or something with bones */
    const SOLID = flags => FRAME + flags.map(f => '#define ' + f + '\n').join('') + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in float aM; layout(location=4) in vec2 aU; layout(location=5) in vec4 aB;
#ifdef TREE
${TREE}
flat out vec2 vD;
#endif
#ifdef INST
layout(location=6) in vec4 i0; layout(location=7) in vec4 i1; layout(location=8) in vec4 i2; layout(location=9) in vec4 i3;
#endif
#ifdef SKIN
uniform mat4 uBones[26];
#endif
uniform mat4 uModel; uniform vec4 uTint;
out vec3 vP, vN, vC, vL; out vec2 vU; flat out float vM; out vec3 vS; out vec4 vT;
void main() {
    vec3 p = aP, n = aN; vC = aC; vM = aM; vU = aU; vS = vec3(aB.y / 255. * 1.4, 1., 0.); vL = aP; vT = vec4(1., 1., 1., 0.);
#ifdef SKIN
    mat4 b = uBones[int(aB.x + .5)]; p = (b * vec4(p, 1.)).xyz; n = mat3(b) * n;
#endif
#ifdef INST
    vec4 q = vec4(p, 1.); p = vec3(dot(i0, q), dot(i1, q), dot(i2, q)); n = vec3(dot(i0.xyz, n), dot(i1.xyz, n), dot(i2.xyz, n)); vT = vec4(i3.rgb, 0.); vS.z = i3.a; vL = aP * length(i0.xyz);
#elif defined(TREE)
    p = stand(p); n = turn(n); vC *= uTint.rgb * mix(1., .16, iC.z) * (1. + iC.x * .3); vD = there(); vS.y = vD.x; vU *= vec2(1., iB.x * .35);
#else
    p = (uModel * vec4(p, 1.)).xyz; n = mat3(uModel) * n; vT = uTint;
#endif
    if (aB.z > 0.) p.xz += uWind.xy * sin(uEye.w * 2.3 + p.x + p.z * 1.3) * .06 * uWind.z * aB.z / 255.;
    vP = p; vN = normalize(n); gl_Position = uVP * vec4(p, 1.);
}`;
    const SOLIDF = FRAME + LIGHT + PEEK + LENS + SOFT + `
in vec3 vP, vN, vC, vL; in vec2 vU; flat in float vM; in vec3 vS; in vec4 vT; uniform sampler2DArray uMat; uniform vec4 uGlow; out vec4 o;
void main() {
    float seen = soft(vS.y * peek(vP)); if (seen < .04) discard; vec3 n = normalize(vN), alb = vC * vC * mix(vec3(1.), vT.rgb, 1.); float ao = vS.x; int m = int(vM + .5); vec4 t; vec2 u = vU;
    if (m == 8) { o = vec4(haze(vC * vC * uGlow.rgb * uGlow.a + alb * .25, vP), seen); return; }
    vec3 a = abs(n); if (m == 1 || m == 6 || m == 0) u = (a.y > .62 ? vL.xz : a.x > a.z ? vL.zy : vL.xy); float k = m == 1 ? .52 : m == 6 ? .4 : m == 2 ? .32 : m == 3 ? 1. : m == 4 ? 1. : m == 7 ? .6 : m == 5 ? 1.2 : .8; t = texture(uMat, vec3(u * k, float(m)));
    float depth = m == 1 ? .95 : m == 2 ? .9 : m == 3 ? .7 : m == 4 ? .8 : m == 5 ? .32 : .55; alb *= mix(1., t.r / .64, depth); alb *= mix(vec3(1.), mix(vec3(1.1, .98, .86), vec3(.88, .98, 1.1), t.b), m == 1 || m == 2 ? .55 : .2); ao *= 1. - t.g * (m == 1 ? .62 : .4);
    if (m == 1 || m == 6) { float s = texture(uStroke, vP.xz * .4 + vP.y * .31).g; alb = mix(alb, vec3(.13, .16, .055), smoothstep(.35, .75, s * .7 + n.y * .34 + vS.z - .28) * clamp(vS.z * 1.7, 0., 1.)); }
    if (m != 5) { float s = texture(uStroke, vP.xz * .3).r; alb = mix(alb, vec3(.8, .85, .93), smoothstep(.3, .62, uSkyC.w * (n.y * 1.5 - .42) + (s - .5) * .3)); }
    o = vec4(haze(lit(alb, normalize(n + (t.r - .6) * .3), vP, ao, m == 5 ? .22 : .06, 0.), vP), seen);
}`;
    /* people and dry stone don't step aside for anybody */
    const SOLIDS = SOLIDF.replace('peek(vP)', 'smoothstep(.15, .5, distance(vP, uEye.xyz))'), SOLIDW = SOLIDF.replace('in vec4 vT;', 'in vec4 vT; flat in vec2 vD;').replace('float seen = soft(vS.y * peek(vP));', 'if (spare(vD.y)) discard; float seen = soft(vS.y * lens(vP, 0.) * going(vP, 0., vD.x) * pane(vP, vD.x));');
    const DEPTH = `#version 300 es
precision mediump float; void main() {}`;
    const SOLIDD = flags => SOLID(flags).replace('gl_Position = uVP', 'gl_Position = uSVP');
    T.thing = [SOLID([]), SOLIDF]; T.thingD = [SOLIDD([]), DEPTH]; T.many = [SOLID(['INST']), SOLIDS]; T.manyD = [SOLIDD(['INST']), DEPTH]; T.wood = [SOLID(['TREE']), SOLIDW]; T.woodD = [SOLIDD(['TREE']), DEPTH]; T.bones = [SOLID(['SKIN']), SOLIDS]; T.bonesD = [SOLIDD(['SKIN']), DEPTH];
    /* things that aren't there yet: chalk on air */
    const GHOST = FRAME + NOISE + `
in vec3 vP, vN, vC, vL; in vec2 vU; flat in float vM; in vec3 vS; in vec4 vT; uniform vec4 uGhost; out vec4 o;
void main() { vec3 v = normalize(uEye.xyz - vP); float e = 1. - abs(dot(normalize(vN), v)), s = texture(uStroke, gl_FragCoord.xy / 260.).b, a = (.2 + e * e * .8) * smoothstep(.18, .7, s + e * .4) * uGhost.a; o = vec4(uGhost.rgb * a, a); }`;
    T.ghost = [SOLID([]), GHOST]; T.ghosts = [SOLID(['INST']), GHOST];

    /* ================================================================ grass, worked out from scratch every frame */
    T.grass = [FRAME + NOISE + LAND + `
uniform sampler2D uG1, uG2, uPlan; uniform vec4 uGrid; uniform float uGrow; uniform vec3 uPal[20]; out vec2 vUV; out vec3 vP, vA, vB, vF; out vec4 vK;
void main() {
    int n = int(uGrid.w); ivec2 g = ivec2(gl_InstanceID % n, gl_InstanceID / n) + ivec2(floor(uGrid.xy / uGrid.z)); uvec2 u = uvec2(g + 65536); uint h = u.x * 374761393u + u.y * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; float r1 = float(h & 1023u) / 1023., r2 = float((h >> 10) & 1023u) / 1023., r3 = float((h >> 20) & 1023u) / 1023., r4 = fract(r1 * 7.13 + r2 * 3.7);
    vec2 p = (vec2(g) + .5 + (vec2(r1, r2) - .5) * .95) * uGrid.z; gl_Position = vec4(2., 2., 2., 1.); vUV = vec2(0.); vP = vA = vB = vF = vec3(0.); vK = vec4(0.); if (max(abs(p.x), abs(p.y)) > 508.) return;
    vec2 q = p / 1024. + .5; vec4 a = textureLod(uG1, q, 0.), b = textureLod(uG2, q, 0.), pl = textureLod(uPlan, q, 0.); float reach = uGrid.z * uGrid.w * .5, d = distance(p, uGrid.xy + reach), edge = smoothstep(reach, reach * .66, d), st = texture(uStroke, p * .0148).r, big = textureLod(uNoise, p * .0061, 0.).r, wet = smoothstep(.2, .75, a.a + (big - .5) * .35);
    float bare = max(pl.r * 1.7, max(pl.g * 2., pl.b * 1.4)) + pl.a * 1.7 + b.r * 1.4 + uSkyC.w * 1.05, want = a.r * (.35 + .65 * b.g), tile = 8., size = .3 + .32 * r3, kind = r4; if (bare > .8 || edge <= 0.) return;
    vec3 gl = mix(mix(uPal[2], uPal[1], .35 + (1. - st) * .3), mix(uPal[0], uPal[1], (1. - st) * .75), wet); vA = gl * 1.18; vB = gl * .56; float petal = 0.;
    if (a.b > r3 * .9 + .12) { want = a.b * .5; if (a.a > .42 && kind < .4) { tile = 10.; size = .7 + r3 * .4; vA = uPal[0] * .92; vB = uPal[1] * .5; } else if (kind < .75) { tile = 21.; size = .4; vA = uPal[3]; vB = uPal[4]; } else { tile = 8.; size = .34; } }
    else if (a.g > r3 * .8 + .1) { want = .5 + a.g * .5; if (kind < .24) { tile = 13.; size = .6 + r3 * .4; vA = uPal[9] * 1.1; vB = uPal[10] * .7; } else if (kind < .56) { tile = 12.; size = .55 + r3 * .3; vA = mix(uPal[9], uPal[1], .5); vB = uPal[10] * .7; petal = uYear.y * .9 + uYear.x * .2; vF = vec3(.26, .19, .42); } else { tile = 21.; size = .5; vA = uPal[2]; vB = uPal[2] * .4; } }
    else if (a.a > .74 && kind < .5) { tile = 17.; size = .9 + r3 * .7; want = .7; }
    else if (kind < .2 * uMisc.w * a.r) { float f = fract(r2 * 9.7); tile = f < .45 ? 14. : 11.; petal = 1.; size = f < .45 ? .36 : .6; float hue = textureLod(uNoise, p * .017, 0.).g; vF = hue < .4 ? vec3(.86, .82, .7) : hue < .52 ? vec3(.62, .1, .06) : hue < .66 ? vec3(.86, .66, .14) : vec3(.3, .28, .58); }
    else if (kind > .72) { tile = 9.; size *= 1.3; }
    if (r3 * 1.05 > want * 1.35 - bare) return; size *= mix(.5, 1., edge) * (.75 + .5 * a.r); if (b.a > .5) size *= .45; size *= uGrow;
    int v = gl_VertexID; vec2 k = vec2(float(v & 1) * 2. - 1., float(v >> 1)); float y = hgt(p); vec3 R = normalize(vec3(uRight.x, 0., uRight.z)), U = normalize(vec3(0., 1., 0.) + uUp.xyz * .75), c = vec3(p.x, y - .04, p.y); float w = sin(uEye.w * 1.7 + p.x * .22 + p.y * .17) * .5 + sin(uEye.w * 3.9 + r1 * 30.) * .2 + .5; vP = c + R * k.x * size * .62 + U * k.y * size + vec3(uWind.x, 0., uWind.y) * k.y * size * .28 * w * uWind.z;
    float flip = r1 > .5 ? 1. : -1.; vec2 cell = vec2(mod(tile, 8.), floor(tile / 8.)); vUV = (cell + vec2(k.x * flip * .5 + .5, 1. - k.y) * .97 + .015) / vec2(8., 4.); vK = vec4(k.y, petal, 1. - b.b * .5, 1.); gl_Position = uVP * vec4(vP, 1.);
}`, FRAME + LIGHT + `
in vec2 vUV; in vec3 vP, vA, vB, vF; in vec4 vK; uniform sampler2D uLeaf; out vec4 o;
void main() { vec4 t = texture(uLeaf, vUV); float a = clamp((t.a - .4) / max(fwidth(t.a), .001) + .5, 0., 1.); if (a < .05) discard; vec3 c = mix(vB, vA, smoothstep(.1, .8, t.r) * (.5 + .5 * vK.x)); c = mix(c, vF * (.6 + t.r * .5), t.b * vK.y); o = vec4(haze(lit(c, vec3(0., 1., 0.), vP, vK.z * (.62 + .38 * vK.x), .35, .32 * vK.x), vP), a); }`];

    /* ================================================================ water */
    T.water = [FRAME + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aU; out vec3 vP; out vec4 vU; void main() { vP = aP; vU = aU; gl_Position = uVP * vec4(aP, 1.); }`, FRAME + LIGHT + `
in vec3 vP; in vec4 vU; uniform vec4 uFlow; out vec4 o; // how much, how fast, stillness
void main() {
    float t = uEye.w * uFlow.y, s = texture(uStroke, vec2(vU.x * .16 + .5, vU.y * .045 - t * .05)).r, r = texture(uStroke, vec2(vU.x * .3, vU.y * .12 - t * .16)).b, w = uFlow.x * vU.z, edge = abs(vU.x) + (s - .5) * .34; float a = smoothstep(w, w - .24, edge); if (a < .02) discard;
    vec3 v = normalize(uEye.xyz - vP), n = normalize(vec3((r - .5) * .5, 1., (s - .5) * .5)); float f = .04 + .96 * pow(1. - max(dot(n, v), 0.), 4.); vec3 deep = vec3(.045, .075, .07), c = lit(mix(deep, vec3(.2, .22, .16), smoothstep(w - .5, w, edge)), n, vP, 1., .2, 0.); c = mix(c, uSkyC.rgb * 1.25, clamp(f, 0., .75)); float sh = shadowAt(vP, n);
    c += uSunC.rgb * sh * pow(max(dot(reflect(-uSun.xyz, n), v), 0.), 60.) * .7; float foam = smoothstep(.6, .78, r * .6 + s * .5 + (1. - uFlow.z) * .1 - (1. - edge / max(w, .01)) * .16) * (1. - uFlow.z) ; c = mix(c, (uSkyC.rgb + uSunC.rgb * sh) * .72, foam * .7); o = vec4(haze(c, vP), a * .93);
}`];

    /* ================================================================ sky */
    T.sky = [FRAME + `out vec2 vQ; void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2. - 1.; vQ = p; gl_Position = vec4(p, 1., 1.); }`, FRAME + NOISE + `
in vec2 vQ; uniform mat4 uInv; uniform vec4 uSky[6]; out vec4 o; // top, cover | middle, streak | low, stars | cloud light, sun disc | cloud shade, moon | moon direction
void main() {
    vec4 a = uInv * vec4(vQ, 1., 1.); vec3 d = normalize(a.xyz / a.w - uEye.xyz); float h = max(d.y, 0.); vec2 br = d.xz / (h + .16); float st = texture(uStroke, br * .13 + d.y).r, st2 = texture(uStroke, br * .31).g; h = clamp(h + (st - .5) * .035, 0., 1.);
    vec3 c = mix(uSky[2].rgb, uSky[1].rgb, smoothstep(0., .24, h)); c = mix(c, uSky[0].rgb, smoothstep(.12, .72, h)); float g = max(dot(d, uSun.xyz), 0.); c += uSunC.rgb * (pow(g, 9.) * uFogP.y * .55 + pow(g, 90.) * .22 * uSky[3].w);
    if (uSky[2].w > 0.) { vec2 q = d.xz / (abs(d.y) + .25) * 34.; vec2 i = floor(q); float r = rnd(i), l = length(fract(q) - .5 - (vec2(rnd(i + 3.), rnd(i + 9.)) - .5) * .7); c += vec3(.8, .86, 1.) * smoothstep(.12, .0, l) * step(.8, r) * (r - .8) * 4.6 * uSky[2].w * smoothstep(.02, .2, d.y); }
    vec3 m = uSky[5].xyz; float mo = dot(d, m); if (uSky[4].w > 0.) c += vec3(.86, .88, .8) * uSky[4].w * (smoothstep(.99955, .9997, mo) * .95 + pow(max(mo, 0.), 260.) * .13);
    vec2 w = uWind.xy * uEye.w * .0016; float n = texture(uNoise, br * vec2(.052, .052 + uSky[1].w * .05) + w).r * .58 + texture(uNoise, br * .13 + w * 1.7).g * .3 + texture(uNoise, br * .33 + w * 2.).b * .13, cov = uSky[0].w, k = smoothstep(.74 - cov * .5, .92 - cov * .42, n + (st - .5) * .15 + (st2 - .5) * .07) * smoothstep(-.01, .09, d.y);
    float lit = smoothstep(-.2, .35, n - texture(uNoise, br * vec2(.052) + w - uSun.xz * .035).r * .58 - .3 + (st - .5) * .4); vec3 cl = mix(uSky[4].rgb, uSky[3].rgb, clamp(lit + pow(g, 6.) * .3, 0., 1.)); c = mix(c, cl, k * .93); c += uSunC.rgb * smoothstep(.99965, .9998, g) * 6. * uSky[3].w * (1. - k);
    if (d.y < 0.) c = mix(c, uFogC.rgb, smoothstep(0., -.03, d.y)); o = vec4(c, 1.);
}`];

    /* ================================================================ smoke, rain, birds, sparks */
    T.sprite = [FRAME + `
layout(location=6) in vec4 iA; layout(location=7) in vec4 iB; layout(location=8) in vec4 iC; out vec2 vU; out vec4 vC; out vec3 vP; // x y z size | colour | tile, turn, stretch, how much it glows
void main() { vec2 q = vec2(float(gl_VertexID & 1) * 2. - 1., float(gl_VertexID >> 1) * 2. - 1.); float c = cos(iC.y), s = sin(iC.y); vec2 k = vec2(c * q.x - s * q.y * iC.z, s * q.x + c * q.y * iC.z) * iA.w * .5; vP = iA.xyz + uRight.xyz * k.x + uUp.xyz * k.y; vC = vec4(iB.rgb, iB.a); vec2 cell = vec2(mod(iC.x, 4.), floor(iC.x / 4.)); vU = (cell + vec2(q.x * .5 + .5, .5 - q.y * .5) * .98 + .01) / 4.; vC.w = iB.a; gl_Position = uVP * vec4(vP, 1.); vC.rgb *= iB.a; vC.w *= 1. - iC.w; }`, FRAME + `
in vec2 vU; in vec4 vC; in vec3 vP; uniform sampler2D uSprite; out vec4 o; void main() { vec4 t = texture(uSprite, vU); o = vec4(t.rgb * vC.rgb * t.a, vC.a * t.a); }`];

    /* ================================================================ chalk on the ground */
    T.mark = [FRAME + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aU; layout(location=2) in vec4 aC; out vec4 vU, vC; void main() { vU = aU; vC = aC; gl_Position = uVP * vec4(aP, 1.); gl_Position.z -= .0004 * gl_Position.w; }`, FRAME + NOISE + `
in vec4 vU, vC; uniform float uFaint; out vec4 o; void main() { float s = texture(uStroke, vec2(vU.y * .09, vU.x * .22 + .5)).b, e = 1. - smoothstep(.55, 1., abs(vU.x)), a = vC.a * e * smoothstep(.1, .62, s + .22) * uFaint; if (vU.z > 0.) a *= step(.42, fract(vU.y / vU.z - uEye.w * vU.w)); if (a < .01) discard; o = vec4(vC.rgb * a, a); }`];

    /* ================================================================ afterwards */
    const TRI = `#version 300 es
precision highp float; out vec2 vQ; void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vQ = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
    /* Push the pixels about until they agree with their neighbours. This is where it stops being a photograph. */
    T.daub = [TRI, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT; uniform vec4 uP; uniform vec4 uAt; out vec4 o; // pixel, reach | where to be careful
void main() {
    float far = smoothstep(.12, .62, length((vQ - uAt.xy) * vec2(uAt.z, 1.))), s = mix(uP.z, uP.w, far), w = 0.; vec3 c0 = min(texture(uT, vQ).rgb, vec3(4.)), sum = vec3(0.);
    for (int k = 0; k < 8; k++) { // eight slices of a circle; the one that agrees with itself the most wins
        float a = float(k) * .7853982 + .2; vec3 m = c0, v = c0 * c0; vec2 d = vec2(cos(a), sin(a)), t = vec2(-d.y, d.x); vec3 c;
        c = min(texture(uT, vQ + d * s * uP.xy).rgb, vec3(4.)); m += c; v += c * c; c = min(texture(uT, vQ + (d * 1.95 + t * .44) * s * uP.xy).rgb, vec3(4.)); m += c; v += c * c; c = min(texture(uT, vQ + (d * 1.95 - t * .44) * s * uP.xy).rgb, vec3(4.)); m += c; v += c * c;
        c = min(texture(uT, vQ + d * 3. * s * uP.xy).rgb, vec3(4.)); m += c; v += c * c; c = min(texture(uT, vQ + (d * 2.85 + t * .95) * s * uP.xy).rgb, vec3(4.)); m += c; v += c * c; c = min(texture(uT, vQ + (d * 2.85 - t * .95) * s * uP.xy).rgb, vec3(4.)); m += c; v += c * c;
        m /= 7.; vec3 e = abs(v / 7. - m * m); float q = 1. / (1. + pow((e.r + e.g + e.b) * 1100. / (.02 + dot(m, vec3(.33))), 3.)); sum += m * q; w += q;
    }
    o = vec4(w > .00001 ? mix(sum / w, c0, .08) : c0, 1.);
}`];
    T.down = [TRI, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT; uniform vec4 uP; out vec4 o; void main() { vec2 d = uP.xy; vec3 c = texture(uT, vQ).rgb * 4.; c += texture(uT, vQ + d).rgb + texture(uT, vQ - d).rgb + texture(uT, vQ + vec2(d.x, -d.y)).rgb + texture(uT, vQ + vec2(-d.x, d.y)).rgb; c /= 8.; if (uP.z > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uP.z, uP.z * 2.2, l); } o = vec4(min(c, vec3(6.)), 1.); }`];
    T.up = [TRI, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT; uniform vec4 uP; out vec4 o; void main() { vec2 d = uP.xy; vec3 c = texture(uT, vQ + vec2(d.x, 0.)).rgb + texture(uT, vQ - vec2(d.x, 0.)).rgb + texture(uT, vQ + vec2(0., d.y)).rgb + texture(uT, vQ - vec2(0., d.y)).rgb; c += texture(uT, vQ + d * .7).rgb + texture(uT, vQ - d * .7).rgb + texture(uT, vQ + vec2(d.x, -d.y) * .7).rgb + texture(uT, vQ + vec2(-d.x, d.y) * .7).rgb; o = vec4(c / 8. * uP.z, 1.); }`];
    T.last = [TRI, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT, uB, uWeave, uStroke; uniform vec4 uP, uQ, uW, uV; out vec4 o; // exposure, bloom, vignette, time | aspect, pixel height, colour, warmth | wipe, its paper
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
void main() {
    vec2 s = vec2(vQ.x * uQ.x, vQ.y); vec4 k1 = texture(uStroke, s * 1.15), k2 = texture(uStroke, mat2(.3, .95, -.95, .3) * s * 2.3); vec3 c = texture(uT, vQ + (vec2(k2.r, k2.g) - .5) * .0016 / vec2(uQ.x, 1.)).rgb; c = mix(c, texture(uB, vQ).rgb * uV.w, uP.y); c *= uP.x;
    c = (c * (2.2 * c + .1)) / (c * (2.05 * c + .62) + .115); c = pow(max(c, vec3(0.)), vec3(1. / 2.2)); float l = lum(c); c = mix(vec3(l), c, uQ.z); c = mix(c, c * vec3(1.045, 1., .93) + vec3(.012, .004, -.008), uQ.w * smoothstep(.15, .9, l)); c = mix(c, c * vec3(.96, .985, 1.05) + vec3(.004, .004, .012), (1. - smoothstep(0., .45, l)) * .75); c = mix(c, c * c * (3. - 2. * c), .2);
    float w = texture(uWeave, gl_FragCoord.xy / 128.).r - .5, r = (k1.g - .5) * .035 + (k2.b - .5) * .03; c *= 1. + w * .075 * (1. - l * .4) + r; vec2 q = (vQ - .5) * vec2(1.1, 1.); c *= 1. - uP.z * smoothstep(.22, .95, dot(q, q) * 2.2);
    if (uW.x > 0.) { float p = texture(uStroke, s * .42).r * .5 + texture(uStroke, s * 1.05 + .3).g * .3 + (vQ.x * .24 + (1. - vQ.y) * .12) , a = smoothstep(p - .05, p + .015, uW.x * 1.16 - .03), e = smoothstep(.0, .04, a) * (1. - smoothstep(.5, 1., a)); vec3 g = uV.rgb * (1. + w * .11 + r * .5); c = mix(c, g, a); c *= 1. - e * .12; }
    o = vec4(c, 1.);
}`];
    /* The surveyor's hand: paper, soft pencil, a little wash. uP: pixel size, how far along he is. */
    T.sketch = [TRI, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT, uStroke, uWeave; uniform vec4 uP, uQ; out vec4 o;
float L(vec2 p) { vec3 c = texture(uT, p).rgb; c = c / (c + .55); return dot(c, vec3(.3, .55, .15)) * 1.45; }
void main() {
    vec2 a = vec2(vQ.x * uQ.x, vQ.y), wob = (texture(uStroke, a * .9).rg - .5) * .0042, q = vQ + wob, d = uP.xy; float g = 0.; for (int i = 1; i <= 2; i++) { vec2 e = d * float(i) * 1.1; float x = L(q + vec2(e.x, 0.)) - L(q - vec2(e.x, 0.)), y = L(q + vec2(0., e.y)) - L(q - vec2(0., e.y)); g += sqrt(x * x + y * y) / float(i); }
    float l = L(q), grain = texture(uWeave, gl_FragCoord.xy / 128.).r, line = smoothstep(.1, .42, g * (.75 + grain * .5)), h = uQ.y; vec2 k = a * 88.; float ha = abs(fract(k.x * .8 + k.y * .62 + texture(uStroke, a * 2.).r * .8) - .5) * 2., hb = abs(fract(k.x * .55 - k.y * .9 + texture(uStroke, a * 2.3).g * .7) - .5) * 2., t = smoothstep(.62, .18, l), u = smoothstep(.36, .06, l);
    float s1 = smoothstep(uP.z * 2.2, uP.z * 2.2 - .5, texture(uStroke, a * .7).r + .1), s2 = smoothstep(uP.z * 2. - .8, uP.z * 2. - 1.3, texture(uStroke, a * .9 + .4).g - .4), ink = max(line * .86 * (1. - s1 * 0.), max(smoothstep(.62, .2, ha) * t * .42, smoothstep(.6, .2, hb) * u * .5) ) * (.72 + grain * .56);
    ink *= smoothstep(0., .5, uP.z * 1.5 - texture(uStroke, a * .55).r * .5 - vQ.x * .35); vec3 paper = vec3(.925, .885, .795) * (.965 + grain * .06), c = texture(uT, q).rgb; c = pow(c / (c + .5) * 1.25, vec3(.4545)); float w = smoothstep(.55, 1., uP.z) * .3 * smoothstep(.05, .3, min(min(vQ.x, 1. - vQ.x), min(vQ.y, 1. - vQ.y)) + (texture(uStroke, a).r - .5) * .2); paper = mix(paper, paper * mix(vec3(1.), c * 1.18, .8), w); o = vec4(mix(paper, vec3(.17, .145, .13), clamp(ink, 0., .9)), 1.);
}`];
    T.copy = [TRI, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT; out vec4 o; void main() { o = texture(uT, vQ); }`];
})();
