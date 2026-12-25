/* The stage hands: talks to the graphics card, draws the shadows, the paint, the ink lines, the glow, and takes the photographs. */
(function () {
    'use strict';
    const WL = window.WL, {M, V} = WL, R = WL.R = {scale: 1, msaa: 4, w: 0, h: 0, programs: {}};
    let gl, cv, ubo, frameData, quad, target = null, blooms = [], shadow = null, white, clear, ctxLost = false;
    const UNIT = {uShadow: 0, uLamps: 1, uNoise: 2, uTexA: 3, uTexB: 4, uBones: 5, uLeaf: 6, uPlan: 7, uTileA: 8, uTileB: 9, uCircles: 10, uAtlas: 11, uT: 12, uB: 13, uSoft: 14};

    R.init = function (canvas) {
        cv = canvas;
        gl = R.gl = cv.getContext('webgl2', {antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance'});
        if (!gl) return false;
        R.float = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); R.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); R.par = gl.getExtension('KHR_parallel_shader_compile');
        R.maxS = gl.getParameter(gl.MAX_SAMPLES);
        cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ctxLost = true; WL.emit('lost'); });
        frameData = new Float32Array(32 + 16 * 4); ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, frameData.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
        quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        white = R.tex({w: 1, h: 1, data: new Uint8Array([255, 255, 255, 255])}); clear = R.tex({w: 1, h: 1, data: new Uint8Array([0, 0, 0, 0])}); R.white = white; R.clear = clear; R.black = R.tex({w: 1, h: 1, data: new Uint8Array([0, 0, 0, 255])});
        R.empty = gl.createVertexArray(); R.shadows(2048);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        return true;
    };

    /* ---------------------------------------------------------------- programs */
    const T = () => WL.Shaders;
    const SOURCES = {
        thing: () => T().thing(['PEEK'], 'main'), thingL: () => T().thing(['PEEK'], 'LINE'), thingD: () => T().thing([], 'DEPTH'),
        skin: () => T().thing(['SKIN'], 'main'), skinL: () => T().thing(['SKIN'], 'LINE'), skinD: () => T().thing(['SKIN'], 'DEPTH'), skinG: () => T().thing(['SKIN', 'GLASS'], 'main'), glass: () => T().thing(['GLASS'], 'main'),
        foe: () => T().thing(['FOE'], 'main'), foeL: () => T().thing(['FOE'], 'LINE'), foeD: () => T().thing(['FOE'], 'DEPTH'),
        inst: () => T().thing(['INST', 'PEEK'], 'main'), instL: () => T().thing(['INST', 'PEEK'], 'LINE'), instD: () => T().thing(['INST'], 'DEPTH'),
        leaf: () => T().leaf, leafD: () => T().leafD, grass: () => T().grass, ground: () => T().ground, water: () => T().water, sky: () => T().sky,
        decal: () => T().decal, sprite: () => T().sprite, silk: () => T().silk, down: () => T().down, up: () => T().up, last: () => T().last, copy: () => T().copy
    };
    const start = k => {
        const [v, f] = SOURCES[k](), p = gl.createProgram(), add = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }, vs = add(gl.VERTEX_SHADER, v), fs = add(gl.FRAGMENT_SHADER, f);
        gl.linkProgram(p); return R.programs[k] = {p, vs, fs, k, done: false};
    };
    const finish = q => {
        if (q.done) return q; const p = q.p;
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const l = [gl.getShaderInfoLog(q.vs), gl.getShaderInfoLog(q.fs), gl.getProgramInfoLog(p)].filter(Boolean).join('\n'); throw new Error('Shader ' + q.k + ': ' + l); }
        q.u = {}; gl.useProgram(p); const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(p, a.name); if (!loc) continue; q.u[name] = {loc, t: a.type}; if (UNIT[name] !== undefined) gl.uniform1i(loc, UNIT[name]); }
        const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
        q.set = (name, v) => { const u = q.u[name]; if (!u) return; if (u.t === gl.FLOAT_VEC4) gl.uniform4fv(u.loc, v); else if (u.t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.loc, false, v); else if (u.t === gl.FLOAT) gl.uniform1f(u.loc, v); else if (u.t === gl.INT) gl.uniform1i(u.loc, v); };
        q.done = true; return q;
    };
    R.use = k => { const q = finish(R.programs[k] || start(k)); gl.useProgram(q.p); return q; };
    /* Set them all cooking, then wait politely. */
    R.compile = async tick => {
        const keys = Object.keys(SOURCES); keys.forEach(k => R.programs[k] || start(k));
        for (let i = 0; i < keys.length; i++) { const q = R.programs[keys[i]]; if (R.par) { let n = 0; while (!gl.getProgramParameter(q.p, R.par.COMPLETION_STATUS_KHR) && n++ < 600) await new Promise(r => setTimeout(r, 8)); } finish(q); if (tick) tick((i + 1) / keys.length); }
    };

    /* ---------------------------------------------------------------- textures and buffers */
    R.tex = function (src, o) {
        o = o || {}; const t = o.into || gl.createTexture(), w = src.width || src.w, h = src.height || src.h; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre);
        if (src.data !== undefined && !src.getContext) { const f = o.r8 ? [gl.R8, gl.RED, gl.UNSIGNED_BYTE] : o.f32 ? [gl.RGBA32F, gl.RGBA, gl.FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], src.data); } else gl.texImage2D(gl.TEXTURE_2D, 0, o.r8 ? gl.R8 : gl.RGBA8, o.r8 ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.repeatX ? gl.CLAMP_TO_EDGE : wrap); if (o.repeatX) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.near ? gl.NEAREST : gl.LINEAR);
        if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (R.aniso && !o.flat) gl.texParameterf(gl.TEXTURE_2D, R.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 6); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.near ? gl.NEAREST : gl.LINEAR);
        return t;
    };
    R.free = t => { if (t && t !== white && t !== clear) gl.deleteTexture(t); };
    const bind = (u, t) => { gl.activeTexture(gl.TEXTURE0 + UNIT[u]); gl.bindTexture(gl.TEXTURE_2D, t); };
    R.bind = bind;

    const attribs = () => { const S = 48, a = (l, n, t, norm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, norm, S, o); }, i = (l, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribIPointer(l, 4, gl.UNSIGNED_BYTE, S, o); }; a(0, 3, gl.FLOAT, false, 0); a(1, 4, gl.BYTE, true, 12); a(2, 4, gl.BYTE, true, 16); a(3, 4, gl.UNSIGNED_BYTE, true, 20); a(4, 2, gl.FLOAT, false, 24); i(5, 32); a(6, 4, gl.BYTE, true, 36); i(7, 40); a(8, 4, gl.UNSIGNED_BYTE, true, 44); };
    R.mesh = function (mesh) {
        const d = mesh.pack(), vb = gl.createBuffer(), ib = gl.createBuffer(), vao = gl.createVertexArray();
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d.verts, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.index, gl.STATIC_DRAW); attribs(); gl.bindVertexArray(null);
        return {vao, vb, ib, n: d.index.length, type: d.index.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib); }};
    };
    /* A crowd: one mesh, many places. data holds 16 numbers each: x y z yaw | scale squash phase tilt | r g b wash | roll blink fade glow */
    R.herd = function (mesh, max, o) {
        const vao = gl.createVertexArray(), buf = gl.createBuffer(), data = new Float32Array(max * 16); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib); attribs();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(9 + i); gl.vertexAttribPointer(9 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(9 + i, 1); } gl.bindVertexArray(null);
        return Object.assign({herd: true, vao, buf, data, max, n: 0, mesh, shadow: true, line: true, on: true, kind: 'inst', free() { gl.deleteVertexArray(vao); gl.deleteBuffer(buf); }}, o);
    };
    /* Loose quads with their own numbers: blossom, grass, decals, sprites. layout: floats per instance, in fours. */
    R.scatter = function (data, fours, base, count) {
        const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao);
        let verts = 4, strip = true, shape = null; if (base) { const b = shape = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, base, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); verts = base.length / 3; strip = false; } else { gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
        gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, count === undefined ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW); for (let i = 0; i < fours; i++) { gl.enableVertexAttribArray(9 + i); gl.vertexAttribPointer(9 + i, 4, gl.FLOAT, false, fours * 16, i * 16); gl.vertexAttribDivisor(9 + i, 1); } gl.bindVertexArray(null);
        const n = count === undefined ? data.length / (fours * 4) : 0;
        return {vao, buf, data, fours, n, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(buf); if (shape) gl.deleteBuffer(shape); }, draw(from, many) { const k = many === undefined ? this.n : many; if (!k) return; gl.bindVertexArray(vao); if (from) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < fours; i++) gl.vertexAttribPointer(9 + i, 4, gl.FLOAT, false, fours * 16, i * 16 + from * fours * 16); } strip ? gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k) : gl.drawArraysInstanced(gl.TRIANGLES, 0, verts, k); if (from) for (let i = 0; i < fours; i++) gl.vertexAttribPointer(9 + i, 4, gl.FLOAT, false, fours * 16, i * 16); }, send() { if (!this.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, this.n * fours * 4); }};
    };
    /* A plain sheet of triangles with position + two spare numbers. */
    R.sheet = function (pos, extra, index) { let c = null; const vao = gl.createVertexArray(), a = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); if (extra) { const b = c = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(extra), gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW); gl.bindVertexArray(null); return {vao, n: index.length, free() { gl.deleteVertexArray(vao); [a, ib, c].forEach(q => q && gl.deleteBuffer(q)); }}; };
    /* Ribbon ink: position, normal, colour, extras. 14 floats a vertex. */
    R.silkInk = function (max) {
        const vao = gl.createVertexArray(), buf = gl.createBuffer(), data = new Float32Array(max * 14); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]].forEach(a => { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 56, a[2]); }); gl.bindVertexArray(null);
        return {data, max, n: 0, send() { if (!this.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, this.n * 14); }, draw() { if (!this.n) return; gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, this.n); }};
    };
    R.bones = n => { const t = gl.createTexture(), data = new Float32Array(n * 12); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n * 3, 1, 0, gl.RGBA, gl.FLOAT, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return {t, data, n, send() { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n * 3, 1, gl.RGBA, gl.FLOAT, data); }, free() { gl.deleteTexture(t); }}; };

    /* ---------------------------------------------------------------- places to draw into */
    const colourTex = (w, h, f16) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); if (f16) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); return t; };
    const fine = {}; /* asking holds everything up, and the answer doesn't change */
    const makeTarget = (w, h, f16, s) => {
        const fb = gl.createFramebuffer(), out = gl.createFramebuffer(), tex = colourTex(w, h, f16), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f16 ? gl.RGBA16F : gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
        gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
        const kind = s + (f16 ? 'f' : 'b'), ok = kind in fine ? fine[kind] : (fine[kind] = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE); gl.bindFramebuffer(gl.FRAMEBUFFER, out); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return {fb, out, tex, w, h, ok, free() { gl.deleteFramebuffer(fb); gl.deleteFramebuffer(out); gl.deleteTexture(tex); gl.deleteRenderbuffer(rc); gl.deleteRenderbuffer(rd); }, resolve() { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, out); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }};
    };
    const flat = (w, h, f16) => { const fb = gl.createFramebuffer(), tex = colourTex(w, h, f16); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return {fb, tex, w, h, free() { gl.deleteFramebuffer(fb); gl.deleteTexture(tex); }}; };
    R.shadows = n => { if (shadow) { gl.deleteTexture(shadow.tex); gl.deleteFramebuffer(shadow.fb); } const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); shadow = {tex, fb, n}; };

    /* Fit the canvas to the window. R.scale is how much of the real resolution we can afford. */
    R.resize = function (force) {
        const d = Math.min(window.devicePixelRatio || 1, 3), W = Math.max(2, Math.round(cv.clientWidth * d)), H = Math.max(2, Math.round(cv.clientHeight * d)), cap = R.cap || 2.6e6, k = Math.min(1, Math.sqrt(cap / (W * H))) * R.scale, w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
        if (!force && target && target.w === w && target.h === h) return;
        cv.width = w; cv.height = h; R.w = w; R.h = h; if (target) target.free(); blooms.forEach(b => b.free()); blooms = [];
        target = makeTarget(w, h, R.float, Math.min(R.maxS, R.msaa)); if (!target.ok) { target.free(); R.float = false; target = makeTarget(w, h, false, Math.min(R.maxS, R.msaa)); }
        let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 8 && b > 8; i++) { blooms.push(flat(a, b, R.float)); a >>= 1; b >>= 1; }
    };

    /* ---------------------------------------------------------------- a camera and the light */
    R.camera = function (o) {
        if (!R.w) R.resize(); const asp = o.aspect || R.w / R.h, view = M.look(o.eye, o.at, o.up), proj = M.persp(o.fov, asp, o.near || 0.3, o.far || 160); if (o.shift) { proj[8] = o.shift[0]; proj[9] = o.shift[1]; } if (o.roll) { const c = Math.cos(o.roll), s = Math.sin(o.roll), r = M.id(); r[0] = c; r[1] = s; r[4] = -s; r[5] = c; return R.cam(o, M.mul(r, view), proj, asp); } return R.cam(o, view, proj, asp);
    };
    R.cam = (o, view, proj, asp) => ({eye: o.eye, at: o.at, fov: o.fov, view, proj, asp, vp: M.mul(proj, view), right: [view[0], view[4], view[8]], up: [view[1], view[5], view[9]], fwd: [-view[2], -view[6], -view[10]]});
    R.project = (cam, p) => { const m = cam.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [x / w * 0.5 + 0.5, y / w * 0.5 + 0.5, w]; };
    /* Where on the ground (y) is this point of the screen, x and y from 0 to 1, y down. */
    R.pick = (cam, x, y, h) => { const i = M.inv(cam.vp), f = z => { const a = x * 2 - 1, b = 1 - y * 2, w = i[3] * a + i[7] * b + i[11] * z + i[15]; return [(i[0] * a + i[4] * b + i[8] * z + i[12]) / w, (i[1] * a + i[5] * b + i[9] * z + i[13]) / w, (i[2] * a + i[6] * b + i[10] * z + i[14]) / w]; }, a = f(-1), b = f(1), t = ((h || 0) - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, h || 0, a[2] + (b[2] - a[2]) * t]; };

    const I4 = M.id(), Z4 = [0, 0, 0, 0], ONE = [1, 1, 1, 1];
    const setFrame = function (scene, cam, h, w) {
        const e = scene.env, f = frameData, put = (i, a, b, c, d) => { f[i] = a; f[i + 1] = b; f[i + 2] = c; f[i + 3] = d; }, sun = V.norm(e.sun), s = scene.focus || cam.at, r = e.shadowSize || 26;
        // the light's own camera, moved in whole texels so shadows don't swim
        const eye = V.mad(s, sun, 60); let lv = M.look(eye, s, Math.abs(sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]); const tx = 2 * r / shadow.n; const c0 = M.pt(lv, [0, 0, 0]), snap = v => Math.round(v / tx) * tx - v; lv = Float32Array.from(lv); lv[12] += snap(c0[0]); lv[13] += snap(c0[1]);
        const svp = M.mul(M.ortho(-r, r, -r, r, 5, 130), lv); f.set(cam.vp, 0); f.set(svp, 16);
        put(32, cam.eye[0], cam.eye[1], cam.eye[2], scene.time || 0); put(36, sun[0], sun[1], sun[2], scene.noShadow ? 0 : e.shadow === undefined ? 1 : e.shadow); put(40, ...e.light, e.rim === undefined ? 0.9 : e.rim); put(44, ...e.shade, e.soft || 0.022); put(48, ...e.skyA, 0); put(52, ...e.gndA, 0);
        put(56, ...e.fog, e.fogMax === undefined ? 1 : e.fogMax); put(60, e.fogP ? e.fogP[0] : 200, e.fogP ? e.fogP[1] : 400, 0, 0); const hero = scene.hero, hs = hero ? R.project(cam, hero) : null; put(64, hero ? hero[0] : 0, hero ? hero[1] : 0, hero ? hero[2] : 0, hero ? scene.peep || 0.27 : 0); put(68, hs ? hs[0] : 0, hs ? hs[1] : 0, hs ? hs[2] : 0, cam.asp);
        const wi = e.wind || [0.8, 0.6, 1]; put(72, wi[0], wi[1], wi[2], 0); put(76, w, h, 1 / w, 1 / h); const m = scene.map; put(80, m ? m[0] : 0, m ? m[1] : 0, m ? 1 / m[2] : 0, m && scene.lamps ? e.lamp === undefined ? 1 : e.lamp : 0);
        put(84, ...cam.right, scene.linePx || (e.line === undefined ? 1 : e.line) * Math.max(0.8, h / 1080) * 1.75); put(88, ...cam.up, 2 * Math.tan(cam.fov / 2) / h); put(92, ...cam.fwd, e.night || 0);
        gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, f);
    };

    /* ---------------------------------------------------------------- drawing what is in a scene:
     * scene = {env, time, focus, hero, map, lamps, things: [], leaves, grass, ground, water, sky, decals, silk, sprites} */
    const drawThing = (P, o) => {
        if (o.herd) {
            if (!o.n) return; if (o.kind === 'foe') { P.set('uPartP', o.parts.P); P.set('uPartA', o.parts.A); P.set('uPartW', o.parts.W); }
            P.set('uTint', Z4); P.set('uMagic', Z4); P.set('uMagicC', ONE); bind('uTexA', o.tex || white); bind('uTexB', clear); gl.bindVertexArray(o.vao); gl.drawElementsInstanced(gl.TRIANGLES, o.mesh.n, o.mesh.type, 0, o.n); return;
        }
        P.set('uModel', o.mat || I4); P.set('uTint', o.tint || Z4); P.set('uMagic', o.magic || Z4); P.set('uMagicC', o.magicC || ONE); bind('uTexA', o.texA || white); bind('uTexB', o.texB || clear); if (o.bones) bind('uBones', o.bones.t); if (o.drape) P.set('uDrape', o.drape);
        gl.bindVertexArray(o.mesh.vao); gl.drawElements(gl.TRIANGLES, o.mesh.n, o.mesh.type, 0);
    };
    const KINDS = ['thing', 'skin', 'inst', 'foe'], kindOf = o => o.herd ? o.kind : o.bones ? 'skin' : 'thing';
    const each = (list, suffix, test) => { KINDS.forEach(k => { let P = null; for (let i = 0; i < list.length; i++) { const o = list[i]; if (o.on === false || kindOf(o) !== k || !test(o)) continue; if (!P) { P = R.use(k + suffix); if (k === 'skin' && !suffix) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); } drawThing(P, o); } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }); };

    const paint = function (scene, cam) {
        const e = scene.env, L = scene.things; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
        bind('uShadow', shadow.tex); bind('uLamps', scene.lamps || R.black); bind('uNoise', R.noise);
        each(L, '', o => !o.glass);
        if (scene.ground) { const g = scene.ground, P = R.use('ground'); P.set('uG', g.colors); P.set('uGK', g.k); bind('uPlan', g.plan); bind('uTileA', g.tileA); bind('uTileB', g.tileB); gl.disable(gl.CULL_FACE); gl.bindVertexArray(g.sheet.vao); gl.drawElements(gl.TRIANGLES, g.sheet.n, gl.UNSIGNED_INT, 0); gl.enable(gl.CULL_FACE); }
        if (scene.water) { const P = R.use('water'); gl.disable(gl.CULL_FACE); scene.water.forEach(w => { P.set('uW', w.colors); P.set('uRip', w.rip); gl.bindVertexArray(w.sheet.vao); gl.drawElements(gl.TRIANGLES, w.sheet.n, gl.UNSIGNED_INT, 0); }); gl.enable(gl.CULL_FACE); }
        gl.cullFace(gl.FRONT); each(L, 'L', o => !o.glass && o.line !== false); gl.cullFace(gl.BACK);
        gl.disable(gl.CULL_FACE);
        if (scene.leaves) { const P = R.use('leaf'); bind('uLeaf', R.leafTex); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); scene.leaves.forEach(l => { if (l.on !== false) l.draw(); }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
        if (scene.grass) { const P = R.use('grass'); P.set('uFeet', scene.feet || new Float32Array(32)); scene.grass.forEach(g => { if (g.on !== false) g.draw(); }); }
        if (scene.sky) { const P = R.use('sky'); P.set('uInv', M.inv(cam.vp)); P.set('uSky', scene.sky); gl.bindVertexArray(R.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        const glassy = L.filter(o => o.glass && o.on !== false); if (glassy.length) glassy.forEach(o => drawThing(R.use(o.bones ? 'skinG' : 'glass'), o));
        if (scene.decals && scene.decals.n) { R.use('decal'); bind('uCircles', R.circles); scene.decals.send(); scene.decals.draw(); }
        if (scene.silk && scene.silk.n) { R.use('silk'); scene.silk.send(); scene.silk.draw(); }
        if (scene.sprites && scene.sprites.n) { R.use('sprite'); bind('uAtlas', R.atlas); scene.sprites.send(); scene.sprites.draw(); }
        if (scene.warnings && scene.warnings.n) { R.use('decal'); bind('uCircles', R.circles); scene.warnings.send(); scene.warnings.draw(); }
        if (scene.over && scene.over.n) { gl.disable(gl.DEPTH_TEST); R.use('sprite'); bind('uAtlas', R.atlas); scene.over.send(); scene.over.draw(); }
        gl.depthMask(true); gl.disable(gl.BLEND);
    };
    const drawShadows = scene => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb); gl.viewport(0, 0, shadow.n, shadow.n); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); if (scene.noShadow || scene.env.shadow === 0) return; gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
        each(scene.things, 'D', o => !o.glass && o.shadow !== false); if (scene.leaves) { R.use('leafD'); bind('uLeaf', R.leafTex); scene.leaves.forEach(l => { if (l.shadow !== false && l.on !== false) l.draw(); }); } gl.disable(gl.POLYGON_OFFSET_FILL);
    };
    const upload = scene => { scene.things.forEach(o => { if (o.herd && o.n && o.on !== false && !(o.still && o.sent)) { o.sent = true; gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.data, 0, o.n * 16); } }); };

    /* post: {bloom, soft, vignette, wash, edge, iris, irisC, grade} */
    R.frame = function (scene, cam, post) {
        if (ctxLost) return; R.resize(); upload(scene); setFrame(scene, cam, R.h, R.w); drawShadows(scene);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); gl.viewport(0, 0, target.w, target.h); const f = scene.env.fog; gl.clearColor(f[0], f[1], f[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); paint(scene, cam); target.resolve();
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(R.empty); const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
        let P = R.use('down'), src = target; const th = post.threshold === undefined ? 1.0 : post.threshold; blooms.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); bind('uT', src.tex); P.set('uK', [1 / src.w, 1 / src.h, i ? 0 : th, 0]); tri(); src = b; });
        P = R.use('up'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = blooms.length - 1; i > 0; i--) { const a = blooms[i], b = blooms[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); bind('uT', a.tex); P.set('uK', [1 / a.w, 1 / a.h, 0.82, 0]); tri(); } gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.w, R.h); P = R.use('last'); bind('uT', target.tex); bind('uB', blooms[0].tex); bind('uSoft', blooms[Math.min(2, blooms.length - 1)].tex);
        P.set('uP', [post.bloom === undefined ? 0.5 : post.bloom, post.soft === undefined ? 0.16 : post.soft, post.vignette === undefined ? 0.5 : post.vignette, (scene.time || 0) % 10]); P.set('uWash', post.wash || Z4); P.set('uEdge', post.edge || Z4); P.set('uIris', post.iris ? [...post.iris, cam.asp] : [0.5, 0.5, -1, 1]); P.set('uIrisC', post.irisC || ONE); P.set('uGrade', post.grade || [1.12, 1.04, 0, 0]); tri();
    };
    /* A small picture of a scene on its own canvas, with a clear background. */
    R.snap = function (scene, o) {
        const w = o.w, h = o.h, t = makeTarget(w, h, false, Math.min(R.maxS, 8)), cam = R.camera(Object.assign({aspect: w / h}, o.cam)); scene.linePx = (o.line || 1) * (0.6 + h / 650); upload(scene); setFrame(scene, cam, h, w); drawShadows(scene); scene.linePx = 0;
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); paint(scene, cam); t.resolve(); const px = new Uint8ClampedArray(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, t.out); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); t.free();
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, b = (y * w + x) * 4, k = px[a + 3]; im.data[b + 3] = k; const q = k > 0 ? 255 / k : 0; im.data[b] = px[a] * q; im.data[b + 1] = px[a + 1] * q; im.data[b + 2] = px[a + 2] * q; } g.putImageData(im, 0, 0); return c;
    };
    /* The last frame, as a photograph. Has to be called straight after drawing it. */
    R.photo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = Math.max(w / cv.width, h / cv.height), a = w / k, b = h / k; g.imageSmoothingQuality = 'high'; g.drawImage(cv, (cv.width - a) / 2, (cv.height - b) / 2, a, b, 0, 0, w, h); return c; };
    R.lost = () => ctxLost;
})();
