import * as THREE from 'three';
import {
  createStage, setInfo, addLights, addGrid, line, tube, sphere, rafLoop,
} from './common.js';

const CYAN = 0x4ee6ff;
const GOLD = 0xffd76a;
const PINK = 0xff5ac8;
const PURPLE = 0xb46bff;

export function buildLab4(view) {
  if (view === 'sdf') {
    buildSdf();
    return;
  }

  const stage = createStage({
    fov: 45,
    position: [0, 3.5, 8],
    lookAt: [0, 1.2, 0],
  });
  const { renderer, scene, camera } = stage;
  addLights(scene);
  addGrid(scene, { size: 34, divisions: 34 });

  if (view === 'mesh') buildMesh(scene, camera);
  else if (view === 'bezier') buildBezier(scene, camera);
  else if (view === 'surface') buildSurface(scene, camera);
  else if (view === 'subdiv') buildSubdiv(scene, camera);
  else if (view === 'pointcloud') buildPointCloud(scene, camera);
  else buildMesh(scene, camera);

  rafLoop(() => renderer.render(scene, camera));
}

function buildMesh(scene, camera) {
  camera.position.set(0, 3.4, 8.4);
  camera.lookAt(0, 1.4, 0);

  const hiGeo = new THREE.TorusKnotGeometry(0.95, 0.3, 160, 20);
  const loGeo = new THREE.TorusKnotGeometry(0.95, 0.3, 56, 8);

  const smooth = new THREE.Mesh(
    hiGeo,
    new THREE.MeshStandardMaterial({ color: CYAN, metalness: 0.35, roughness: 0.35 })
  );
  smooth.position.set(-2.35, 1.75, 0);

  const flat = new THREE.Mesh(
    loGeo,
    new THREE.MeshStandardMaterial({
      color: CYAN, metalness: 0.35, roughness: 0.35, flatShading: true,
    })
  );
  flat.position.set(2.35, 1.75, 0);

  for (const [mesh, geo] of [[smooth, hiGeo], [flat, loGeo]]) {
    const wire = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: 0x0d3550, wireframe: true, transparent: true, opacity: 0.55,
      })
    );
    mesh.add(wire);
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xbfefff, size: 0.025, transparent: true, opacity: 0.8 })
    );
    mesh.add(points);
    scene.add(mesh);
  }

  // 左侧显示若干顶点法线
  const pos = hiGeo.attributes.position;
  const nor = hiGeo.attributes.normal;
  for (const i of [0, 240, 640, 1100, 1700]) {
    const p = new THREE.Vector3().fromBufferAttribute(pos, i);
    const n = new THREE.Vector3().fromBufferAttribute(nor, i).normalize();
    smooth.add(new THREE.ArrowHelper(n, p, 0.42, GOLD, 0.12, 0.07));
  }

  const countTri = (geo) => (geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3);

  setInfo({
    eyebrow: '计算机图形学 · 实验四',
    title: '网格属性检查与平滑 / 平面着色',
    subtitle: `左：${pos.count} 顶点 / ${countTri(hiGeo)} 三角面（平滑）· 右：${loGeo.attributes.position.count} 顶点 / ${countTri(loGeo)} 面（平面）`,
    legend: [
      { color: '#4ee6ff', text: '左：高面数平滑着色（顶点法线插值）' },
      { color: '#8fd7ff', text: '右：低面数平面着色（每个三角面独立法线）' },
      { color: '#ffd76a', text: '顶点法线方向（局部坐标）' },
    ],
  });
}

function buildBezier(scene, camera) {
  camera.position.set(0, 0, 13);
  camera.lookAt(0, 0, 0);

  const bg = new THREE.GridHelper(18, 18, 0x14324a, 0x0f2334);
  bg.rotation.x = Math.PI / 2;
  bg.position.z = -2;
  bg.material.transparent = true;
  bg.material.opacity = 0.5;
  scene.add(bg);

  const P = [
    new THREE.Vector3(-4, -1, 0),
    new THREE.Vector3(-1.6, 2.6, 0),
    new THREE.Vector3(1.6, -2.6, 0),
    new THREE.Vector3(4, 1, 0),
  ];

  scene.add(line(P, 0x5a7f96, 0.8));
  P.forEach((p) => {
    scene.add(sphere(p, GOLD, 0.16));
  });

  const samples = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    samples.push(bezierPoint(P, t));
  }
  scene.add(tube(samples, CYAN, 0.055, 200));

  const t = 0.45;
  const q0 = P[0].clone().lerp(P[1], t);
  const q1 = P[1].clone().lerp(P[2], t);
  const q2 = P[2].clone().lerp(P[3], t);
  const r0 = q0.clone().lerp(q1, t);
  const r1 = q1.clone().lerp(q2, t);
  const s = r0.clone().lerp(r1, t);

  scene.add(line([q0, q1, q2], 0xff9f5a, 1));
  scene.add(line([r0, r1], PINK, 1));
  [q0, q1, q2, r0, r1].forEach((p) => scene.add(sphere(p, 0xff9f5a, 0.09)));
  scene.add(sphere(s, 0xffffff, 0.12));

  const normal = s.clone().add(new THREE.Vector3(0, 0.5, 0));
  scene.add(line([s, normal], 0xffffff, 0.8));

  setInfo({
    eyebrow: '计算机图形学 · 实验四',
    title: 'Bezier 曲线与 de Casteljau 递推',
    subtitle: `4 个控制点 · t = 0.45 · 160 段采样 · 三级线性插值得到曲线点`,
    legend: [
      { color: '#ffd76a', text: '控制点 P0–P3 / 控制多边形' },
      { color: '#4ee6ff', text: '三次 Bezier 曲线 B(t)' },
      { color: '#ff9f5a', text: '第一层 Q0–Q2 / 第二层 R0–R1' },
      { color: '#ffffff', text: '第三层结果 B(0.45)' },
    ],
  });
}

