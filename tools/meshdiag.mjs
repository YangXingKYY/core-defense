import * as THREE from 'three';

function diagnose(geo, name) {
  const pos = geo.getAttribute('position');
  const index = geo.getIndex();
  const nTri = index ? index.count / 3 : pos.count / 3;
  const idx = index ? index.array : null;

  const tri = (t) => idx
    ? [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]
    : [t * 3, t * 3 + 1, t * 3 + 2];

  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
  let degenerate = 0;
  const edgeMap = new Map();
  const key = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

  for (let t = 0; t < nTri; t++) {
    const [a, b, c] = tri(t);
    pa.fromBufferAttribute(pos, a);
    pb.fromBufferAttribute(pos, b);
    pc.fromBufferAttribute(pos, c);
    const ab = new THREE.Vector3().subVectors(pb, pa);
    const ac = new THREE.Vector3().subVectors(pc, pa);
    if (new THREE.Vector3().crossVectors(ab, ac).length() < 1e-12) degenerate++;

    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      const k = key(x, y);
      const rec = edgeMap.get(k) || { count: 0, dir: 0 };
      rec.count++;
      rec.dir += x < y ? 1 : -1;
      edgeMap.set(k, rec);
    }
  }

  let boundary = 0, nonManifold = 0, inconsistent = 0;
  for (const rec of edgeMap.values()) {
    if (rec.count === 1) boundary++;
    else if (rec.count > 2) nonManifold++;
    else if (rec.dir !== 0) inconsistent++;
  }

  const seen = new Set();
  let dup = 0;
  for (let i = 0; i < pos.count; i++) {
    const k = [pos.getX(i), pos.getY(i), pos.getZ(i)]
      .map((v) => Math.round(v * 1e5)).join(',');
    if (seen.has(k)) dup++; else seen.add(k);
  }

  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const size = new THREE.Vector3().subVectors(bb.max, bb.min);

  const norm = geo.getAttribute('normal');
  let normalLenBad = 0;
  for (let i = 0; i < norm.count; i++) {
    const l = Math.hypot(norm.getX(i), norm.getY(i), norm.getZ(i));
    if (Math.abs(l - 1) > 1e-3) normalLenBad++;
  }

  return {
    name,
    vertices: pos.count,
    triangles: nTri,
    indices: idx ? idx.length : pos.count,
    duplicatePositions: dup,
    degenerateTriangles: degenerate,
    boundaryEdges: boundary,
    nonManifoldEdges: nonManifold,
    inconsistentWindingEdges: inconsistent,
    bboxSize: size.toArray().map((v) => +v.toFixed(3)),
    normals: norm.count,
    badNormalLengths: normalLenBad,
    hasUV: !!geo.getAttribute('uv'),
  };
}

const smooth = new THREE.TorusKnotGeometry(0.95, 0.3, 160, 20);
const flat = new THREE.TorusKnotGeometry(0.95, 0.3, 56, 8);

const report = [diagnose(smooth, 'TorusKnot(0.95,0.3,160,20) 平滑'), diagnose(flat, 'TorusKnot(0.95,0.3,56,8) 低模')];

const broken = new THREE.TorusKnotGeometry(0.95, 0.3, 160, 20);
const bi = broken.getIndex().array;
for (let t = 0; t < 10; t++) {
  const a = bi[t * 3 + 1], b = bi[t * 3 + 2];
  bi[t * 3 + 1] = b; bi[t * 3 + 2] = a;
}
report.push(diagnose(broken, '注入：翻转 10 个三角形绕序'));

const P = [[-4, -1, 0], [-1.6, 2.6, 0], [1.6, -2.6, 0], [4, 1, 0]];
const t = 0.45, u = 1 - t;
const B = [0, 1, 2].map((k) =>
  u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k]
);
const lerp = (a, b, s) => a.map((v, i) => v + (b[i] - v) * s);
const q0 = lerp(P[0], P[1], t), q1 = lerp(P[1], P[2], t), q2 = lerp(P[2], P[3], t);
const r0 = lerp(q0, q1, t), r1 = lerp(q1, q2, t);
const s = lerp(r0, r1, t);

console.log(JSON.stringify({
  report,
  bezier: {
    t, P,
    Q: [q0, q1, q2].map((p) => p.map((v) => +v.toFixed(4))),
    R: [r0, r1].map((p) => p.map((v) => +v.toFixed(4))),
    B: B.map((v) => +v.toFixed(4)),
    deCasteljau: s.map((v) => +v.toFixed(4)),
    match: B.every((v, i) => Math.abs(v - s[i]) < 1e-9),
  },
  chaikin: { levels: [7, 14, 28, 56, 112] },
}, null, 2));
