// Simplify + quantize + meshopt-compress the HRA VH_M GLBs, keeping every named node/mesh
// (names drive structure mapping in index.html) and the original VH_M coordinate frame.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, meshopt, prune, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [src, dst, ratio, error] = process.argv.slice(2);
const doc = await io.read(src);
const tris = d => d.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((b, p) => b + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
const before = tris(doc);
await doc.transform(dedup(), weld({ tolerance: 0.00002 }),
  simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: +error, lockBorder: true }),
  // No quantize(): three r128 raycasting/Box3 read normalized attributes without de-normalising, which breaks picking.
  prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(dst, doc);
console.log(src.split('/').pop(), 'tris', Math.round(before), '->', Math.round(tris(doc)), 'nodes', doc.getRoot().listNodes().length);
