// Build CT/atlas-derived limb + iliac vessel centrelines for the app from Z-Anatomy (CC BY-SA 4.0,
// derived from BodyParts3D, (c) Life Science Integrated Database Center, CC BY-SA 2.1 JP).
//
//  1. Fit a thin-plate-spline warp Z-Anatomy (cm, feet at y=0) -> NIH VH Male frame (metres) from
//     matched skin cross-sections (Z-Anatomy "Regions of human body" surface vs VH_M_Skin) plus trunk
//     anchors (aortic bifurcation, iliac-vein confluence, external-iliac-vein ends, subclavian origins).
//  2. For each named limb vessel, extract an ordered centreline + radius by mesh-geodesic distance from
//     the vertex closest to its parent vessel, then warp it into the VH_M frame.
//  3. Stitch each tree onto the real NIH trunk (VH bifurcation / subclavian ends / iliac veins) by
//     blending the start offset out over the first part of the path.
// Output: js/limb-vessels.js. Usage:
//   node zanat-limbs.mjs <CardioVascular41.fbx> <Regions of human body100.fbx> <VH_M_Skin.glb> <out.js> <VH_F_Skin.glb>
// The female set (LIMB_F) is the male set warped by js/warp-female.js and re-constrained to VH_F_Skin.
import fs from 'fs';
import { NodeIO } from '@gltf-transform/core';
import { loadFBX } from './fbx-list.mjs';
import { AORTA, BIFURCATION, L_LSA_PROX, INNOMINATE, L_BCV, R_BCV } from '../js/anatomy-paths.js';
import { WARP_FEMALE } from '../js/warp-female.js';

