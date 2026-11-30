// Principal-curve centerline extraction for tubular meshes in a GLB.
import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
const [file, filter = '.', nNodes = '8'] = process.argv.slice(2);
const doc = await io.read(file);
const re = new RegExp(filter, 'i');
for (const n of doc.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m || !re.test(n.getName())) continue;
  const W = n.getWorldMatrix(); const V = [];
  for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'); for (let i = 0; i < P.getCount(); i++) { const a = P.getElement(i, []); V.push([W[0]*a[0]+W[4]*a[1]+W[8]*a[2]+W[12], W[1]*a[0]+W[5]*a[1]+W[9]*a[2]+W[13], W[2]*a[0]+W[6]*a[1]+W[10]*a[2]+W[14]]); } }
  // PCA
  const c = [0,0,0]; V.forEach(v => { c[0]+=v[0]; c[1]+=v[1]; c[2]+=v[2]; }); c.forEach((_,i)=>c[i]/=V.length);
  const C = [[0,0,0],[0,0,0],[0,0,0]]; V.forEach(v => { for (let i=0;i<3;i++) for (let j=0;j<3;j++) C[i][j]+=(v[i]-c[i])*(v[j]-c[j]); });
  let ax = [1,1,1]; for (let k=0;k<50;k++){ const t=[0,1,2].map(i=>C[i][0]*ax[0]+C[i][1]*ax[1]+C[i][2]*ax[2]); const l=Math.hypot(...t); ax=t.map(x=>x/l); }
  const proj = v => (v[0]-c[0])*ax[0]+(v[1]-c[1])*ax[1]+(v[2]-c[2])*ax[2];
  let lo=Infinity, hi=-Infinity; V.forEach(v=>{const s=proj(v); lo=Math.min(lo,s); hi=Math.max(hi,s);});
  const K = +nNodes; let nodes = [];
  for (let k=0;k<K;k++){ const s=lo+(hi-lo)*(k+0.5)/K; nodes.push([c[0]+ax[0]*s,c[1]+ax[1]*s,c[2]+ax[2]*s]); }
  let rad = [];
  for (let it=0; it<25; it++) {
    const acc = nodes.map(()=>[0,0,0,0]);
    const asg = V.map(v => { let b=0,bd=Infinity; nodes.forEach((q,i)=>{const d=(v[0]-q[0])**2+(v[1]-q[1])**2+(v[2]-q[2])**2; if(d<bd){bd=d;b=i;}}); acc[b][0]+=v[0];acc[b][1]+=v[1];acc[b][2]+=v[2];acc[b][3]++; return b; });
    nodes = nodes.map((q,i)=> acc[i][3] ? [acc[i][0]/acc[i][3],acc[i][1]/acc[i][3],acc[i][2]/acc[i][3]] : q);
    // light smoothing keeps ordering
    nodes = nodes.map((q,i)=> (i===0||i===K-1)? q : q.map((x,j)=>0.6*x+0.2*nodes[i-1][j]+0.2*nodes[i+1][j]));
    if (it === 24) { const rs = nodes.map(()=>[0,0]); V.forEach((v,vi)=>{const q=nodes[asg[vi]]; rs[asg[vi]][0]+=Math.hypot(v[0]-q[0],v[1]-q[1],v[2]-q[2]); rs[asg[vi]][1]++;}); rad = rs.map(r=>r[1]? r[0]/r[1]:0); }
  }
  const f = x => x.toFixed(3);
  console.log(n.getName(), 'r~', rad.map(r=>r.toFixed(4)).join(' '));
  console.log('   ', nodes.map(q=>`[${q.map(f).join(',')}]`).join(', '));
}