function bezierPoint(P, t) {
  const u = 1 - t;
  return new THREE.Vector3()
    .addScaledVector(P[0], u * u * u)
    .addScaledVector(P[1], 3 * u * u * t)
    .addScaledVector(P[2], 3 * u * t * t)
    .addScaledVector(P[3], t * t * t);
}

function buildSurface(scene, camera) {
  camera.position.set(7.5, 6.5, 9);
  camera.lookAt(0, 1.4, 0);

  const ctrl = [];
  for (let i = 0; i < 4; i++) {
    ctrl[i] = [];
    for (let j = 0; j < 4; j++) {
      const x = -3 + i * 2;
      const z = -3 + j * 2;
      const y = 1.2 + Math.sin(i * 1.1) * 0.8 + Math.cos(j * 1.3) * 0.6;
      ctrl[i][j] = new THREE.Vector3(x, y, z);
    }
  }

  // 控制网
  for (let i = 0; i < 4; i++) {
    scene.add(line(ctrl[i], 0x55788c, 0.7));
    const col = [];
    for (let j = 0; j < 4; j++) col.push(ctrl[j][i]);
    scene.add(line(col, 0x55788c, 0.7));
  }
  ctrl.flat().forEach((p) => scene.add(sphere(p, GOLD, 0.1)));

  // 曲面几何
  const N = 28;
  const positions = [];
  const indices = [];
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const p = bezierSurface(ctrl, i / N, j / N);
      positions.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const a = i * (N + 1) + j;
      const b = a + 1;
      const c = a + N + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: 0x1f8fa0,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      metalness: 0.3,
      roughness: 0.35,
    })
  );
  scene.add(mesh);

  // 等参线
  for (let k = 0; k <= 8; k++) {
    const u = k / 8;
    const us = [];
    const vs = [];
    for (let i = 0; i <= 40; i++) {
      us.push(bezierSurface(ctrl, u, i / 40));
      vs.push(bezierSurface(ctrl, i / 40, u));
    }
    scene.add(line(us, CYAN, 0.65));
    scene.add(line(vs, 0x7bffd0, 0.45));
  }

  setInfo({
    eyebrow: '计算机图形学 · 实验四',
    title: '4×4 张量积 Bezier 曲面',
    subtitle: '16 个控制点 · 28×28 采样网格 · 青/绿线为 u/v 等参线',
    legend: [
      { color: '#ffd76a', text: '4×4 控制网格' },
      { color: '#4ee6ff', text: 'u 方向等参线' },
      { color: '#7bffd0', text: 'v 方向等参线' },
    ],
  });
}

function bezierSurface(ctrl, u, v) {
  const p = new THREE.Vector3();
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const b = bernstein(i, 3, u) * bernstein(j, 3, v);
      p.addScaledVector(ctrl[i][j], b);
    }
  }
  return p;
}

function bernstein(i, n, t) {
  const c = factorial(n) / (factorial(i) * factorial(n - i));
  return c * Math.pow(t, i) * Math.pow(1 - t, n - i);
}

function factorial(n) {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function buildSubdiv(scene, camera) {
  camera.position.set(0, 16, 0.01);
  camera.lookAt(0, 0, 0);

  const base = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = i % 2 === 0 ? 2.3 : 1.35;
    base.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }

  const colors = [0x6d8fa3, 0x4ee6ff, 0x7bffd0, 0xffd76a, 0xff5ac8];
  const counts = [];
  let points = base;

  for (let level = 0; level <= 4; level++) {
    const offset = new THREE.Vector3((level - 2) * 4.2, 0, 0);
    const shifted = points.map((p) => p.clone().add(offset));
    counts.push(points.length);

    const loop = shifted.concat([shifted[0]]);
    scene.add(line(loop, colors[level], 1));

    if (level === 0 || level === 4) {
      shifted.forEach((p) => scene.add(sphere(p, colors[level], 0.06)));
    }

    points = chaikin(points, 1);
  }

  setInfo({
    eyebrow: '计算机图形学 · 实验四',
    title: 'Chaikin 切角细分（0–4 级）',
    subtitle: `闭合折线每级替换为 2n 个点 · 顶点数：${counts.join(' → ')}`,
    legend: [
      { color: '#6d8fa3', text: 'L0 原始控制多边形' },
      { color: '#4ee6ff', text: 'L1 / L2 逐级切角' },
      { color: '#ffd76a', text: 'L3' },
      { color: '#ff5ac8', text: 'L4（112 点，轮廓趋于平滑）' },
    ],
  });
}

