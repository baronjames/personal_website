/* The painter, working out the back so the front of house stays quick. */
/* global importScripts, FL */
importScripts('data.js', 'world.js', 'forge.js', 'models.js', 'scenery.js', 'icons.js', 'faces.js', 'paint.js', 'jobs.js');
self.onmessage = e => {
    const m = e.data;
    let s;
    try { s = FL.JOBS[m.job](m.a || {}, p => self.postMessage({id: m.id, p})); } catch (x) { self.postMessage({id: m.id, bad: String(x && x.stack || x)}); return; }
    self.postMessage({id: m.id, w: s.w, h: s.h, ox: s.ox || 0, oy: s.oy || 0, d: s.d.buffer}, [s.d.buffer]);
};
self.postMessage({hello: true});