const [cvFile, regFile, skinFile, outFile, skinFileF] = process.argv.slice(2);
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---- geometry helpers ------------------------------------------------------------------------
function meshData(o) { // world-space vertices (metres) + triangle indices of one FBX mesh (own geometry only)
  const g = o.geometry, P = g.attributes.position, m = o.matrixWorld.elements, V = [];
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    V.push([(m[0]*x + m[4]*y + m[8]*z + m[12]) / 100, (m[1]*x + m[5]*y + m[9]*z + m[13]) / 100, (m[2]*x + m[6]*y + m[10]*z + m[14]) / 100]); }
  const T = g.index ? Array.from(g.index.array) : V.map((_, i) => i);
  return { V, T };
}
function sliceClusters(tris, y) {
  const pts = [];
  for (const [a, b, c] of tris) { const e = [];
    for (const [p, q] of [[a, b], [b, c], [c, a]]) if ((p[1] - y) * (q[1] - y) < 0) { const s = (y - p[1]) / (q[1] - p[1]); e.push([p[0] + s * (q[0] - p[0]), p[2] + s * (q[2] - p[2])]); }
    if (e.length === 2) pts.push(e[0], e[1]); }
  pts.sort((p, q) => p[0] - q[0]); const cl = []; let cur = [];
  for (const p of pts) { if (cur.length && p[0] - cur[cur.length - 1][0] > 0.012) { cl.push(cur); cur = []; } cur.push(p); }
  if (cur.length) cl.push(cur);
  return cl.map(c => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of c) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, x0, x1, z0, z1 }; }).filter(c => c.x1 - c.x0 > 0.02);
}
// Ordered centreline (origin -> distal) by geodesic distance over the welded mesh from a seed vertex.
function geodesicCentreline({ V, T }, seedPt, binLen = 0.012) {
  const key = v => v.map(x => Math.round(x * 2e4)).join(','); const id = new Map();
  const rep = V.map(v => { const k = key(v); if (!id.has(k)) id.set(k, id.size); return id.get(k); });
  const P = []; V.forEach((v, i) => { P[rep[i]] = v; });
  const adj = P.map(() => []);
  for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = rep[T[i + k]], b = rep[T[i + (k + 1) % 3]]; if (a === b) continue; const w = d3(P[a], P[b]); adj[a].push([b, w]); adj[b].push([a, w]); }
  let seed = 0, best = Infinity; P.forEach((p, i) => { const dd = d3(p, seedPt); if (dd < best) { best = dd; seed = i; } });
  const dist = new Float64Array(P.length).fill(Infinity); dist[seed] = 0; const done = new Uint8Array(P.length); const heap = [[0, seed]];
  const push = x => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) { const [dd, u] = pop(); if (done[u]) continue; done[u] = 1; for (const [v, w] of adj[u]) if (dd + w < dist[v]) { dist[v] = dd + w; push([dist[v], v]); } }
  let L = 0; for (const x of dist) if (Number.isFinite(x)) L = Math.max(L, x);
  const B = Math.max(3, Math.round(L / binLen)); const acc = Array.from({ length: B }, () => [0, 0, 0, 0]);
  P.forEach((p, i) => { if (!Number.isFinite(dist[i])) return; const b = Math.min(B - 1, Math.floor(dist[i] / L * B)); acc[b][0] += p[0]; acc[b][1] += p[1]; acc[b][2] += p[2]; acc[b][3]++; });
  const pts = acc.filter(a => a[3]).map(a => [a[0] / a[3], a[1] / a[3], a[2] / a[3]]);
  const rad = pts.map(() => [0, 0]);
  P.forEach((p, i) => { if (!Number.isFinite(dist[i])) return; const b = Math.min(pts.length - 1, Math.floor(dist[i] / L * pts.length)); rad[b][0] += d3(p, pts[b]); rad[b][1]++; });
  return { pts, r: rad.map(r => r[1] ? r[0] / r[1] : 0), len: L, reach: [...dist].filter(Number.isFinite).length / P.length };
}
// ---- TPS (phi(r) = r) -------------------------------------------------------------------------
function fitTPS(src, dst, lambda) {
  const N = src.length, n = N + 4;
  const A = Array.from({ length: n }, () => new Float64Array(n)), Bm = Array.from({ length: n }, () => new Float64Array(3));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) A[i][j] = d3(src[i], src[j]) + (i === j ? lambda : 0);
    A[i][N] = 1; A[i][N + 1] = src[i][0]; A[i][N + 2] = src[i][1]; A[i][N + 3] = src[i][2];
    A[N][i] = 1; A[N + 1][i] = src[i][0]; A[N + 2][i] = src[i][1]; A[N + 3][i] = src[i][2];
    for (let k = 0; k < 3; k++) Bm[i][k] = dst[i][k];
  }
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [Bm[c], Bm[p]] = [Bm[p], Bm[c]];
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; if (!f) continue; for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; for (let k = 0; k < 3; k++) Bm[r][k] -= f * Bm[c][k]; }
  }
  const X = Bm.map((row, i) => [...row].map(v => v / A[i][i])), w = X.slice(0, N), a = X.slice(N);
  return p => { const o = [a[0][0] + a[1][0] * p[0] + a[2][0] * p[1] + a[3][0] * p[2], a[0][1] + a[1][1] * p[0] + a[2][1] * p[1] + a[3][1] * p[2], a[0][2] + a[1][2] * p[0] + a[2][2] * p[1] + a[3][2] * p[2]];
    for (let i = 0; i < N; i++) { const r = d3(p, src[i]); o[0] += w[i][0] * r; o[1] += w[i][1] * r; o[2] += w[i][2] * r; } return o; };
}

