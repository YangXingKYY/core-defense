import * as THREE from 'three';

function weld(geo) {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex().array;
  const map = new Map();
  const remap = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v * 1e5)).join(',');
    if (!map.has(k)) map.set(k, map.size);
    remap[i] = map.get(k);
  }
  const edges = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const a = remap[idx[t]], b = remap[idx[t + 1]], c = remap[idx[t + 2]];
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      const k = x < y ? `${x}_${y}` : `${y}_${x}`;
      edges.set(k, (edges.get(k) || 0) + 1);
    }
  }
  let boundary = 0, nonManifold = 0;
  for (const n of edges.values()) {
    if (n === 1) boundary++;
    else if (n > 2) nonManifold++;
  }
  return { uniqueVertices: map.size, boundary, nonManifold };
}

console.log('smooth', JSON.stringify(weld(new THREE.TorusKnotGeometry(0.95, 0.3, 160, 20))));
console.log('flat', JSON.stringify(weld(new THREE.TorusKnotGeometry(0.95, 0.3, 56, 8))));
