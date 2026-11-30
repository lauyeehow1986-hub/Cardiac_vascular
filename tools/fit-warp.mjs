// Fit a 3D thin-plate-spline warp from the VH Male frame to the VH Female frame (metres).
// Landmarks: (1) skin cross-sections at matched fractions of stature (cluster centroids + extremes),
// (2) same-named vessel centrelines from the two HRA blood-vasculature models, (3) heart-chamber centroids.
// Output: js/warp-female.js exporting { ctrl, w, a, lambda } for runtime evaluation.
// Usage: node fit-warp.mjs <male dir> <female dir> <out.js>
import { NodeIO } from '@gltf-transform/core';
import fs from 'fs';
const [dm, df, outFile] = process.argv.slice(2);
const io = new NodeIO();
async function load(file) {
  const doc = await io.read(file); const meshes = {};
  for (const n of doc.getRoot().listNodes()) {
    const m = n.getMesh(); if (!m) continue; const W = n.getWorldMatrix(); const V = [], T = [];
    for (const p of m.listPrimitives()) {
      const P = p.getAttribute('POSITION'), I = p.getIndices(), off = V.length;
      for (let i = 0; i < P.getCount(); i++) { const a = P.getElement(i, []); V.push([W[0]*a[0]+W[4]*a[1]+W[8]*a[2]+W[12], W[1]*a[0]+W[5]*a[1]+W[9]*a[2]+W[13], W[2]*a[0]+W[6]*a[1]+W[10]*a[2]+W[14]]); }
      const idx = I ? I.getArray() : [...Array(P.getCount()).keys()]; for (let i = 0; i < idx.length; i++) T.push(idx[i] + off);
    }
    meshes[n.getName().replace(/^VH_[MF]_/, '')] = { V, T };
  }
  return meshes;
}
const mean = V => V.reduce((a, v) => [a[0]+v[0], a[1]+v[1], a[2]+v[2]], [0,0,0]).map(x => x / V.length);
// --- skin slices
function slice({ V, T }, y) {
  const pts = [];
  for (let i = 0; i < T.length; i += 3) { const e = [];
    for (let k = 0; k < 3; k++) { const a = V[T[i+k]], b = V[T[i+(k+1)%3]]; if ((a[1]-y)*(b[1]-y) < 0) { const s = (y-a[1])/(b[1]-a[1]); e.push([a[0]+s*(b[0]-a[0]), a[2]+s*(b[2]-a[2])]); } }
    if (e.length === 2) pts.push(e[0], e[1]); }
  pts.sort((a, b) => a[0] - b[0]); const cl = []; let cur = [];
  for (const p of pts) { if (cur.length && p[0] - cur[cur.length-1][0] > 0.012) { cl.push(cur); cur = []; } cur.push(p); }
  if (cur.length) cl.push(cur);
  return cl.map(c => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of c) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    return { cx: (x0+x1)/2, cz: (z0+z1)/2, x0, x1, z0, z1 }; }).filter(c => c.x1 - c.x0 > 0.02);
}
// --- principal-curve centreline (same as centerline.mjs, fixed node count)
function centreline(V, K = 7) {
  const c = mean(V); const C = [[0,0,0],[0,0,0],[0,0,0]];
  V.forEach(v => { for (let i=0;i<3;i++) for (let j=0;j<3;j++) C[i][j] += (v[i]-c[i])*(v[j]-c[j]); });
  let ax = [1,1,1]; for (let k=0;k<50;k++){ const t=[0,1,2].map(i=>C[i][0]*ax[0]+C[i][1]*ax[1]+C[i][2]*ax[2]); const l=Math.hypot(...t); ax=t.map(x=>x/l); }
  const pr = v => (v[0]-c[0])*ax[0]+(v[1]-c[1])*ax[1]+(v[2]-c[2])*ax[2]; let lo=Infinity, hi=-Infinity; V.forEach(v=>{const s=pr(v); lo=Math.min(lo,s); hi=Math.max(hi,s);});
  let nodes = []; for (let k=0;k<K;k++){ const s=lo+(hi-lo)*(k+0.5)/K; nodes.push([c[0]+ax[0]*s,c[1]+ax[1]*s,c[2]+ax[2]*s]); }
  const step = Math.max(1, Math.floor(V.length / 4000)); const VS = V.filter((_, i) => i % step === 0);
  for (let it=0; it<20; it++) { const acc = nodes.map(()=>[0,0,0,0]);
    VS.forEach(v => { let b=0,bd=Infinity; nodes.forEach((q,i)=>{const d=(v[0]-q[0])**2+(v[1]-q[1])**2+(v[2]-q[2])**2; if(d<bd){bd=d;b=i;}}); acc[b][0]+=v[0];acc[b][1]+=v[1];acc[b][2]+=v[2];acc[b][3]++; });
    nodes = nodes.map((q,i)=> acc[i][3] ? [acc[i][0]/acc[i][3],acc[i][1]/acc[i][3],acc[i][2]/acc[i][3]] : q);
    nodes = nodes.map((q,i)=> (i===0||i===K-1)? q : q.map((x,j)=>0.6*x+0.2*nodes[i-1][j]+0.2*nodes[i+1][j])); }
  return nodes;
}
const d3 = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
const src = [], dst = [], tag = [];
const add = (p, q, t) => { src.push(p); dst.push(q); tag.push(t); };
// 1) skin
const skM = Object.values(await load(`${dm}/VH_M_Skin.glb`))[0], skF = Object.values(await load(`${df}/VH_F_Skin.glb`))[0];
const yr = V => V.reduce(([lo, hi], v) => [Math.min(lo, v[1]), Math.max(hi, v[1])], [Infinity, -Infinity]);
const [m0, m1] = yr(skM.V), [f0, f1] = yr(skF.V);
let skinPairs = 0;
for (let f = 0.02; f <= 0.985; f += 0.0225) {
  const yM = m0 + f * (m1 - m0), yF = f0 + f * (f1 - f0);
  const a = slice(skM, yM), b = slice(skF, yF);
  if (!a.length || a.length !== b.length || a.length > 3) continue;
  for (let i = 0; i < a.length; i++) {
    const A = a[i], B = b[i];
    add([A.cx, yM, A.cz], [B.cx, yF, B.cz], 'skin-c');
    // points 85% of the way to each extreme: keep the surface relationship without pinning noisy boundary tips
    const lerp = (p, q, t) => p + (q - p) * t;
    add([lerp(A.cx, A.x0, .85), yM, A.cz], [lerp(B.cx, B.x0, .85), yF, B.cz], 'skin-e'); add([lerp(A.cx, A.x1, .85), yM, A.cz], [lerp(B.cx, B.x1, .85), yF, B.cz], 'skin-e');
    add([A.cx, yM, lerp(A.cz, A.z0, .85)], [B.cx, yF, lerp(B.cz, B.z0, .85)], 'skin-e'); add([A.cx, yM, lerp(A.cz, A.z1, .85)], [B.cx, yF, lerp(B.cz, B.z1, .85)], 'skin-e');
    skinPairs++;
  }
}
// 2) vessels (same names)
const vM = await load(`${dm}/VH_M_Blood_Vasculature.glb`), vF = await load(`${df}/VH_F_Blood_Vasculature.glb`);
const VESSELS = ['ascending_aorta','aortic_arch','descending_aorta_a','descending_aorta_b','brachiocephalic_artery_a','brachiocephalic_artery_b','left_common_carotid_artery_a','left_common_carotid_artery_b',
  'left_subclavian_artery_a','left_subclavian_artery_b','superior_vena_cava','inferior_vena_cava_a','inferior_vena_cava_b','pulmonary_trunk','celiac_trunk','superior_mesenteric_artery',
  'common_iliac_vein_L','common_iliac_vein_R','external_iliac_vein_L','external_iliac_vein_R','brachiocephalic_vein_L','brachiocephalic_vein_R'];