// ---- load ---------------------------------------------------------------------------------------
const cv = loadFBX(cvFile), reg = loadFBX(regFile);
const Z = {}; cv.traverse(o => { if (o.isMesh && o.geometry.attributes.position.count) Z[o.name] = meshData(o); });
const zSkin = []; reg.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position.count) return; const { V, T } = meshData(o); for (let i = 0; i < T.length; i += 3) zSkin.push([V[T[i]], V[T[i + 1]], V[T[i + 2]]]); });
async function loadSkin(file) {
  const doc = await new NodeIO().read(file); const tris = [];
  for (const nd of doc.getRoot().listNodes()) { const m = nd.getMesh(); if (!m) continue; const W = nd.getWorldMatrix();
    for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'), I = p.getIndices().getArray(); const V = [];
      for (let i = 0; i < P.getCount(); i++) { const a = P.getElement(i, []); V.push([W[0]*a[0]+W[4]*a[1]+W[8]*a[2]+W[12], W[1]*a[0]+W[5]*a[1]+W[9]*a[2]+W[13], W[2]*a[0]+W[6]*a[1]+W[10]*a[2]+W[14]]); }
      for (let i = 0; i < I.length; i += 3) tris.push([V[I[i]], V[I[i + 1]], V[I[i + 2]]]); } }
  return tris;
}
const vSkin = await loadSkin(skinFile);
const yRange = tris => tris.reduce(([lo, hi], t) => [Math.min(lo, t[0][1], t[1][1], t[2][1]), Math.max(hi, t[0][1], t[1][1], t[2][1])], [Infinity, -Infinity]);
const [z0, z1] = yRange(zSkin), [v0, v1] = yRange(vSkin);
console.error(`Z-Anatomy surface y ${z0.toFixed(3)}..${z1.toFixed(3)} m; VH_M skin ${v0.toFixed(3)}..${v1.toFixed(3)} m`);

// ---- landmarks ----------------------------------------------------------------------------------
const src = [], dst = []; let pairs = 0;
for (let f = 0.02; f <= 0.985; f += 0.015) {
  const yz = z0 + f * (z1 - z0), yv = v0 + f * (v1 - v0);
  const a = sliceClusters(zSkin, yz), b = sliceClusters(vSkin, yv);
  if (!a.length || a.length !== b.length || a.length > 3) continue;
  for (let i = 0; i < a.length; i++) { const A = a[i], Bc = b[i], k = 0.8, L = (p, q) => p + (q - p) * k;
    src.push([A.cx, yz, A.cz]); dst.push([Bc.cx, yv, Bc.cz]);
    src.push([L(A.cx, A.x0), yz, A.cz]); dst.push([L(Bc.cx, Bc.x0), yv, Bc.cz]);
    src.push([L(A.cx, A.x1), yz, A.cz]); dst.push([L(Bc.cx, Bc.x1), yv, Bc.cz]);
    src.push([A.cx, yz, L(A.cz, A.z0)]); dst.push([Bc.cx, yv, L(Bc.cz, Bc.z0)]);
    src.push([A.cx, yz, L(A.cz, A.z1)]); dst.push([Bc.cx, yv, L(Bc.cz, Bc.z1)]); pairs++; }
}
// trunk anchors (Z-Anatomy mesh end nearest the named direction -> real NIH point)
const extreme = (name, fn) => Z[name].V.reduce((b, v) => (fn(v) > fn(b) ? v : b));
const anchor = (zp, vp) => { src.push(zp); dst.push(vp); };
anchor(extreme('Abdominal_aorta', v => -v[1]), BIFURCATION);
anchor(extreme('Inferior_vena_cava_(abdominal_part)', v => -v[1]), [0.000, 0.172, 0.019]);
anchor(extreme('External_iliac_veinl', v => -v[1]), [0.058, 0.062, 0.039]);
anchor(extreme('External_iliac_veinr', v => -v[1]), [-0.048, 0.062, 0.042]);
anchor(extreme('Ascending_aorta', v => -v[1]), AORTA.z0ab[0]);
console.error('skin slice pairs', pairs, 'landmarks', src.length);
const W = fitTPS(src, dst, 0.0004);

