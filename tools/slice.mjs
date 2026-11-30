import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
const doc = await io.read(process.argv[2]);
const tris = [];
for (const n of doc.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m) continue; const W = n.getWorldMatrix();
  for (const p of m.listPrimitives()) {
    const P = p.getAttribute('POSITION'), I = p.getIndices(); const v = [];
    for (let i = 0; i < P.getCount(); i++) { const a = P.getElement(i, []); v.push([W[0]*a[0]+W[4]*a[1]+W[8]*a[2]+W[12], W[1]*a[0]+W[5]*a[1]+W[9]*a[2]+W[13], W[2]*a[0]+W[6]*a[1]+W[10]*a[2]+W[14]]); }
    const idx = I ? I.getArray() : [...Array(P.getCount()).keys()];
    for (let i = 0; i < idx.length; i += 3) tris.push([v[idx[i]], v[idx[i+1]], v[idx[i+2]]]);
  }
}
console.error('tris', tris.length);
// slice at y: collect segment points
const ys = process.argv.slice(3).map(Number);
const out = {};
for (const y of ys) {
  const pts = [];
  for (const t of tris) {
    const e = [];
    for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k+1)%3]; if ((a[1]-y)*(b[1]-y) < 0) { const s = (y-a[1])/(b[1]-a[1]); e.push([a[0]+s*(b[0]-a[0]), a[2]+s*(b[2]-a[2])]); } }
    if (e.length === 2) pts.push(e[0], e[1]);
  }
  pts.sort((a,b)=>a[0]-b[0]);
  // cluster by x gaps > 0.015
  const cl = []; let cur = [];
  for (const p of pts) { if (cur.length && p[0] - cur[cur.length-1][0] > 0.012) { cl.push(cur); cur = []; } cur.push(p); }
  if (cur.length) cl.push(cur);
  out[y] = cl.map(c => { const xs=c.map(p=>p[0]), zs=c.map(p=>p[1]); const mn=a=>Math.min(...a), mx=a=>Math.max(...a);
    return { cx: +((mn(xs)+mx(xs))/2).toFixed(3), cz: +((mn(zs)+mx(zs))/2).toFixed(3), w: +(mx(xs)-mn(xs)).toFixed(3), d: +(mx(zs)-mn(zs)).toFixed(3), zmin:+mn(zs).toFixed(3), zmax:+mx(zs).toFixed(3) }; });
  console.log(y.toFixed(3), JSON.stringify(out[y]));
}