function chaikin(points, times) {
  let current = points;
  for (let k = 0; k < times; k++) {
    const next = [];
    for (let i = 0; i < current.length; i++) {
      const a = current[i];
      const b = current[(i + 1) % current.length];
      next.push(a.clone().lerp(b, 0.25));
      next.push(a.clone().lerp(b, 0.75));
    }
    current = next;
  }
  return current;
}

function buildPointCloud(scene, camera) {
  camera.position.set(0, 0.4, 9.5);
  camera.lookAt(0, 0, 0);

  const clouds = [
    { count: 3000, x: -2.7, size: 0.05, label: '3,000 点' },
    { count: 30000, x: 2.7, size: 0.025, label: '30,000 点' },
  ];

  for (const cfg of clouds) {
    const positions = [];
    const colors = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < cfg.count; i++) {
      const y = 1 - (i / (cfg.count - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions.push(x * 2, y * 2, z * 2);

      const color = new THREE.Color().setHSL(0.55 + (y + 1) * 0.12, 0.75, 0.55);
      colors.push(color.r, color.g, color.b);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: cfg.size,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    points.position.x = cfg.x;
    scene.add(points);
  }

  setInfo({
    eyebrow: '计算机图形学 · 实验四',
    title: '点云表示与密度对比',
    subtitle: '同一球面分别采样 3,000 / 30,000 个点，颜色按高度映射',
    legend: [
      { color: '#4ee6ff', text: '左：3,000 点（稀疏，可见空隙）' },
      { color: '#b46bff', text: '右：30,000 点（表面更连续）' },
    ],
  });
}

function buildSdf() {
  const stage = createStage({});
  const { renderer, scene } = stage;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec2 uRes;
      uniform float uTime;
      varying vec2 vUv;

      mat2 rot(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, -s, s, c);
      }
      float sdSphere(vec3 p, float r) { return length(p) - r; }
      float sdBox(vec3 p, vec3 b) {
        vec3 q = abs(p) - b;
        return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
      }
      float smin(float a, float b, float k) {
        float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
        return mix(b, a, h) - k * h * (1.0 - h);
      }
      float map(vec3 p) {
        vec3 q = p;
        q.xz = rot(0.55 + uTime * 0.12) * q.xz;
        float a = sdSphere(q - vec3(-0.55, 0.0, 0.0), 0.72);
        float b = sdBox(q - vec3(0.58, 0.0, 0.0), vec3(0.62));
        float d = smin(a, b, 0.28);
        d = max(d, -sdSphere(q - vec3(0.12, 0.28, 0.55), 0.34));
        return d;
      }
      vec3 normal(vec3 p) {
        vec2 e = vec2(0.001, 0.0);
        return normalize(vec3(
          map(p + e.xyy) - map(p - e.xyy),
          map(p + e.yxy) - map(p - e.yxy),
          map(p + e.yyx) - map(p - e.yyx)
        ));
      }
      void main() {
        float aspect = uRes.x / uRes.y;
        vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) * 2.2;
        vec3 ro = vec3(0.0, 0.0, 3.4);
        vec3 rd = normalize(vec3(p, -1.5));

        float t = 0.0;
        bool hit = false;
        for (int i = 0; i < 96; i++) {
          float d = map(ro + rd * t);
          if (d < 0.001) { hit = true; break; }
          if (t > 7.0) break;
          t += d;
        }

        vec3 col = vec3(0.015, 0.03, 0.06) + vec3(0.03, 0.09, 0.13) * (1.0 - vUv.y);
        if (hit) {
          vec3 pos = ro + rd * t;
          vec3 n = normal(pos);
          vec3 l = normalize(vec3(0.5, 0.85, 0.6));
          float diff = max(dot(n, l), 0.0);
          float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.2);
          col = vec3(0.12, 0.72, 0.82) * (0.22 + diff * 0.85);
          col += vec3(0.62, 0.2, 0.9) * rim * 0.9;
          col += vec3(0.25, 0.9, 1.0) * pow(max(dot(n, normalize(vec3(-0.4, 0.2, 0.8))), 0.0), 20.0);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);

  window.addEventListener('resize', () => {
    material.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  });

  setInfo({
    eyebrow: '计算机图形学 · 实验四',
    title: '隐式曲面：SDF 与 CSG 组合',
    subtitle: '球体与立方体平滑并集，再减去小球 · 96 步 ray marching · 法线由中心差分求得',
    legend: [
      { color: '#4ee6ff', text: 'SDF 等值面（smin 平滑并集）' },
      { color: '#b46bff', text: 'CSG 差集（挖去球形空腔）' },
      { color: '#ffffff', text: '中心差分法线 + 菲涅尔边缘光' },
    ],
  });

  rafLoop((t) => {
    material.uniforms.uTime.value = t;
    renderer.render(scene, camera);
  });
}