const used = [];
for (const n of VESSELS) {
  if (!vM[n] || !vF[n]) continue;
  const a = centreline(vM[n].V), b0 = centreline(vF[n].V), b1 = [...b0].reverse();
  // orient by comparing endpoints after removing the global offset between the two bodies
  const off = mean(b0).map((x, i) => x - mean(a)[i]);
  const cost = b => a.reduce((s, p, i) => s + d3([p[0]+off[0], p[1]+off[1], p[2]+off[2]], b[i]), 0);
  const b = cost(b0) <= cost(b1) ? b0 : b1;
  a.forEach((p, i) => add(p, b[i], 'vessel')); used.push(n);
}
// 3) heart chambers
const hM = await load(`${dm}/VH_M_Heart.glb`), hF = await load(`${df}/VH_F_Heart.glb`);
const CH = [['heart_left_ventricle','left_ventricle'],['heart_right_ventricle','right_ventricle'],['left_cardiac_atrium','left_cardiac_atrium'],['right_cardiac_atrium','right_cardiac_atrium'],['interventricular_septum','interventricular_septum'],
  ['aortic_valve','aortic_valve'],['pulmonary_valve','pulmonary_valve'],['mitral_valve','mitral_valve'],['tricuspid_valve','tricuspid_valve']];
for (const [a, b] of CH) if (hM[a] && hF[b]) add(mean(hM[a].V), mean(hF[b].V), 'heart');
// --- TPS fit, kernel phi(r) = r (3-D biharmonic), Tikhonov lambda
const N = src.length, lambda = 0.0004;
const A = Array.from({ length: N + 4 }, () => new Float64Array(N + 4)), B = Array.from({ length: N + 4 }, () => new Float64Array(3));
for (let i = 0; i < N; i++) {
  for (let j = 0; j < N; j++) A[i][j] = d3(src[i], src[j]) + (i === j ? lambda : 0);
  A[i][N] = 1; A[i][N+1] = src[i][0]; A[i][N+2] = src[i][1]; A[i][N+3] = src[i][2];
  A[N][i] = 1; A[N+1][i] = src[i][0]; A[N+2][i] = src[i][1]; A[N+3][i] = src[i][2];
  for (let k = 0; k < 3; k++) B[i][k] = dst[i][k];
}
// Gaussian elimination with partial pivoting
const n = N + 4;
for (let c = 0; c < n; c++) {
  let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
  [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
  for (let r = 0; r < n; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; if (!f) continue;
    for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; for (let k = 0; k < 3; k++) B[r][k] -= f * B[c][k]; }
}
const X = B.map((row, i) => [...row].map(v => v / A[i][i]));
const w = X.slice(0, N), a = X.slice(N);
const warp = p => { const o = [a[0][0] + a[1][0]*p[0] + a[2][0]*p[1] + a[3][0]*p[2], a[0][1] + a[1][1]*p[0] + a[2][1]*p[1] + a[3][1]*p[2], a[0][2] + a[1][2]*p[0] + a[2][2]*p[1] + a[3][2]*p[2]];
  for (let i = 0; i < N; i++) { const r = d3(p, src[i]); o[0] += w[i][0]*r; o[1] += w[i][1]*r; o[2] += w[i][2]*r; } return o; };
const res = {}; src.forEach((p, i) => { const e = d3(warp(p), dst[i]); (res[tag[i]] = res[tag[i]] || []).push(e); });
Object.entries(res).forEach(([t, e]) => console.error(t.padEnd(8), 'n=' + e.length, 'mean residual', (1000 * e.reduce((s, x) => s + x, 0) / e.length).toFixed(1), 'mm, max', (1000 * Math.max(...e)).toFixed(1), 'mm'));
console.error('skin slice pairs', skinPairs, 'vessels', used.length, used.join(','));
const r6 = x => +x.toFixed(6);
fs.writeFileSync(outFile, `// Male -> female (VH_M -> VH_F, metres) thin-plate-spline warp, generated by tools/fit-warp.mjs. Do not edit.
// ${N} landmarks: matched skin cross-sections, same-named HRA vessel centrelines, heart chambers. lambda=${lambda}.
export const WARP_FEMALE = ${JSON.stringify({ ctrl: src.map(p => p.map(r6)), w: w.map(p => p.map(r6)), a: a.map(p => p.map(r6)) })};
`);
