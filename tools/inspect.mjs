import { NodeIO } from '@gltf-transform/core';
import { getBounds } from '@gltf-transform/core';
const io = new NodeIO();
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f);
  const root = doc.getRoot();
  const scene = root.listScenes()[0];
  const b = getBounds(scene);
  console.log('==', f.split('/').pop(), 'scene bounds', b.min.map(v=>v.toFixed(3)), b.max.map(v=>v.toFixed(3)));
  for (const n of root.listNodes()) {
    if (!n.getMesh()) continue;
    const nb = getBounds(n);
    console.log(' ', n.getName().padEnd(48), nb.min.map(v=>v.toFixed(3)).join(','), ' | ', nb.max.map(v=>v.toFixed(3)).join(','));
  }
}
