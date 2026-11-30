// Ordered (origin -> distal) centrelines for the HRA coronary meshes, by mesh-geodesic distance
// from the vertex closest to each branch's parent. Output: VH_M metres, plus mean radius.
// Usage: node coronary-paths.mjs VH_M_Blood_Vasculature_Heart.glb [bins]   (add --female for VH_F_*)
import { NodeIO } from '@gltf-transform/core';
const [file, binsArg = '8'] = process.argv.slice(2).filter(a => !a.startsWith('--')); const BINS = +binsArg;
const doc = await new NodeIO().read(file);
const meshes = {};
for (const n of doc.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m) continue; const W = n.getWorldMatrix(); const V = [], T = [];
  for (const p of m.listPrimitives()) {
    const P = p.getAttribute('POSITION'), I = p.getIndices(), off = V.length;
    for (let i = 0; i < P.getCount(); i++) { const a = P.getElement(i, []); V.push([W[0]*a[0]+W[4]*a[1]+W[8]*a[2]+W[12], W[1]*a[0]+W[5]*a[1]+W[9]*a[2]+W[13], W[2]*a[0]+W[6]*a[1]+W[10]*a[2]+W[14]]); }
    const idx = I.getArray(); for (let i = 0; i < idx.length; i++) T.push(idx[i] + off);
  }
  meshes[n.getName().replace(/^VH_[MF]_/, '')] = { V, T };
}
const d = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
// Parent map per body (keys are HRA mesh names without the VH_M_/VH_F_ prefix). Output keys are the
// app's path names (LM, LAD, ...). The female heart is left-dominant: PDA and PLB arise from the LCx.
const FEMALE = process.argv.includes('--female');
const AORTIC_ROOT = FEMALE ? [0.0135, 0.463, -0.0515] : [0.006, 0.505, 0.030];
const PARENT = FEMALE ? {
  left_coronary_artery: AORTIC_ROOT, right_coronary_artery: AORTIC_ROOT,
  left_anterior_descending_artery: 'left_coronary_artery', left_circumflex_artery: 'left_coronary_artery',
  diagonal_branch_of_left_anterior_descending_artery: 'left_anterior_descending_artery',
  left_marginal_branch: 'left_circumflex_artery', right_marginal_artery: 'right_coronary_artery',
  left_posterior_descending_branch_of_circumflex_branch_of_left_coronary_artery: 'left_circumflex_artery',
  posterior_left_ventricular_branch: 'left_circumflex_artery'
} : {
  left_coronary_artery: AORTIC_ROOT, right_coronary_artery: AORTIC_ROOT,
  left_anterior_descending_artery: 'left_coronary_artery', diagonal_branch_of_left_anterior_descending_artery: 'left_coronary_artery',
  diagonal_branch_of_anterior_descending_branch_of_left_coronary_artery: 'left_anterior_descending_artery',
  left_marginal_branch: 'diagonal_branch_of_left_anterior_descending_artery',
  right_marginal_artery: 'right_coronary_artery', right_posterior_descending_artery: 'right_coronary_artery',
  coronary_sinus: 'middle_cardiac_vein', great_cardiac_vein: 'coronary_sinus'
};
const APP_NAME = FEMALE ? {
  left_coronary_artery: 'LM', left_anterior_descending_artery: 'LAD', diagonal_branch_of_left_anterior_descending_artery: 'D1',
  left_circumflex_artery: 'LCX', left_marginal_branch: 'OM', right_coronary_artery: 'RCA', right_marginal_artery: 'AM',
  left_posterior_descending_branch_of_circumflex_branch_of_left_coronary_artery: 'PDA', posterior_left_ventricular_branch: 'PLB'
} : {
  left_coronary_artery: 'LM', left_anterior_descending_artery: 'LAD', diagonal_branch_of_anterior_descending_branch_of_left_coronary_artery: 'D1',
  diagonal_branch_of_left_anterior_descending_artery: 'LCX', left_marginal_branch: 'OM', right_coronary_artery: 'RCA', right_marginal_artery: 'AM',
  right_posterior_descending_artery: 'PDA', coronary_sinus: 'CS', great_cardiac_vein: 'GCV'
};
const out = {};
for (const [name, par] of Object.entries(PARENT)) {
  const { V, T } = meshes[name];
  // seed: vertex nearest to parent (point or other mesh)
  const parPts = Array.isArray(par) ? [par] : meshes[par].V;
  let seed = 0, best = Infinity;
  V.forEach((v, i) => { for (let k = 0; k < parPts.length; k += 3) { const dd = d(v, parPts[k]); if (dd < best) { best = dd; seed = i; } } });
  // weld duplicate positions then Dijkstra over edges
  const key = v => v.map(x => Math.round(x * 1e5)).join(','); const id = new Map(); const rep = V.map(v => { const k = key(v); if (!id.has(k)) id.set(k, id.size); return id.get(k); });
  const P = []; V.forEach((v, i) => { P[rep[i]] = v; });
  const adj = P.map(() => []);
  for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = rep[T[i+k]], b = rep[T[i+(k+1)%3]]; const w = d(P[a], P[b]); adj[a].push([b, w]); adj[b].push([a, w]); }
  const dist = new Float64Array(P.length).fill(Infinity); dist[rep[seed]] = 0; const done = new Uint8Array(P.length);
  const heap = [[0, rep[seed]]];
  const push = x => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2*i+1, r = l+1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) { const [dd, u] = pop(); if (done[u]) continue; done[u] = 1; for (const [v, w] of adj[u]) if (dd + w < dist[v]) { dist[v] = dd + w; push([dist[v], v]); } }
  const reach = [...dist].filter(Number.isFinite); const L = Math.max(...reach);
  const acc = Array.from({ length: BINS }, () => [0, 0, 0, 0]);
  P.forEach((p, i) => { if (!Number.isFinite(dist[i])) return; const b = Math.min(BINS - 1, Math.floor(dist[i] / L * BINS)); acc[b][0] += p[0]; acc[b][1] += p[1]; acc[b][2] += p[2]; acc[b][3]++; });
  const pts = acc.filter(a => a[3]).map(a => [a[0]/a[3], a[1]/a[3], a[2]/a[3]].map(x => +x.toFixed(4)));
  let rs = 0, rn = 0; P.forEach((p, i) => { if (!Number.isFinite(dist[i])) return; const b = Math.min(pts.length - 1, Math.floor(dist[i] / L * pts.length)); rs += d(p, pts[b]); rn++; });
  out[APP_NAME[name] || name] = { len: +L.toFixed(3), r: +(rs / rn).toFixed(4), reach: +(reach.length / P.length).toFixed(2), pts };
}
console.log(JSON.stringify(out, null, 0).replace(/\],"/g, '],\n"').replace(/\{"len/g, '\n  {"len'));
