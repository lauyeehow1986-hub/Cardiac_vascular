import { loadFBX } from './fbx-list.mjs';
import * as THREE from 'three';
const root = loadFBX(process.argv[2]); const re = new RegExp(process.argv[3] || '.', 'i');
root.traverse(o => { if (!o.isMesh || !re.test(o.name)) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
  const f = v => v.toArray().map(x => x.toFixed(1)).join(','); console.log(o.name.padEnd(46), String(o.geometry.attributes.position.count).padStart(6), f(b.min), '|', f(b.max), 'parent:', o.parent && o.parent.name); });