// ---- vessels --------------------------------------------------------------------------------------
// [app key, Z-Anatomy mesh base name, parent (app key) or explicit seed fn]
const ART = [
  ['CIA', 'Common_iliac_artery', { seedTop: true }], ['EIA', 'External_iliac_artery', 'CIA'], ['IIA', 'Internal_iliac_artery', 'CIA'],
  ['FEM', 'Femoral_artery', 'EIA'], ['PFA', 'Deep_femoral_artery', 'FEM'], ['POP', 'Popliteal_artery', 'FEM'],
  ['ATA', 'Anterior_tibial_artery', 'POP'], ['DPA', 'Dorsalis_pedis_artery', 'ATA'], ['PTA', 'Posterior_tibial_artery', 'POP'], ['FIB', 'Fibular_artery', 'PTA'],
  ['SCA', null, { seedMedial: true }], ['AXA', 'Axillary_artery', 'SCA'], ['BRA', 'Brachial_artery', 'AXA'], ['RAD', 'Radial_artery', 'BRA'], ['ULN', 'Ulnar_artery', 'BRA']
];
const VEN = [
  ['FV', 'Femoral_vein', { seedTop: true }], ['POPV', 'Popliteal_vein', 'FV'], ['PTV', 'Posterior_tibial_veins', 'POPV'], ['ATV', 'Anterior_tibial_veins', 'POPV'],
  ['GSV', 'Great_saphenous_vein', 'FV'], ['SSV', 'Small_saphenous_vein', 'POPV'],
  ['SCV', null, { seedMedial: true }], ['AXV', 'Axillary_vein', 'SCV'], ['BASV', 'Basilic_vein', 'AXV'], ['BRV', 'Brachial_veins', 'AXV'], ['CEPH', 'Cephalic_vein', 'AXV']
];
const meshName = (base, side, key) => {
  if (key === 'SCA') return side === 'l' ? 'Left_subclavian_artery' : 'Right_subclavian_artery';
  if (key === 'SCV') return side === 'l' ? 'Left_subclavian_vein' : 'Right_subclavian_vein';
  return base + side;
};
const out = { L: {}, R: {} }, stats = [];
for (const [S, side] of [['L', 'l'], ['R', 'r']]) {
  const raw = {};
  for (const [key, base, par] of [...ART, ...VEN]) {
    const name = meshName(base, side, key); const md = Z[name]; if (!md) { console.error('missing', name); continue; }
    let seed;
    if (typeof par === 'string') { const pp = raw[par].pts; seed = pp[pp.length - 1];
      // branches leave mid-parent: seed at the mesh vertex closest to ANY parent centreline point
      let best = Infinity; for (const v of md.V) for (const q of pp) { const dd = d3(v, q); if (dd < best) { best = dd; seed = v; } } }
    else if (par.seedTop) seed = md.V.reduce((b, v) => (v[1] > b[1] ? v : b));
    else seed = md.V.reduce((b, v) => (Math.abs(v[0]) < Math.abs(b[0]) ? v : b)); // medial end (subclavian origin)
    const c = geodesicCentreline(md, seed); raw[key] = c;
    stats.push(`${S}.${key} len ${(c.len * 100).toFixed(1)}cm reach ${c.reach.toFixed(2)} pts ${c.pts.length}`);
  }
  // warp to VH_M and size radii by the local scale of the warp
  for (const [key, c] of Object.entries(raw)) {
    const pts = c.pts.map(W);
    const scale = d3(W(c.pts[0]), W(c.pts[c.pts.length - 1])) / Math.max(1e-6, d3(c.pts[0], c.pts[c.pts.length - 1]));
    // Z-Anatomy meshes are drawn thicker than life for visibility: cap at typical adult radii (m),
    // with a display floor so small vessels stay visible.
    const CAP = { CIA: 0.0050, EIA: 0.0042, IIA: 0.0032, FEM: 0.0040, PFA: 0.0028, POP: 0.0030, ATA: 0.0018, DPA: 0.0015, PTA: 0.0018, FIB: 0.0015,
      SCA: 0.0042, AXA: 0.0036, BRA: 0.0024, RAD: 0.0016, ULN: 0.0016,
      FV: 0.0050, POPV: 0.0042, PTV: 0.0020, ATV: 0.0018, GSV: 0.0024, SSV: 0.0017, SCV: 0.0052, AXV: 0.0046, BRV: 0.0022, BASV: 0.0022, CEPH: 0.0020 };
    const rr = c.r.map(r => Math.min(CAP[key] || 0.004, Math.max(0.0014, r * scale)));
    out[S][key] = { pts, r0: rr[0], r1: rr[rr.length - 1] };
  }
}
// ---- stitching onto the real NIH trunk ----------------------------------------------------------
function stitch(path, anchorPt, frac = 0.35) { // translate start onto anchor, fading the offset out by arc length
  const off = [anchorPt[0] - path[0][0], anchorPt[1] - path[0][1], anchorPt[2] - path[0][2]];
  const L = []; let acc = 0; path.forEach((p, i) => { if (i) acc += d3(p, path[i - 1]); L.push(acc); });
  return path.map((p, i) => { const t = Math.max(0, 1 - L[i] / (acc * frac)), s = t * t * (3 - 2 * t); return [p[0] + off[0] * s, p[1] + off[1] * s, p[2] + off[2] * s]; });
}
const closestIdx = (path, q) => path.reduce((bi, p, i) => (d3(p, q) < d3(path[bi], q) ? i : bi), 0);
for (const S of ['L', 'R']) {
  const o = out[S];
  o.CIA.pts = stitch(o.CIA.pts, BIFURCATION, 0.6);
  // child vessels start exactly on their (stitched) parent centreline
  const attach = (child, parent) => { const pp = o[parent].pts, i = closestIdx(pp, o[child].pts[0]); o[child].pts = stitch(o[child].pts, pp[i], 0.3); };
  attach('EIA', 'CIA'); attach('IIA', 'CIA');
  o.EIA.pts = [...o.EIA.pts];
  attach('FEM', 'EIA'); o.FEM.pts = stitch(o.FEM.pts, o.EIA.pts[o.EIA.pts.length - 1], 0.25);
  attach('PFA', 'FEM'); attach('POP', 'FEM'); o.POP.pts = stitch(o.POP.pts, o.FEM.pts[o.FEM.pts.length - 1], 0.25);
  attach('ATA', 'POP'); attach('PTA', 'POP'); attach('FIB', 'PTA'); o.DPA.pts = stitch(o.DPA.pts, o.ATA.pts[o.ATA.pts.length - 1], 0.4);
  // upper limb: join the real NIH subclavian (left) / innominate (right) ends
  const scaAnchor = S === 'L' ? L_LSA_PROX[L_LSA_PROX.length - 1] : INNOMINATE[INNOMINATE.length - 1];
  const sca = o.SCA.pts, si = closestIdx(sca, scaAnchor); o.SCA.pts = stitch(sca.slice(Math.min(si, sca.length - 3)), scaAnchor, 0.6);
  o.AXA.pts = stitch(o.AXA.pts, o.SCA.pts[o.SCA.pts.length - 1], 0.3); o.BRA.pts = stitch(o.BRA.pts, o.AXA.pts[o.AXA.pts.length - 1], 0.25);
  attach('RAD', 'BRA'); attach('ULN', 'BRA');
  // veins: femoral vein joins the real NIH external iliac vein; subclavian vein joins the brachiocephalic vein
  const eiv = S === 'L' ? [0.058, 0.062, 0.039] : [-0.048, 0.062, 0.042];
  o.FV.pts = stitch(o.FV.pts, eiv, 0.4); o.POPV.pts = stitch(o.POPV.pts, o.FV.pts[o.FV.pts.length - 1], 0.25);
  attach('PTV', 'POPV'); attach('ATV', 'POPV'); attach('GSV', 'FV'); attach('SSV', 'POPV');
  const bcv = S === 'L' ? L_BCV[L_BCV.length - 1] : R_BCV[R_BCV.length - 1];
  o.SCV.pts = stitch(o.SCV.pts, bcv, 0.6); o.AXV.pts = stitch(o.AXV.pts, o.SCV.pts[o.SCV.pts.length - 1], 0.3);
  attach('BRV', 'AXV'); attach('BASV', 'BRV'); attach('CEPH', 'AXV'); // basilic joins the brachial veins at the lower axilla
  // split the femoral artery into CFA (+ proximal SFA = shared large-bore access zone) and SFA at the PFA origin + 5 cm
  const fem = o.FEM.pts, pfaAt = closestIdx(fem, o.PFA.pts[0]);
  let acc = 0, cut = pfaAt; for (let i = pfaAt + 1; i < fem.length; i++) { acc += d3(fem[i], fem[i - 1]); cut = i; if (acc > 0.05) break; }
  o.CFA = { pts: fem.slice(0, cut + 1), r0: o.FEM.r0, r1: o.FEM.r0 * 0.95 };
  o.SFA = { pts: fem.slice(cut), r0: o.FEM.r0 * 0.95, r1: o.FEM.r1 };
  o.PFA_ORIGIN = fem[pfaAt];
  delete o.FEM;
}
// ---- keep every vessel inside the NIH skin ------------------------------------------------------
// Forearm vessels stop at the wrist (the NIH hand is a thin flattened shell). Paths are resampled to 8 mm,
// then any point outside the skin, or closer to it than radius + 2.5 mm, is moved toward the centre of its limb cross-section.
const WRIST_Y = 0.085;
for (const S of ['L', 'R']) for (const k of ['RAD', 'ULN', 'BASV', 'CEPH', 'BRV']) {
  const v = out[S][k]; const keep = v.pts.filter(p => p[1] >= WRIST_Y); if (keep.length >= 3) v.pts = keep;
}
function makeConstrainer(skinTris) {
const sliceCache = new Map();
function sectionAt(y) { // segments of the VH skin cross-section at height y (cached at 2 mm steps)
  const key = Math.round(y * 500); if (sliceCache.has(key)) return sliceCache.get(key);
  const yy = key / 500, segs = [];
  for (const [a, b, c] of skinTris) { const e = [];
    for (const [p, q] of [[a, b], [b, c], [c, a]]) if ((p[1] - yy) * (q[1] - yy) < 0) { const s = (yy - p[1]) / (q[1] - p[1]); e.push([p[0] + s * (q[0] - p[0]), p[2] + s * (q[2] - p[2])]); }
    if (e.length === 2) segs.push(e); }
  sliceCache.set(key, segs); return segs;
}
function insideAndClearance(x, z, segs) {
  let cross = 0, dmin = Infinity;
  for (const [[ax, az], [bx, bz]] of segs) {
    if ((az > z) !== (bz > z)) { const xi = ax + (z - az) / (bz - az) * (bx - ax); if (xi > x) cross++; }
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    dmin = Math.min(dmin, Math.hypot(ax + t * dx - x, az + t * dz - z));
  }
  return { inside: cross % 2 === 1, d: dmin };
}
return function constrain(set) {
let moved = 0, total = 0;
for (const S of ['L', 'R']) for (const [k, v] of Object.entries(set[S])) {
  if (!v || !v.pts) continue;
  const SUPERFICIAL = ['CEPH', 'BASV', 'GSV', 'SSV']; // subcutaneous veins: keep ~4 mm under the skin
  const margin = Math.max(v.r0, v.r1) + (SUPERFICIAL.includes(k) ? 0.004 : 0.0025);
  // resample to <= 8 mm spacing so the rendered curve between points is constrained too
  const dense = [v.pts[0]];
  for (let i = 1; i < v.pts.length; i++) { const a = v.pts[i - 1], b = v.pts[i], n = Math.ceil(d3(a, b) / 0.008); for (let j = 1; j <= n; j++) dense.push(lerp3(a, b, j / n)); }
  v.pts = dense.map(p => {
    total++;
    const segs = sectionAt(p[1]); if (!segs.length) return p;
    // clearance in 3-D: the point must also be inside, with margin, on sections just above and below
    // (catches overhanging surfaces such as the armpit, which a single horizontal section misses)
    const above = sectionAt(p[1] + margin), below = sectionAt(p[1] - margin);
    const ok = (x, z) => { const r = [segs, above, below].map(sg => (sg.length ? insideAndClearance(x, z, sg) : { inside: true, d: Infinity }));
      return { inside: r.every(q => q.inside), d: Math.min(...r.map(q => q.d)) }; };
    let { inside, d } = ok(p[0], p[2]); if (inside && d >= margin) return p;
    // centre of the cross-section component nearest this point
    const near = segs.filter(([a, b]) => Math.hypot(a[0] - p[0], a[1] - p[2]) < 0.09);
    const pool = near.length ? near : segs; let cx = 0, cz = 0; pool.forEach(([a, b]) => { cx += a[0] + b[0]; cz += a[1] + b[1]; }); cx /= pool.length * 2; cz /= pool.length * 2;
    let x = p[0], z = p[2];
    for (let i = 0; i < 80 && !(inside && d >= margin); i++) { x += (cx - x) * 0.06; z += (cz - z) * 0.06; ({ inside, d } = ok(x, z)); }
    moved++; return [x, p[1], z];
  });
}
return [moved, total];
};
}
const [moved, total] = makeConstrainer(vSkin)(out);
console.error(`containment: moved ${moved}/${total} centreline points inward`);
stats.forEach(s => console.error(s));
// ---- female set: warp the finished male set onto VH_F and re-constrain to her skin -------------------
let outF = null;
if (skinFileF) {
  const { ctrl, w, a } = WARP_FEMALE, n = ctrl.length;
  const tps = p => { const o = [a[0][0] + a[1][0] * p[0] + a[2][0] * p[1] + a[3][0] * p[2], a[0][1] + a[1][1] * p[0] + a[2][1] * p[1] + a[3][1] * p[2], a[0][2] + a[1][2] * p[0] + a[2][2] * p[1] + a[3][2] * p[2]];
    for (let i = 0; i < n; i++) { const r = d3(p, ctrl[i]); o[0] += w[i][0] * r; o[1] += w[i][1] * r; o[2] += w[i][2] * r; } return o; };
  outF = { L: {}, R: {} };
  // radii stay unscaled: the app applies the female SIZE factor itself
  for (const S of ['L', 'R']) for (const [k, v] of Object.entries(out[S])) outF[S][k] = Array.isArray(v) ? tps(v) : { pts: v.pts.map(tps), r0: v.r0, r1: v.r1 };
  const [mf, tf] = makeConstrainer(await loadSkin(skinFileF))(outF);
  console.error(`female containment: moved ${mf}/${tf} centreline points inward`);
}
const r4 = x => +x.toFixed(4);
const clean = v => (Array.isArray(v) ? (Array.isArray(v[0]) ? v.map(p => p.map(r4)) : v.map(r4)) : typeof v === 'number' ? r4(v) : v);
const toJson = set => { const j = {}; for (const S of ['L', 'R']) { j[S] = {}; for (const [k, v] of Object.entries(set[S])) j[S][k] = Array.isArray(v) ? clean(v) : { pts: clean(v.pts), r0: r4(v.r0), r1: r4(v.r1) }; } return j; };
const json = toJson(out), jsonF = outF ? toJson(outF) : null;
fs.writeFileSync(outFile, `// Limb + iliac vessel centrelines (VH_M frame, metres), generated by tools/zanat-limbs.mjs. Do not edit.
// Source geometry: Z-Anatomy (CC BY-SA 4.0, https://github.com/LluisV/Z-Anatomy), derived from BodyParts3D,
// (c) The Database Center for Life Science, licensed under CC BY-SA 2.1 Japan. Registered to the NIH VH Male
// body with a thin-plate-spline warp (matched skin sections + trunk anchors) and stitched onto the NIH trunk.
// Keys per side (L = patient left, R = patient right): arteries CIA EIA IIA CFA SFA PFA POP ATA DPA PTA FIB SCA AXA BRA RAD ULN;
// veins FV POPV PTV ATV GSV SSV SCV AXV BASV BRV CEPH. Each: { pts: [[x,y,z]...] ostium->distal, r0, r1 } (radii in metres).
// This file is a derivative of CC BY-SA material and is shared under CC BY-SA 4.0.
export const LIMB = ${JSON.stringify(json)};
// Same set in the VH Female frame (warped + re-constrained to VH_F_Skin); used unwarped in female mode.
export const LIMB_F = ${JSON.stringify(jsonF)};
`);
console.error('wrote', outFile);
