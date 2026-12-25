/* What the graphics card is told. Colours are worked in plain screen space, the way cel paint is:
 * one light tone, one lavender-tinted shade tone, a crisp line between them. */
(function () {
    'use strict';
    const S = window.WL.Shaders = {};

    const FRAME = `
layout(std140) uniform Frame {
    mat4 uVP; mat4 uSVP;
    vec4 uEye;     // xyz, time
    vec4 uSunDir;  // towards the light, shadow strength
    vec4 uSun;     // light colour, rim strength
    vec4 uShade;   // shade tint, softness of the line between
    vec4 uSkyA; vec4 uGndA;
    vec4 uFog;     // colour, most it can be
    vec4 uFogP;    // start, end, ground mist height, mist strength
    vec4 uHero;    // who we must not lose sight of, radius of the peephole
    vec4 uHeroS;   // where that is on screen, how deep, aspect
    vec4 uWind;    // direction xz, strength, gust
    vec4 uView;    // w, h, 1/w, 1/h
    vec4 uMap;     // the plan of the place: centre xz, 1/size, lamp strength
    vec4 uRight; vec4 uUp; // the camera's own; w: line width in pixels, world size of a pixel at distance 1
    vec4 uFwd;     // w: glow of the night things
};`;
    const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
` + FRAME + '\n';

    const LIGHT = `
uniform highp sampler2DShadow uShadow;
uniform sampler2D uLamps;
uniform sampler2D uNoise;
vec2 gUV = vec2(0.0);
float sunAt(vec3 wp, vec3 n) {
    if (uSunDir.w <= 0.0) return 1.0;
    vec3 p = (uSVP * vec4(wp + n * 0.045, 1.0)).xyz * 0.5 + 0.5;
    vec2 e = abs(p.xy - 0.5); if (max(e.x, e.y) > 0.495 || p.z > 0.999) return 1.0;
    float t = 1.1 / float(textureSize(uShadow, 0).x), s = 0.0; p.z -= 0.0011;
    s += texture(uShadow, vec3(p.xy + vec2(-0.6, -1.0) * t, p.z)); s += texture(uShadow, vec3(p.xy + vec2(1.0, -0.6) * t, p.z));
    s += texture(uShadow, vec3(p.xy + vec2(0.6, 1.0) * t, p.z)); s += texture(uShadow, vec3(p.xy + vec2(-1.0, 0.6) * t, p.z));
    s = s * 0.25; vec2 f = smoothstep(vec2(0.4), vec2(0.495), e); return mix(1.0, mix(s, 1.0, max(f.x, f.y)), uSunDir.w);
}
vec3 lampAt(vec3 wp) { return texture(uLamps, (wp.xz - uMap.xy) * uMap.z + 0.5).rgb * uMap.w * (1.0 - smoothstep(1.5, 7.0, wp.y) * 0.6); }
vec3 mist(vec3 c, vec3 wp) { float d = distance(uEye.xyz, wp); return mix(c, uFog.rgb, smoothstep(uFogP.x, uFogP.y, d) * uFog.a); }
float bayer(vec2 q) { ivec2 p = ivec2(q) & 3; int v = (((p.x ^ p.y) & 1) << 3) | ((p.y & 1) << 2) | (((p.x ^ p.y) & 2)) | ((p.y & 2) >> 1); return (float(v) + 0.5) / 16.0; }
/* keep her in view: things between us and her go lacy */
void peek(vec3 wp) {
    if (uHero.w < 0.0) { if (dot(wp - uEye.xyz, uFwd.xyz) < uHeroS.z - 1.15) discard; return; } // a cutscene: nobody stands in front of the camera
    if (uHero.w == 0.0 || wp.y < uHero.y + 0.35) return;
    float d = dot(wp - uEye.xyz, uFwd.xyz); if (d > uHeroS.z - 0.7) return;
    vec2 q = (gl_FragCoord.xy * uView.zw - uHeroS.xy) * vec2(uHeroS.w, 1.0);
    float r = length(q) / uHero.w; if (r > 1.0) return;
    if (bayer(gl_FragCoord.xy) > smoothstep(0.62, 1.0, r)) discard;
}
vec3 toon(vec3 base, vec3 n, vec3 wp, float ao, int kind, vec3 tn, float glow) {
    bool plain = kind > 15; if (plain) kind -= 16; // walls and floors: too big and flat to have a rim
    vec3 V = normalize(uEye.xyz - wp), L = uSunDir.xyz; float nl = dot(n, L), nv = max(dot(n, V), 0.0);
    float soft = kind == 5 ? uShade.w * 2.2 : uShade.w, k = nl * 0.5 + 0.5 + (ao - 1.0) * 0.6;
    float lit = smoothstep(0.5 - soft, 0.5 + soft, k) * sunAt(wp, n);
    vec3 dark = base * uShade.rgb; float g = dot(dark, vec3(0.3, 0.59, 0.11)); dark = mix(vec3(g), dark, 1.18);
    if (kind == 5) dark = mix(dark, base * vec3(0.98, 0.76, 0.8), 0.55);
    vec3 c = mix(dark, base * uSun.rgb, lit) + base * mix(uGndA.rgb, uSkyA.rgb, n.y * 0.5 + 0.5);
    c += base * lampAt(wp) * (0.6 + 0.4 * max(n.y, 0.0));
    float f = clamp(1.0 - nv, 0.0, 1.0), rim = smoothstep(0.6, 0.74, f * (0.72 + 0.5 * nl)) * uSun.a; if (plain) rim = 0.0;
    if (kind == 1) {
        vec3 T = normalize(tn), H = normalize(V * 0.9 + vec3(0.0, 1.0, 0.0) + L * 0.35); float th = dot(T, H) , s = sqrt(max(0.0, 1.0 - th * th));
        float ring = smoothstep(0.952, 0.966, s) * smoothstep(0.15, 0.4, n.y + 0.1); vec3 hi = min(base * 1.15 + vec3(0.26, 0.22, 0.2), vec3(1.05)); c = mix(c, hi, ring * (0.35 + 0.5 * lit)); c = mix(c, hi, smoothstep(0.984, 0.99, s) * ring * lit * 0.6);
        float q = abs(fract(gUV.x * 5.0 + 0.13 * sin(gUV.y * 7.0)) - 0.5); c *= 1.0 - 0.13 * (1.0 - smoothstep(0.02, 0.075, q)) * smoothstep(0.12, 0.3, gUV.y) * (1.0 - smoothstep(0.7, 0.98, gUV.y));
        rim *= 0.7;
    } else if (kind == 2) { float s = max(dot(n, normalize(L + V)), 0.0); c += smoothstep(0.945, 0.965, s) * 0.6 * (0.4 + 0.6 * lit) + pow(s, 9.0) * 0.12; }
    else if (kind == 3) { float m = dot(n, normalize(V * 0.7 + vec3(0.15, 0.75, 0.2))); vec3 b = base; c = mix(b * vec3(0.66, 0.5, 0.52), b, smoothstep(0.22, 0.3, m)); c = mix(c, min(b * 1.25 + 0.12, 1.2), smoothstep(0.62, 0.68, m)); c = mix(c, vec3(1.12, 1.08, 1.0), smoothstep(0.9, 0.93, m)); c *= 0.8 + 0.2 * lit; c += base * lampAt(wp) * 0.6; }
    else if (kind == 4) { vec3 R = reflect(-V, n); float q = floor(4.0 * (R.y * 0.5 + 0.5 + 0.18 * sin(R.x * 7.0 + uEye.w))) / 4.0; c = base * (0.72 + 0.62 * q) + pow(f, 2.5) * 0.55 * mix(base, vec3(1.0), 0.6); c += smoothstep(0.93, 0.95, max(dot(n, normalize(L + V)), 0.0)) * 0.9; }
    else if (kind == 6) { float s = max(dot(n, normalize(L + V + vec3(0.0, 0.3, 0.0))), 0.0); c += base * smoothstep(0.86, 0.95, s) * 0.16 + base * pow(f, 3.0) * 0.18; }
    else if (kind == 7) { c = base; rim = 0.0; }
    else if (kind == 8) { c = base * (0.86 + 0.14 * lit); rim = 0.0; }
    c += rim * (base * 0.55 + 0.1) * uSun.rgb * (0.35 + 0.65 * lit);
    return mix(c, base * (1.0 + glow * 0.9), min(1.0, glow * 1.4));
}`;

    /* ---------------------------------------------------------------- anything made in the sewing box */
    const VERT = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNrm; layout(location=2) in vec4 aLine; layout(location=3) in vec4 aCol;
layout(location=4) in vec2 aUV; layout(location=5) in uvec4 aMat; layout(location=6) in vec4 aTan; layout(location=7) in uvec4 aBone; layout(location=8) in vec4 aWgt;
out vec3 vW; out vec3 vN; out vec4 vC; out vec2 vUV; out vec3 vT; out float vAO; out vec4 vTint; out float vLY; flat out ivec2 vK; flat out float vGone;
uniform mat4 uModel;
#ifdef SKIN
uniform sampler2D uBones;
mat3x4 boneAt(uint b) { int x = int(b) * 3; return mat3x4(texelFetch(uBones, ivec2(x, 0), 0), texelFetch(uBones, ivec2(x + 1, 0), 0), texelFetch(uBones, ivec2(x + 2, 0), 0)); }
/* skirts go round legs. uDrape: her hips (place and size, then three directions), then hip, knee, ankle and toe, twice */
uniform vec4 uDrape[12];
/* how far out in direction o a length of leg from a to b would push cloth hanging at this height. It gives a bit to either side, like a tent over a pole;
 * above the leg it comes back in quickly, and below it the cloth simply hangs from wherever it was pushed to */
float shove(float y, vec2 o, vec4 a, vec4 b) {
    vec3 d = b.xyz - a.xyz; vec2 s = vec2(o.y, -o.x); float A = dot(a.xz, o), dA = dot(d.xz, o), la = dot(a.xz, s), ld = dot(d.xz, s), ya = a.y - y, R = max(a.w, b.w), wl = 1.0 / (4.6 * R), wy = 1.0 / (1.5 * R), ws = 0.35, e = -1.0;
    float t = clamp((dA - 2.0 * (wl * la * ld + wy * ya * d.y)) / (2.0 * (wl * ld * ld + wy * d.y * d.y) + 1e-5), 0.0, 1.0), l = la + t * ld, h = ya + t * d.y; e = A + t * dA + mix(a.w, b.w, t) - wl * l * l - wy * h * h;
    t = clamp((dA - 2.0 * (wl * la * ld + ws * ya * d.y)) / (2.0 * (wl * ld * ld + ws * d.y * d.y) + 1e-5), 0.0, 1.0);
    for (int i = 0; i < 2; i++) { l = la + t * ld; h = ya + t * d.y; if (h > 0.0) e = max(e, A + t * dA + mix(a.w, b.w, t) - wl * l * l - ws * h * h); t = d.y > 0.0 ? 1.0 : 0.0; }
    return e;
}
float drape(vec2 o, float y, float r) {
    float e = -1.0; for (int i = 4; i < 12; i += 4) for (int j = 0; j < 3; j++) e = max(e, shove(y, o, uDrape[i + j], uDrape[i + j + 1]));
    float x = e - r, w = 0.02; return (x > w ? x : x < -w ? 0.0 : (x + w) * (x + w) / (4.0 * w)) * smoothstep(0.105, 0.045, y);
}
#endif
#if defined(FOE) || defined(INST)
layout(location=9) in vec4 iPos;  // xyz, yaw
layout(location=10) in vec4 iA;   // scale, squash, phase, tilt
layout(location=11) in vec4 iTint;
layout(location=12) in vec4 iB;   // roll, blink, fade, glow
#endif
#ifdef FOE
uniform vec4 uPartP[16]; uniform vec4 uPartA[16]; uniform vec4 uPartW[16];
vec3 spin(vec3 p, vec3 a, float t) { float c = cos(t), s = sin(t); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
#endif
vec2 sway(vec3 p) { float t = uEye.w; return uWind.xy * (sin(t * 1.7 + p.x * 0.35 + p.z * 0.27) * 0.6 + sin(t * 3.1 + p.x * 0.9) * 0.25 + 0.5) * uWind.z; }
void main() {
    vec3 p = aPos, n = aNrm.xyz, l = aLine.xyz, t = aTan.xyz; float width = aLine.w * 127.0 / 63.0;
    vK = ivec2(aMat.yz); vAO = float(aMat.x) / 255.0; vUV = aUV; vC = aCol; vTint = vec4(0.0); vLY = aPos.y; vGone = 0.0;
#ifdef SKIN
    mat3x4 m = boneAt(aBone.x) * aWgt.x; if (aWgt.y > 0.0) m += boneAt(aBone.y) * aWgt.y; if (aWgt.z > 0.0) m += boneAt(aBone.z) * aWgt.z; if (aWgt.w > 0.0) m += boneAt(aBone.w) * aWgt.w;
    m = m * (1.0 / dot(aWgt, vec4(1.0))); // weights are bytes and don't quite add up; far from the origin that matters
    p = vec4(p, 1.0) * m; n = vec4(n, 0.0) * m; l = vec4(l, 0.0) * m; t = vec4(t, 0.0) * m;
    if (aMat.w > 0u) { // cloth below the waist: how far this bit stands off the innermost layer, so they all move out together
        vec3 q = p - uDrape[0].xyz, X = uDrape[1].xyz, Y = uDrape[2].xyz, Z = uDrape[3].xyz; float s = uDrape[0].w; vec3 h = vec3(dot(q, X), dot(q, Y), dot(q, Z)) / s; float r = max(length(h.xz), 1e-3), k = r - float(aMat.w - 1u) * 0.001; vec2 o = h.xz / r; float D = drape(o, h.y, k) * smoothstep(0.249, 0.17, r - k);
        if (D > 0.0) {
            vec2 e = vec2(o.x + o.y * 0.05, o.y - o.x * 0.05); float Da = (drape(normalize(e), h.y, k) - D) / (0.05 * r), Dy = (drape(o, h.y + 0.012, k) - D) / 0.012; vec3 O = X * o.x + Z * o.y, side = X * o.y - Z * o.x, up = Y; float sg = dot(n, O) < 0.0 ? -1.0 : 1.0; vec3 lean = side * clamp(Da, -2.5, 2.5) + up * clamp(Dy, -2.5, 2.5); n = normalize(n - sg * lean); l = normalize(l - (dot(l, O) < 0.0 ? -1.0 : 1.0) * lean + 1e-5);
            p += (O * D + Y * D * 0.24 * smoothstep(0.1, -0.35, h.y) + n * sg * (min(r - k, 0.06) * 0.7 - (sg < 0.0 ? 0.003 : 0.0)) * smoothstep(0.0, 0.05, D)) * s; // layers fan out a little whichever way the cloth now faces, and it doesn't stretch much, so the hem comes up
        }
    }
    p = (uModel * vec4(p, 1.0)).xyz; n = mat3(uModel) * n; l = mat3(uModel) * l; t = mat3(uModel) * t;
#endif
#ifdef FOE
    int b = int(aBone.x); vec4 P = uPartP[b], A = uPartA[b], W = uPartW[b];
    if (P.w < 0.5) { float a = W.z + A.w * sin(iA.z * W.x + W.y); if (W.w > 0.5) a = iA.z * W.x; p = P.xyz + spin(p - P.xyz, A.xyz, a); n = spin(n, A.xyz, a); l = spin(l, A.xyz, a); }
    else if (P.w < 1.5) { p.y = P.y + (p.y - P.y) * max(0.06, 1.0 - iB.y); }
    else if (P.w < 2.5) { p += A.xyz * A.w * sin(iA.z * W.x + W.y); }
    float sq = iA.y, wide = 1.0 / sqrt(max(sq, 0.2)); p *= vec3(wide, sq, wide); n = normalize(n * vec3(sq, wide, sq));
    float ct = cos(iA.w), st = sin(iA.w); p.yz = vec2(p.y * ct - p.z * st, p.y * st + p.z * ct); n.yz = vec2(n.y * ct - n.z * st, n.y * st + n.z * ct); l.yz = vec2(l.y * ct - l.z * st, l.y * st + l.z * ct);
    float cr = cos(iB.x), sr = sin(iB.x); p.xy = vec2(p.x * cr - p.y * sr, p.x * sr + p.y * cr); n.xy = vec2(n.x * cr - n.y * sr, n.x * sr + n.y * cr); l.xy = vec2(l.x * cr - l.y * sr, l.x * sr + l.y * cr);
#endif
#if defined(FOE) || defined(INST)
    float c = cos(iPos.w), s = sin(iPos.w); p *= iA.x;
#ifdef INST
    p.y *= iA.y; float tt = iA.w; p.yz = vec2(p.y * cos(tt) - p.z * sin(tt), p.y * sin(tt) + p.z * cos(tt)); n.yz = vec2(n.y * cos(tt) - n.z * sin(tt), n.y * sin(tt) + n.z * cos(tt));
#endif
    p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) + iPos.xyz; n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); l = vec3(l.x * c + l.z * s, l.y, -l.x * s + l.z * c); t = vec3(t.x * c + t.z * s, t.y, -t.x * s + t.z * c);
    vTint = iTint; vGone = iB.z; width *= min(1.0, iA.x * 1.2);
#ifdef INST
    vC.rgb *= mix(vec3(1.0), iTint.rgb, iTint.a); vTint = vec4(0.0); vC.a = max(vC.a, iB.w); float sw = float(aMat.w) / 255.0; p.xz += sway(p) * sw;
#endif
#endif
#if !defined(SKIN) && !defined(FOE) && !defined(INST)
    p = (uModel * vec4(p, 1.0)).xyz; n = mat3(uModel) * n; l = mat3(uModel) * l; t = mat3(uModel) * t; float sw = float(aMat.w) / 255.0; if (sw > 0.0) p.xz += sway(p) * sw;
#endif
#ifdef LINE
    float d = max(dot(p - uEye.xyz, uFwd.xyz), 0.1), px = uRight.w * uUp.w * d; 
#ifdef SKIN
    p += normalize(l + 1e-5) * min(px * 0.85, aMat.y == 6u ? 0.0072 : 0.0125) * width;
#else
    p += normalize(l + 1e-5) * min(px, 0.018 + 0.0006 * d) * width;
#endif
     if (width <= 0.001) p = vec3(0.0, -999.0, 0.0);
#endif
    vW = p; vN = n; vT = t;
#ifdef DEPTH
    gl_Position = uSVP * vec4(p, 1.0);
#else
    gl_Position = uVP * vec4(p, 1.0);
#endif
}`;
    const FRAG = `
in vec3 vW; in vec3 vN; in vec4 vC; in vec2 vUV; in vec3 vT; in float vAO; in vec4 vTint; in float vLY; flat in ivec2 vK; flat in float vGone;
uniform sampler2D uTexA; uniform sampler2D uTexB;
uniform vec4 uTint;    // wash over the whole thing
uniform vec4 uMagic;   // reveal height, dissolve, silhouette, no rim please
uniform vec4 uMagicC;  // the colour of the light that does it
out vec4 oC;
vec4 paint() { vec4 b = vec4(vC.rgb, 1.0); if (vK.y == 1) { vec4 t = texture(uTexA, vUV); b = vec4(b.rgb * t.rgb / max(t.a, 0.01), t.a); } else if (vK.y == 2) { vec4 t = texture(uTexB, vUV); b.rgb = mix(b.rgb, t.rgb / max(t.a, 0.01), t.a); } return b; }
#ifdef LINE
void main() {
    if (vGone > 0.0 && bayer(gl_FragCoord.xy) < vGone) discard;
#ifdef PEEK
    peek(vW);
#endif
    vec4 b = paint(); if (b.a < 0.4) discard; if (uMagic.y > 0.0) { float q = texture(uNoise, vW.xy * 0.55 + vW.z * 0.3).a; if (q < uMagic.y) discard; }
    vec3 c = b.rgb * b.rgb * vec3(0.52, 0.32, 0.46) + vec3(0.06, 0.02, 0.07); c = mix(c, c * uShade.rgb * 1.2, 0.35); c = mix(c, vTint.rgb, vTint.a * 0.8); c = mix(c, uTint.rgb, uTint.a * 0.8);
    if (vC.a > 0.35) c = b.rgb * 0.9; if (uMagic.z > 0.0) c = mix(c, uMagicC.rgb * 1.1, uMagic.z * step(uMagic.x, vLY)); oC = vec4(mist(c, vW), 1.0);
}
#else
void main() {
    if (vGone > 0.0 && bayer(gl_FragCoord.xy) < vGone) discard;
#ifdef PEEK
    peek(vW);
#endif
    gUV = vUV; vec4 b = paint(); if (b.a < 0.4) discard; vec3 n = normalize(vN + 1e-6);
#ifdef GLASS
    vec3 V = normalize(uEye.xyz - vW); if (dot(n, V) < 0.0) n = -n; float f = clamp(1.0 - dot(n, V), 0.0, 1.0); vec3 g = toon(b.rgb, n, vW, 1.0, 6, vT, vC.a); oC = vec4(g + pow(f, 2.0) * 0.3, 0.0); oC.a = clamp(uTint.a + f * 0.35, 0.0, 1.0); oC.rgb *= oC.a; if (uMagic.z > 0.0 && vLY > uMagic.x) discard; return;
#endif
    float edge = 0.0; if (uMagic.y > 0.0) { float q = texture(uNoise, vW.xy * 0.55 + vW.z * 0.3).a; if (q < uMagic.y) discard; edge = 1.0 - smoothstep(uMagic.y, uMagic.y + 0.07, q); }
    vec3 c = toon(b.rgb, n, vW, vAO, uMagic.w > 0.5 ? vK.x + 16 : vK.x, vT, vC.a);
    c = mix(c, vTint.rgb, vTint.a); c = mix(c, uTint.rgb * (0.75 + 0.35 * dot(n, uSunDir.xyz)), uTint.a);
    if (uMagic.z > 0.0) { float wave = 0.03 * sin(vW.x * 21.0 + uEye.w * 6.0) + 0.02 * sin(vW.z * 27.0 - uEye.w * 5.0), h = vLY + wave, a = smoothstep(uMagic.x - 0.01, uMagic.x + 0.01, h) * uMagic.z; vec3 V = normalize(uEye.xyz - vW); float f = pow(clamp(1.0 - dot(n, V), 0.0, 1.0), 1.6); vec3 g = mix(uMagicC.rgb, vec3(1.0, 0.98, 1.0), 0.45 + 0.4 * sin(vLY * 9.0 - uEye.w * 4.0) * 0.5) * (0.9 + f * 0.7); c = mix(c, g, a); c += uMagicC.rgb * exp(-abs(h - uMagic.x) * 34.0) * 1.6 * uMagic.z; }
    c += uMagicC.rgb * edge * 2.2; oC = vec4(mist(c, vW), vK.y == 1 ? clamp((b.a - 0.4) / max(fwidth(b.a), 0.02) + 0.5, 0.0, 1.0) : 1.0);
}
#endif`;
    const DEPTHF = `
in vec3 vW; in vec4 vC; in vec2 vUV; flat in ivec2 vK; flat in float vGone; uniform sampler2D uTexA; uniform vec4 uMagic;
void main() { if (vGone > 0.6) discard; if (vK.y == 1 && texture(uTexA, vUV).a < 0.4) discard; if (uMagic.y > 0.6) discard; }`;
    S.thing = (defs, pass) => { const d = defs.concat(pass === 'main' ? [] : [pass]).map(k => `#define ${k}\n`).join(''); return [HEAD + d + VERT, HEAD + d + (pass === 'DEPTH' ? DEPTHF : LIGHT + FRAG)]; };

    /* ---------------------------------------------------------------- blossom and leaves: many little cards that shade like one big puff */
    const LEAFV = `
layout(location=0) in vec2 aQ; layout(location=9) in vec4 iC; layout(location=10) in vec4 iN; layout(location=11) in vec4 iK;
out vec2 vUV; out vec3 vN; out vec3 vK; out vec3 vW; out float vAO;
void main() {
    vec3 c = iC.xyz; float t = uEye.w, r = fract(iN.w); vec2 w = uWind.xy * uWind.z * (sin(t * 1.1 + c.x * 0.21 + c.z * 0.17) * 0.5 + 0.5 + 0.3 * sin(t * 2.7 + r * 40.0)) * 0.11 * max(0.0, c.y - 1.0); c.xz += w;
    float a = r * 6.283 + sin(t * 1.9 + r * 60.0) * 0.1 * uWind.z, co = cos(a), si = sin(a);
#ifdef DEPTH
    vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir.xyz)), U = cross(uSunDir.xyz, R);
#else
    vec3 R = uRight.xyz, U = uUp.xyz;
#endif
    vec2 q = vec2(aQ.x * co - aQ.y * si, aQ.x * si + aQ.y * co) * iC.w; vec3 p = c + R * q.x + U * q.y + iN.xyz * iC.w * 0.15;
    float cell = floor(r * 3.999), row = floor(iN.w); vUV = ((aQ * 0.5 + 0.5) * 0.94 + 0.03 + vec2(cell, row)) * 0.25; vN = iN.xyz; vK = iK.rgb; vAO = iK.a; vW = p;
#ifdef DEPTH
    gl_Position = uSVP * vec4(p, 1.0);
#else
    gl_Position = uVP * vec4(p, 1.0);
#endif
}`;
    S.leaf = [HEAD + LEAFV, HEAD + LIGHT + `
in vec2 vUV; in vec3 vN; in vec3 vK; in vec3 vW; in float vAO; uniform sampler2D uLeaf; out vec4 oC;
void main() {
    vec4 t = texture(uLeaf, vUV); float a = t.a; if (a < 0.28) discard; peek(vW);
    vec3 n = normalize(vN), L = uSunDir.xyz; float k = dot(n, L) * 0.5 + 0.5 + (t.r - 0.5) * 0.35 + (vAO - 1.0) * 0.55, s = sunAt(vW, n);
    float lit = smoothstep(0.42, 0.52, k) * (0.45 + 0.55 * s), top = smoothstep(0.74, 0.84, k) * s; vec3 base = vK;
    vec3 c = mix(base * uShade.rgb * vec3(0.98, 0.93, 1.0), base * uSun.rgb, lit); c = mix(c, min(base * 1.08 + 0.1, vec3(1.06)), top * 0.75); c += base * mix(uGndA.rgb, uSkyA.rgb, n.y * 0.5 + 0.5) + base * lampAt(vW) * 0.9;
    c *= 0.94 + 0.1 * t.g; oC = vec4(mist(c, vW), clamp((a - 0.28) / max(fwidth(a), 0.02) + 0.5, 0.0, 1.0));
}`];
    S.leafD = [HEAD + '#define DEPTH\n' + LEAFV, HEAD + `in vec2 vUV; uniform sampler2D uLeaf; void main() { if (texture(uLeaf, vUV).a < 0.45) discard; }`];

    /* ---------------------------------------------------------------- grass that leans out of her way */
    S.grass = [HEAD + `
layout(location=0) in vec3 aP; layout(location=9) in vec4 iC; layout(location=10) in vec4 iK; out vec3 vC; out vec3 vW; out float vH;
uniform vec4 uFeet[8];
void main() {
    float c = cos(iC.w), s = sin(iC.w), h = aP.y; vec3 p = vec3(aP.x * c + aP.z * s, 0.0, -aP.x * s + aP.z * c) * iK.w; vec3 b = iC.xyz; float t = uEye.w;
    vec2 w = uWind.xy * uWind.z * (sin(t * 1.6 + b.x * 0.4 + b.z * 0.3) * 0.55 + 0.45 + 0.35 * sin(t * 3.7 + b.x * 1.7 - b.z)); vec2 bend = w * 0.16;
    for (int i = 0; i < 8; i++) { vec2 d = b.xz - uFeet[i].xy; float r = uFeet[i].z, q = dot(d, d); if (r > 0.0 && q < r * r) { float l = sqrt(q) + 0.001; bend += d / l * (1.0 - l / r) * 0.5; } }
    p.xz += bend * h * h * iK.w * 2.2; p.y = h * iK.w * (1.0 - min(0.6, dot(bend, bend) * 1.2)); p += b; vC = iK.rgb; vH = h; vW = p; gl_Position = uVP * vec4(p, 1.0);
}`, HEAD + LIGHT + `
in vec3 vC; in vec3 vW; in float vH; out vec4 oC;
void main() { float s = sunAt(vW, vec3(0.0, 1.0, 0.0)); vec3 b = vC * mix(vec3(0.86, 0.9, 0.9), vec3(1.13, 1.1, 0.98), vH); vec3 c = mix(b * uShade.rgb, b * uSun.rgb, s) + b * uSkyA.rgb + b * lampAt(vW); oC = vec4(mist(c, vW), 1.0); }`];

    /* ---------------------------------------------------------------- the ground, painted from a plan */
    S.ground = [HEAD + `layout(location=0) in vec3 aPos; out vec3 vW; void main() { vW = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`, HEAD + LIGHT + `
in vec3 vW; uniform sampler2D uPlan; uniform sampler2D uTileA; uniform sampler2D uTileB; uniform vec4 uG[9]; uniform vec4 uGK; out vec4 oC;
void main() {
    vec2 p = vW.xz; vec4 s = texture(uPlan, (p - uMap.xy) * uMap.z + 0.5), n1 = texture(uNoise, p * 0.011), n2 = texture(uNoise, p * 0.083 + 0.3), n3 = texture(uNoise, p * 0.61);
    float a = n1.r * 0.72 + n2.r * 0.28; vec3 g = mix(uG[0].rgb, uG[1].rgb, smoothstep(0.44, 0.5, a)); g = mix(g, uG[2].rgb, smoothstep(0.585, 0.63, a + (n3.r - 0.5) * 0.05));
    g *= 1.0 + (n3.a - 0.5) * 0.085 * uGK.z;
    float wob = (n2.a - 0.5) * 0.07 + (n3.a - 0.5) * 0.035;
    float e = s.r + wob, w = max(fwidth(e) * 0.9, 0.004), pa = smoothstep(0.5 - w, 0.5 + w, e), rim = smoothstep(0.5 - w, 0.5 + w, e) * (1.0 - smoothstep(0.56, 0.575, e)), lip = smoothstep(0.42, 0.5, e) * (1.0 - pa);
    g = mix(g, g * vec3(0.86, 0.9, 0.86), lip);
    vec4 ta = texture(uTileA, p * uGK.x); vec3 pc = mix(uG[3].rgb, uG[4].rgb, ta.r) * (1.0 - ta.g * 0.16) + ta.b * 0.05; pc = mix(pc, uG[5].rgb, rim); vec3 c = mix(g, pc, pa);
    float f = s.g + wob * 0.25, w2 = max(fwidth(f) * 0.9, 0.004), pb = smoothstep(0.5 - w2, 0.5 + w2, f), rim2 = pb * (1.0 - smoothstep(0.54, 0.555, f)); vec4 tb = texture(uTileB, p * uGK.y); vec3 bc = mix(uG[6].rgb, uG[7].rgb, tb.r) * (1.0 - tb.g * 0.16) + tb.b * 0.05; bc = mix(bc, uG[5].rgb, rim2); c = mix(c, bc, pb);
    /* fallen petals, thickest under the trees */
    vec2 q = p * 0.85; vec4 fl = texture(uNoise, q * 0.31 + 0.17); float dots = smoothstep(0.7, 0.75, texture(uNoise, q * 0.8).b + s.b * 0.34 - 0.1); dots = max(dots, smoothstep(0.74, 0.79, texture(uNoise, q * 1.13 + 0.37).b + s.b * 0.38 - 0.12)); c = mix(c, uG[8].rgb, dots * uGK.w * smoothstep(0.03, 0.2, s.b + (fl.r - 0.5) * 0.25));
    float sun = sunAt(vW, vec3(0.0, 1.0, 0.0)) * (1.0 - s.a * 0.75); vec3 la = lampAt(vW), o = mix(c * uShade.rgb, c * uSun.rgb, sun) + c * uSkyA.rgb + c * la + la * la * 0.2; oC = vec4(mist(o, vW), 1.0);
}`];

    S.water = [HEAD + `layout(location=0) in vec3 aPos; layout(location=1) in vec2 aEdge; out vec3 vW; out float vE; void main() { vW = aPos; vE = aEdge.x; gl_Position = uVP * vec4(aPos, 1.0); }`, HEAD + LIGHT + `
in vec3 vW; in float vE; uniform vec4 uW[4]; uniform vec4 uRip[8]; out vec4 oC;
void main() {
    vec2 p = vW.xz; float t = uEye.w; vec2 d = vec2(texture(uNoise, p * 0.05 + t * 0.012).r, texture(uNoise, p * 0.05 - t * 0.01 + 0.4).r) - 0.5;
    float v = texture(uNoise, p * 0.115 + d * 0.22 + t * 0.008).g, v2 = texture(uNoise, p * 0.19 - d * 0.2 - t * 0.011).g; float shore = vE + d.x * 0.09;
    vec3 c = mix(uW[1].rgb, uW[0].rgb, smoothstep(0.1, 0.75, shore)); c = mix(c, uW[2].rgb, smoothstep(0.16, 0.05, v) * 0.55); c = mix(c, uW[2].rgb, smoothstep(0.1, 0.03, v2) * 0.3);
    float foam = 1.0 - smoothstep(0.05, 0.065, shore + 0.02 * sin(t * 1.3 + p.x)); float line = smoothstep(0.012, 0.0, abs(shore - 0.12 - 0.02 * sin(t * 1.1 + p.x * 0.7))); c = mix(c, uW[3].rgb, max(foam, line * 0.7));
    for (int i = 0; i < 8; i++) { float a = uRip[i].z; if (a <= 0.0) continue; float r = distance(p, uRip[i].xy), k = (1.0 - a) * uRip[i].w; c = mix(c, uW[3].rgb, smoothstep(0.07, 0.0, abs(r - k)) * a * 0.8); }
    float sun = sunAt(vW, vec3(0.0, 1.0, 0.0)); c = mix(c * uShade.rgb, c, sun) + c * lampAt(vW) * 0.8; float gl = smoothstep(0.93, 0.98, texture(uNoise, p * 0.7 + d * 0.6 + t * 0.03).b * (0.55 + 0.45 * texture(uNoise, p * 0.09 - t * 0.02).r) + 0.12); c += gl * 0.35 * sun; oC = vec4(mist(c, vW), 1.0);
}`];

    /* ---------------------------------------------------------------- the sky, for when anyone looks up */
    S.sky = [HEAD + `out vec2 vQ; void main() { vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0; vQ = q; gl_Position = vec4(q, 0.99999, 1.0); }`, HEAD + `
in vec2 vQ; uniform sampler2D uNoise; uniform mat4 uInv; uniform vec4 uSky[6]; out vec4 oC;
float fbm(vec2 p) { return texture(uNoise, p).r * 0.55 + texture(uNoise, p * 2.7 + 0.31).r * 0.3 + texture(uNoise, p * 7.1 + 0.7).a * 0.15; }
void main() {
    vec4 h = uInv * vec4(vQ, 1.0, 1.0); vec3 d = normalize(h.xyz / h.w - uEye.xyz); float y = d.y, t = uEye.w;
    vec3 c = mix(uSky[2].rgb, uSky[1].rgb, smoothstep(-0.05, 0.28, y)); c = mix(c, uSky[0].rgb, smoothstep(0.2, 0.9, y));
    float s = max(dot(d, normalize(uSky[4].xyz)), 0.0); c += uSky[5].rgb * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.3 + smoothstep(0.9965, 0.9972, s) * uSky[4].w);
    float star = uSky[2].w; if (star > 0.0 && y > -0.1) { float co = sqrt(max(0.02, 1.0 - y * y)); vec2 q = vec2(atan(d.x, -d.z) / 6.2832 * 176.0, asin(clamp(y, -1.0, 1.0)) * 28.0), g = floor(q), f = fract(q) - 0.5; g.x = mod(g.x + 176.0, 176.0); float r = fract(sin(dot(g, vec2(12.98, 78.2))) * 43758.5), z = fract(r * 77.7); vec2 o = vec2(fract(r * 13.0), fract(r * 29.0)) - 0.5; f -= o * 0.5; vec2 e = max(1.0 - f * f * 16.0, 0.0); f *= vec2(co, 1.0); /* e: gone by the edge of its patch */ float tw = 0.6 + 0.4 * sin(t * (1.0 + z * 3.0) + r * 50.0), b = step(0.55, r) * (0.0016 + 0.004 * z * z) / (dot(f, f) + 0.0012); b += step(0.93, r) * (smoothstep(0.03, 0.0, abs(f.x)) * smoothstep(0.3, 0.0, abs(f.y)) + smoothstep(0.03, 0.0, abs(f.y)) * smoothstep(0.3, 0.0, abs(f.x))) * 0.5; c += min(b * tw, 1.2) * e.x * e.y * star * mix(vec3(1.0, 0.9, 1.0), vec3(0.8, 0.95, 1.0), z) * smoothstep(-0.05, 0.25, y); }
    float cov = uSky[3].w; if (cov > 0.0 && y > 0.0) { vec2 q = d.xz / (y + 0.16) * 0.055 + t * 0.0012; float n = fbm(q), m = fbm(q + vec2(0.012, 0.018)); float a = smoothstep(1.0 - cov, 1.0 - cov + 0.09, n + 0.12 * (1.0 - y)); float li = smoothstep(-0.03, 0.05, n - m); vec3 k = mix(uSky[1].rgb * vec3(0.93, 0.88, 1.0), uSky[3].rgb, 0.45 + 0.55 * li); c = mix(c, k, a * smoothstep(0.0, 0.14, y)); }
    oC = vec4(c, 1.0);
}`];

    /* ---------------------------------------------------------------- marks on the ground: magic circles, soft shadows, warnings */
    S.decal = [HEAD + `
layout(location=0) in vec2 aQ; layout(location=9) in vec4 iP; layout(location=10) in vec4 iS; layout(location=11) in vec4 iC; layout(location=12) in vec4 iM;
out vec2 vQ; out vec4 vC; flat out vec4 vM; flat out vec4 vS; out vec3 vW;
void main() { float c = cos(iP.w), s = sin(iP.w); vec2 q = aQ * iS.xy; vec3 p = iP.xyz + vec3(q.x * c + q.y * s, 0.0, -q.x * s + q.y * c); vQ = aQ; vC = iC; vM = iM; vS = iS; vW = p; vec4 o = uVP * vec4(p, 1.0), e = uVP * vec4(p + normalize(uEye.xyz - p) * 0.16, 1.0); o.z = e.z / e.w * o.w; gl_Position = o; }`, HEAD + `
in vec2 vQ; in vec4 vC; flat in vec4 vM; flat in vec4 vS; in vec3 vW; uniform sampler2D uCircles; uniform sampler2D uNoise; out vec4 oC;
/* iS: half size x, z, kind, tile. iM: fill 0..1, inner radius 0..1 (or cone half angle), additive, pulse */
void main() {
    int k = int(vS.z + 0.5); float r = length(vQ), a = 0.0; vec3 c = vC.rgb; float t = uEye.w;
    if (k == 0) { float i = vS.w; vec2 o = vec2(mod(i, 2.0), floor(i / 2.0)) * 0.5; a = texture(uCircles, (vQ * 0.5 + 0.5) * 0.496 + 0.002 + o).r; if (vM.x < 1.0) { float an = atan(vQ.x, -vQ.y) / 6.2832 + 0.5; a *= smoothstep(vM.x + 0.004, vM.x - 0.004, an); } }
    else if (k == 1) { a = 1.0 - smoothstep(0.0, 1.0, r); a = a * a * (3.0 - 2.0 * a); }
    else if (k == 5) { a = smoothstep(vM.y, mix(vM.y, 1.0, 0.75), r) * (1.0 - smoothstep(0.94, 1.0, r)); a = max(a * 0.75, smoothstep(0.86, 0.9, r) * (1.0 - smoothstep(0.93, 0.965, r))); c = mix(c, vec3(1.0), smoothstep(0.86, 0.9, r) * 0.45); }
    else if (k == 6) { float an = abs(atan(vQ.x, vQ.y)), s = 1.0 - smoothstep(vM.y - 0.03, vM.y + 0.01, an); a = max(0.8 * s * mix(1.0, 1.0 - r, vM.x) * (1.0 - smoothstep(0.96, 1.0, r)), s * smoothstep(0.93, 0.955, r) * (1.0 - smoothstep(0.975, 1.0, r)) * (1.0 - vM.x)); }
    else {
        float d, along = 0.0, px = 1.0;
        if (k == 2) { d = r; px = vS.x; along = r; if (vM.y > 0.0) { d = max(d, 1.0 + vM.y - r); along = (r - vM.y) / (1.0 - vM.y); } }
        else if (k == 3) { vec2 q = abs(vQ); vec2 h = vS.xy, e = (1.0 - q) * h; d = 1.0 - min(e.x, e.y) / min(h.x, h.y); px = min(h.x, h.y); along = vQ.y * 0.5 + 0.5; }
        else { float an = abs(atan(vQ.x, vQ.y)); float e = min((1.0 - r) * vS.x, (vM.y - an) * r * vS.x); d = 1.0 - e / vS.x; px = vS.x; along = r; }
        float dist = (1.0 - d) * px; float aa = max(fwidth(dist), 0.004); if (dist < -aa) discard;
        float in1 = smoothstep(-aa, aa, dist), edge = in1 * (1.0 - smoothstep(0.07 - aa, 0.07 + aa, dist)), hot = in1 * (1.0 - smoothstep(0.0, 0.5, dist)) * 0.35;
        float hatch = smoothstep(0.42, 0.5, abs(fract((vW.x + vW.z) * 0.9 - t * 0.5) - 0.5)); float fill = in1 * smoothstep(vM.x + 0.02, vM.x - 0.02, along);
        a = max(edge * 0.95, max(hot, in1 * (0.17 + 0.07 * hatch) + fill * 0.27)); c = mix(c, vec3(1.0, 0.93, 0.98), edge * 0.35 + smoothstep(0.05, 0.0, abs(along - vM.x)) * 0.8 * in1); a = max(a, smoothstep(0.03, 0.0, abs(along - vM.x)) * in1 * 0.8);
    }
    a *= vC.a; oC = vec4(c * a, a * (1.0 - vM.z));
}`];

    /* ---------------------------------------------------------------- sparkles, petals, numbers */
    S.sprite = [HEAD + `
layout(location=0) in vec2 aQ; layout(location=9) in vec4 iP; layout(location=10) in vec4 iC; layout(location=11) in vec4 iM; layout(location=12) in vec4 iV;
out vec2 vUV; out vec4 vC; flat out float vAdd; out vec3 vW;
/* iP: xyz, size. iM: turn, tile, additive, stretch (<0: sits beside a point on screen). iV: velocity, or offset, w: flutter */
void main() {
    float c = cos(iM.x), s = sin(iM.x); vec2 q = vec2(aQ.x * c - aQ.y * s, aQ.x * s + aQ.y * c); vec3 R = uRight.xyz, U = uUp.xyz, p;
    if (iM.w > 0.0) { vec3 v = iV.xyz; vec2 d = vec2(dot(v, R), dot(v, U)); float l = length(d); d = l > 0.001 ? d / l : vec2(0.0, 1.0); vec2 n = vec2(d.y, -d.x); q = n * aQ.x + d * aQ.y * (1.0 + iM.w * l); p = iP.xyz + (R * q.x + U * q.y) * iP.w; }
    else if (iM.w < 0.0) { p = iP.xyz + (R * (q.x + iV.x) + U * (q.y + iV.y)) * iP.w; }
    else { q.x *= mix(1.0, cos(iV.w), step(0.001, abs(iV.w))); p = iP.xyz + (R * q.x + U * q.y) * iP.w; }
    if (uHero.w < 0.0 && dot(iP.xyz - uEye.xyz, uFwd.xyz) < uHeroS.z - 1.5) p = vec3(0.0, -999.0, 0.0); // and no petals on the lens
    vUV = ((aQ * vec2(0.5, -0.5) + 0.5) * 0.97 + 0.0152 + vec2(mod(iM.y, 8.0), floor(iM.y / 8.0))) / vec2(8.0, 12.0); vC = iC; vAdd = iM.z; vW = p; gl_Position = uVP * vec4(p, 1.0);
}`, HEAD + `
in vec2 vUV; in vec4 vC; flat in float vAdd; in vec3 vW; uniform sampler2D uAtlas; out vec4 oC;
void main() { vec4 t = texture(uAtlas, vUV); float a = t.a * vC.a; if (a < 0.003) discard; vec3 c = mix(vC.rgb * t.r, vec3(1.0), t.g * 0.9) ; oC = vec4(c * a, a * (1.0 - vAdd)); }`];

    /* ---------------------------------------------------------------- silk: ribbons and trails, rebuilt every frame */
    S.silk = [HEAD + `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aU; out vec3 vN; out vec4 vC; out vec4 vU; out vec3 vW; void main() { vW = aPos; vN = aN; vC = aC; vU = aU; gl_Position = uVP * vec4(aPos, 1.0); }`, HEAD + `
in vec3 vN; in vec4 vC; in vec4 vU; in vec3 vW; out vec4 oC;
/* vU: along, across, pattern (0 satin, 1 light, 2 rainbow), additive */
void main() {
    vec3 n = normalize(vN + 1e-5), V = normalize(uEye.xyz - vW); if (dot(n, V) < 0.0) n = -n; float e = clamp(abs(vU.y * 2.0 - 1.0), 0.0, 1.0), a = max(vC.a, 0.0); vec3 c = vC.rgb;
    if (vU.z < 0.5) { float l = smoothstep(0.42, 0.5, dot(n, uSunDir.xyz) * 0.5 + 0.5), s = pow(max(dot(n, normalize(uSunDir.xyz + V)), 0.0), 26.0); c = mix(c * uShade.rgb, c, l) + s * 0.5; float w = fwidth(e); c = mix(c, vec3(1.0, 0.99, 0.95), smoothstep(0.72 - w, 0.72 + w, e) * (1.0 - smoothstep(0.88 - w, 0.88 + w, e)) * 0.8); c *= 1.0 - smoothstep(0.93, 1.0, e) * 0.25; }
    else if (vU.z < 1.5) { a *= pow(1.0 - e, 0.7); c = mix(c, vec3(1.0), pow(1.0 - e, 4.0) * 0.8); }
    else { float h = vU.y; c = 0.62 + 0.38 * cos(6.2832 * (h * 0.85 + vec3(0.0, 0.33, 0.67)) + 0.4); c = mix(c, vec3(1.0), 0.35); a *= smoothstep(1.0, 0.75, e); }
    oC = vec4(c * a, a * (1.0 - vU.w));
}`];

    /* ---------------------------------------------------------------- the lens */
    const FULL = `#version 300 es
precision highp float; out vec2 vQ; void main() { vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vQ = q; gl_Position = vec4(q * 2.0 - 1.0, 0.0, 1.0); }`;
    S.down = [FULL, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT; uniform vec4 uK; out vec4 oC;
vec3 s(vec2 o) { vec3 c = texture(uT, vQ + o * uK.xy).rgb; if (uK.z > 0.0) { c = vec3(c.r >= 0.0 ? min(c.r, 4.0) : 0.0, c.g >= 0.0 ? min(c.g, 4.0) : 0.0, c.b >= 0.0 ? min(c.b, 4.0) : 0.0); float m = max(c.r, max(c.g, c.b)); c *= max(0.0, m - uK.z) / max(m, 0.001); } return c; }
void main() { vec3 a = s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0)), b = s(vec2(-2.0, 0.0)) + s(vec2(2.0, 0.0)) + s(vec2(0.0, -2.0)) + s(vec2(0.0, 2.0)); oC = vec4(a * 0.17 + b * 0.04 + s(vec2(0.0)) * 0.16, 1.0); }`];
    S.up = [FULL, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT; uniform vec4 uK; out vec4 oC;
void main() { vec2 e = uK.xy; vec3 c = texture(uT, vQ).rgb * 4.0; c += (texture(uT, vQ + vec2(e.x, 0.0)).rgb + texture(uT, vQ - vec2(e.x, 0.0)).rgb + texture(uT, vQ + vec2(0.0, e.y)).rgb + texture(uT, vQ - vec2(0.0, e.y)).rgb) * 2.0; c += texture(uT, vQ + e).rgb + texture(uT, vQ - e).rgb + texture(uT, vQ + vec2(e.x, -e.y)).rgb + texture(uT, vQ + vec2(-e.x, e.y)).rgb; oC = vec4(c / 16.0 * uK.z, 1.0); }`];
    S.last = [FULL, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT; uniform sampler2D uB; uniform sampler2D uSoft;
uniform vec4 uP;   // bloom, soft focus, vignette, time
uniform vec4 uWash; // a colour over everything
uniform vec4 uEdge; // a colour round the edges
uniform vec4 uIris; // centre, radius (<0 off), aspect
uniform vec4 uIrisC; // colour, shape
uniform vec4 uGrade; // saturation, contrast, warmth, -
out vec4 oC;
float star(vec2 p, float r) { float a = atan(p.x, p.y), n = 6.2832 / 5.0; a = mod(a + n * 0.5, n) - n * 0.5; vec2 q = length(p) * vec2(cos(a), abs(sin(a))); vec2 t = vec2(r, 0.0), i = r * 0.5 * vec2(cos(n * 0.5), sin(n * 0.5)); vec2 e = i - t, w = q - t; float c = e.x * w.y - e.y * w.x; return -c / length(e); }
float heart(vec2 p) { p.x = abs(p.x); p.y += 0.55; if (p.y + p.x > 1.0) return length(p - vec2(0.25, 0.75)) - 0.35355; vec2 a = p - vec2(0.0, 1.0), b = p - 0.5 * max(p.x + p.y, 0.0); return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y); }
void main() {
    vec3 c = texture(uT, vQ).rgb, b = texture(uB, vQ).rgb, s = min(texture(uSoft, vQ).rgb, vec3(1.0)); c += b * uP.x; c = mix(c, 1.0 - (1.0 - min(c, 1.0)) * (1.0 - s), uP.y);
    float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, uGrade.x); c = (c - 0.5) * uGrade.y + 0.5; c += vec3(uGrade.z, 0.0, -uGrade.z);
    vec2 q = vQ - 0.5; float v = dot(q, q); c *= mix(vec3(1.0), vec3(0.72, 0.6, 0.78), smoothstep(0.18, 0.62, v) * uP.z); c = mix(c, uEdge.rgb, smoothstep(0.1, 0.5, v) * uEdge.a);
    c = mix(min(c, 0.82), 0.82 + 0.18 * (1.0 - exp(-(c - 0.82) / 0.18)), step(0.82, c)); c = mix(c, uWash.rgb, uWash.a);
    if (uIris.z > -0.5) { vec2 p = (vQ - uIris.xy) * vec2(uIris.w, 1.0); float d = uIrisC.w < 0.5 ? star(p, uIris.z) : heart(p / max(uIris.z, 0.0001) * 0.62) * uIris.z; float w = fwidth(d) + 0.0008; float o = smoothstep(-w, w, d), l = smoothstep(0.014 + w, 0.014 - w, abs(d - 0.02)); c = mix(c, uIrisC.rgb, o); c = mix(c, mix(uIrisC.rgb, vec3(1.0), 0.6), l * step(0.001, uIris.z)); }
    float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uP.w) * 43758.5453); oC = vec4(c + (n - 0.5) / 255.0, 1.0);
}`];
    S.copy = [FULL, `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uT; out vec4 oC; void main() { oC = texture(uT, vQ); }`];
})();
