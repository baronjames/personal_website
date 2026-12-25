/* The easel: talks to the graphics card, holds the paint, and tidies up after itself. */
(function () {
    'use strict';
    const VALE = globalThis.VALE, {M, V} = VALE, R = VALE.R = {scale: 1, cap: 2.4e6, msaa: 4, w: 0, h: 0, programs: {}, calls: 0};
    let gl, cv, lost = false;
    const UNIT = {uShadow: 0, uNoise: 1, uStroke: 2, uH: 3, uHF: 4, uN: 5, uNF: 6, uG1: 7, uG2: 8, uPlan: 9, uOver: 10, uLeaf: 11, uMat: 12, uSprite: 13, uT: 14, uB: 7, uWeave: 8};

    R.init = canvas => {
        cv = canvas; gl = R.gl = cv.getContext('webgl2', {antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance'}); if (!gl) return false;
        R.float = !!gl.getExtension('EXT_color_buffer_float'); R.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); R.par = gl.getExtension('KHR_parallel_shader_compile'); R.maxS = gl.getParameter(gl.MAX_SAMPLES);
        cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; VALE.emit('lost'); }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        R.frameData = new Float32Array(88); R.ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, R.ubo); gl.bufferData(gl.UNIFORM_BUFFER, R.frameData.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, R.ubo);
        R.empty = gl.createVertexArray(); R.shadows(2048); return true;
    };
    R.isLost = () => lost;

    /* ---------------------------------------------------------------- programs */
    const start = k => { const [v, f] = VALE.Shaders[k], p = gl.createProgram(), add = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }, vs = add(gl.VERTEX_SHADER, v), fs = add(gl.FRAGMENT_SHADER, f); gl.linkProgram(p); return R.programs[k] = {p, vs, fs, k, done: false}; };
    const finish = q => {
        if (q.done) return q; const p = q.p;
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const l = [gl.getShaderInfoLog(q.vs), gl.getShaderInfoLog(q.fs), gl.getProgramInfoLog(p)].filter(Boolean).join('\n'); throw new Error('Shader ' + q.k + ': ' + l); }
        q.u = {}; gl.useProgram(p); const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(p, a.name); if (!loc) continue; q.u[name] = {loc, t: a.type, n: a.size}; if (UNIT[name] !== undefined) gl.uniform1i(loc, UNIT[name]); }
        const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
        q.set = (name, v) => { const u = q.u[name]; if (!u) return; if (u.t === gl.FLOAT_VEC4) gl.uniform4fv(u.loc, v); else if (u.t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.loc, false, v); else if (u.t === gl.FLOAT) gl.uniform1f(u.loc, v); else if (u.t === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v); };
        gl.deleteShader(q.vs); gl.deleteShader(q.fs); q.done = true; return q;
    };
    R.use = k => { const q = finish(R.programs[k] || start(k)); gl.useProgram(q.p); return q; };
    R.compile = async tick => {
        const keys = Object.keys(VALE.Shaders); keys.forEach(k => R.programs[k] || start(k));
        for (let i = 0; i < keys.length; i++) { const q = R.programs[keys[i]]; if (R.par) { let n = 0; while (!gl.getProgramParameter(q.p, R.par.COMPLETION_STATUS_KHR) && n++ < 900) await new Promise(r => setTimeout(r, 8)); } finish(q); if (tick) tick((i + 1) / keys.length); }
    };

    /* ---------------------------------------------------------------- textures */
    R.bind = (u, t, kind) => { gl.activeTexture(gl.TEXTURE0 + UNIT[u]); gl.bindTexture(kind || gl.TEXTURE_2D, t); };
    R.tex = (src, o) => {
        o = o || {}; const t = o.into || gl.createTexture(), w = src.w || src.width, h = src.h || src.height; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t);
        const f = o.r32 ? [gl.R32F, gl.RED, gl.FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; if (src.data !== undefined) gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], src.data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
        const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.r32 ? gl.NEAREST : gl.LINEAR);
        if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); if (o.maxLevel) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, o.maxLevel); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (R.aniso && !o.flat) gl.texParameterf(gl.TEXTURE_2D, R.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 6); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.r32 ? gl.NEAREST : gl.LINEAR);
        return t;
    };
    /* change part of a texture: a window x, y, w, h out of the full array */
    R.patch = (t, data, W, x, y, w, h, mip) => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, W); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); if (mip) gl.generateMipmap(gl.TEXTURE_2D); };
    R.layers = src => { const t = gl.createTexture(), A = gl.TEXTURE_2D_ARRAY; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(A, t); gl.texImage3D(A, 0, gl.RGBA8, src.w, src.h, src.layers, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data); gl.generateMipmap(A); gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(A, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (R.aniso) gl.texParameterf(A, R.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 6); return t; };

    /* ---------------------------------------------------------------- shapes */
    const solidAttribs = () => { const a = (l, n, t, norm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, norm, 32, o); }; a(0, 3, gl.FLOAT, false, 0); a(1, 3, gl.BYTE, true, 12); a(2, 3, gl.UNSIGNED_BYTE, true, 16); a(3, 1, gl.UNSIGNED_BYTE, false, 19); a(4, 2, gl.FLOAT, false, 20); a(5, 4, gl.UNSIGNED_BYTE, false, 28); };
    const buffer = (data, kind, use) => { const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; }; R.buffer = buffer;
    R.solid = mesh => {
        const d = mesh.pack(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = buffer(d.verts); solidAttribs(); const ib = buffer(d.index, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
        return {vao, vb, ib, n: d.n, type: d.index.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, tris: d.n / 3, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib); }};
    };
    /* instance attributes 6.. as vec4s at an offset (WebGL has no base instance, so we move the furniture instead) */
    const inst = (buf, fours, first, from) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); const S = fours * 16; for (let i = 0; i < fours; i++) { gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, 4, gl.FLOAT, false, S, from * S + i * 16); gl.vertexAttribDivisor(first + i, 1); } }; R.inst = inst;
    /* One solid in many places. 16 numbers each: three rows of a matrix, then tint and moss. */
    R.herd = (solid, max, o) => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, solid.vb); solidAttribs(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, solid.ib); const data = new Float32Array(max * 16), buf = buffer(data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); inst(buf, 4, 6, 0); gl.bindVertexArray(null);
        const h = Object.assign({herd: true, vao, buf, data, max, n: 0, solid, shadow: true, on: true, dirty: true, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(buf); }}, o);
        h.add = (x, y, z, ry, rx, rz, sx, sy, sz, r, g, b, moss) => { if (h.n >= max) return -1; const m = M.trs(x, y, z, ry, rx, rz, [sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz]), k = h.n * 16, d = data; d[k] = m[0]; d[k + 1] = m[4]; d[k + 2] = m[8]; d[k + 3] = m[12]; d[k + 4] = m[1]; d[k + 5] = m[5]; d[k + 6] = m[9]; d[k + 7] = m[13]; d[k + 8] = m[2]; d[k + 9] = m[6]; d[k + 10] = m[10]; d[k + 11] = m[14]; d[k + 12] = r === undefined ? 1 : r; d[k + 13] = g === undefined ? 1 : g; d[k + 14] = b === undefined ? 1 : b; d[k + 15] = moss || 0; h.dirty = true; return h.n++; };
        h.clear = () => { h.n = 0; h.dirty = true; return h; }; h.send = () => { if (!h.dirty) return; h.dirty = false; if (!h.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, h.n * 16); }; return h;
    };
    R.cards = (f, ix) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = buffer(f); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); } const ib = buffer(ix, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return {vao, vb, ib, n: ix.length, type: gl.UNSIGNED_SHORT}; };
    /* positions and a few numbers: water, chalk. fours: [3, 4, 4] floats a vertex */
    R.sheet = (parts, max) => { const S = parts.reduce((a, b) => a + b, 0), vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); if (max) gl.bufferData(gl.ARRAY_BUFFER, max * S * 4, gl.DYNAMIC_DRAW); let o = 0; parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, S * 4, o * 4); o += n; }); gl.bindVertexArray(null); const s = {vao, n: 0, max, set(data, n) { gl.bindBuffer(gl.ARRAY_BUFFER, vb); if (max) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, Math.min(n, max) * S); else gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); s.n = max ? Math.min(n, max) : n; }, draw(mode) { if (!s.n) return; gl.bindVertexArray(vao); gl.drawArrays(mode === undefined ? gl.TRIANGLES : mode, 0, s.n); }, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); }}; return s; };

    /* ---------------------------------------------------------------- places to paint into */
    const colour = (w, h, f16) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); if (f16) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p[0], p[1])); return t; };
    const flat = (w, h, f16) => { const fb = gl.createFramebuffer(), tex = colour(w, h, f16); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return {fb, tex, w, h, free() { gl.deleteFramebuffer(fb); gl.deleteTexture(tex); }}; };
    const easel = (w, h, f16, s) => {
        const fb = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer(), out = flat(w, h, f16); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f16 ? gl.RGBA16F : gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
        const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        return {fb, tex: out.tex, w, h, ok, free() { gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rc); gl.deleteRenderbuffer(rd); out.free(); }, resolve() { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, out.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }};
    };
    R.easel = (w, h, s) => { let t = easel(w, h, R.float, Math.min(R.maxS, s || R.msaa)); if (!t.ok) { t.free(); R.float = false; t = easel(w, h, false, Math.min(R.maxS, s || R.msaa)); } return t; }; R.flat = (w, h, f16) => flat(w, h, f16 && R.float);
    R.shadows = n => { if (R.shadow) { gl.deleteTexture(R.shadow.tex); gl.deleteFramebuffer(R.shadow.fb); } const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p[0], p[1])); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); R.shadow = {tex, fb, n}; };

    /* Fit the canvas to the window. */
    let target = null, blooms = [], half = null;
    R.resize = force => {
        const d = Math.min(window.devicePixelRatio || 1, 3), W = Math.max(2, Math.round(cv.clientWidth * d)), H = Math.max(2, Math.round(cv.clientHeight * d)), k = Math.min(1, Math.sqrt(R.cap / (W * H))) * R.scale, w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
        if (!force && target && target.w === w && target.h === h) return; cv.width = w; cv.height = h; R.w = w; R.h = h; if (target) target.free(); if (half) half.free(); blooms.forEach(b => b.free()); blooms = [];
        target = R.easel(w, h); half = R.flat(w, h, true); let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 8 && b > 8; i++) { blooms.push(R.flat(a, b, true)); a >>= 1; b >>= 1; }
    };
    R.target = () => target;

    /* ---------------------------------------------------------------- the last few touches */
    const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* post: exposure, bloom, vignette, colour, warmth, daub [near, far], careful [x, y], wipe, paper */
    R.finish = (src, post, to, w, h, time) => {
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(R.empty); let P, tex = src.tex; const own = to && to.temp;
        const mids = own ? own.blooms : blooms, mid = own ? own.half : half;
        if (R.daub !== false && post.daub) { P = R.use('daub'); gl.bindFramebuffer(gl.FRAMEBUFFER, mid.fb); gl.viewport(0, 0, w, h); R.bind('uT', tex); const px = h / 900; P.set('uP', [1 / w, 1 / h, post.daub[0] * px, post.daub[1] * px]); P.set('uAt', [post.careful ? post.careful[0] : 0.5, post.careful ? post.careful[1] : 0.5, w / h, 0]); tri(); tex = mid.tex; }
        P = R.use('down'); let from = {tex, w, h}; mids.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); R.bind('uT', from.tex); P.set('uP', [1 / from.w, 1 / from.h, i ? 0 : 0, 0]); tri(); from = b; });
        P = R.use('up'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = mids.length - 1; i > 0; i--) { const a = mids[i], b = mids[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); R.bind('uT', a.tex); P.set('uP', [1 / a.w, 1 / a.h, 0.72, 0]); tri(); } gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, w, h); let sum = 0; mids.forEach((_, i) => { sum += Math.pow(0.72, i); }); // the blurs have been added up, so share them out again
        P = R.use('last'); R.bind('uT', tex); R.bind('uB', mids.length ? mids[0].tex : tex); R.bind('uWeave', R.weave); R.bind('uStroke', R.stroke); P.set('uP', [post.exposure === undefined ? 1 : post.exposure, mids.length ? post.bloom === undefined ? 0.12 : post.bloom : 0, post.vignette === undefined ? 0.3 : post.vignette, time % 100]); P.set('uQ', [w / h, h, post.colour === undefined ? 0.95 : post.colour, post.warmth === undefined ? 0.6 : post.warmth]); P.set('uW', [post.wipe || 0, 0, 0, 0]); P.set('uV', [...(post.paper || [0.905, 0.865, 0.775]), sum ? 1 / sum : 0]); tri();
    };
    R.sketch = (src, k, to, w, h) => { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(R.empty); const P = R.use('sketch'); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, w, h); R.bind('uT', src.tex); R.bind('uStroke', R.stroke); R.bind('uWeave', R.weave); P.set('uP', [1 / src.w, 1 / src.h, k, 0]); P.set('uQ', [w / h, h, 0, 0]); tri(); };
    /* pixels to a canvas, right way up */
    R.read = (t, w, h, alpha) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); if (!alpha) for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); return c; };

    /* ---------------------------------------------------------------- where we stand */
    R.camera = o => { const asp = o.aspect || R.w / R.h, near = o.near || 0.3, view = M.look(o.eye, o.at), proj = M.persp(o.fov, asp, near, o.far || 9000); if (o.shift) { proj[8] += o.shift[0]; proj[9] += o.shift[1]; } const vp = M.mul(proj, view); return {eye: o.eye, at: o.at, fov: o.fov, asp, view, proj, vp, inv: M.inv(vp), right: [view[0], view[4], view[8]], up: [view[1], view[5], view[9]], fwd: [-view[2], -view[6], -view[10]], planes: planes(vp)}; };
    const planes = m => { const p = []; [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(([a, s]) => { const q = [m[3] + s * m[a], m[7] + s * m[4 + a], m[11] + s * m[8 + a], m[15] + s * m[12 + a]], l = Math.hypot(q[0], q[1], q[2]); p.push(q[0] / l, q[1] / l, q[2] / l, q[3] / l); }); return new Float32Array(p); };
    R.sees = (c, x, y, z, r) => { const p = c.planes; for (let i = 0; i < 16; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] < -r) return false; return true; };
    R.project = (c, p) => { const m = c.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [x / w * 0.5 + 0.5, 0.5 - y / w * 0.5, w]; };
    R.aim = (c, x, y) => { const a = x * 2 - 1, b = 1 - y * 2, i = c.inv, w = i[3] * a + i[7] * b + i[11] + i[15], p = [(i[0] * a + i[4] * b + i[8] + i[12]) / w, (i[1] * a + i[5] * b + i[9] + i[13]) / w, (i[2] * a + i[6] * b + i[10] + i[14]) / w]; return V.norm(V.sub(p, c.eye)); };
})();
