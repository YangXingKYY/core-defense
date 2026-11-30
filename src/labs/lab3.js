import * as THREE from 'three';
import { createStage, setInfo, setColumns, addLights, addGrid, line } from './common.js';

const GOLD = 0xd8b25a;
const W = 1600;
const H = 900;

function dataPanel(lines) {
  const div = document.createElement('div');
  div.id = 'labdata';
  div.style.cssText = `
    position:fixed; right:28px; top:120px; padding:12px 16px;
    background:rgba(6,14,28,0.72); border:1px solid rgba(90,200,255,0.22);
    border-radius:10px; color:#c5e6f5; font:11.5px/1.55 Consolas, monospace;
    white-space:pre;
  `;
  div.textContent = lines;
  document.body.appendChild(div);
}

function baseScene() {
  const stage = createStage({ position: [8, 7, 12], lookAt: [0, 2, 0] });
  const { scene } = stage;
  addLights(scene);
  addGrid(scene, { size: 30, divisions: 30 });
  scene.add(new THREE.AxesHelper(3));
  return stage;
}

function buildRobot(scene) {
  const matBase = new THREE.MeshStandardMaterial({ color: 0x54748c, metalness: 0.5, roughness: 0.45 });
  const matArm = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.55, roughness: 0.35 });
  const matFore = new THREE.MeshStandardMaterial({ color: 0x4ee6ff, metalness: 0.4, roughness: 0.3 });
  const matHand = new THREE.MeshStandardMaterial({ color: 0xff5ac8, metalness: 0.3, roughness: 0.35 });

  const base = new THREE.Group();
  scene.add(base);
  const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.6, 28), matBase);
  baseMesh.position.y = 0.3;
  base.add(baseMesh);
  base.add(new THREE.AxesHelper(1.2));

  const arm = new THREE.Group();
  arm.position.set(0, 0.6, 0);
  arm.rotation.z = -0.55;
  base.add(arm);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.3), matArm);
  armMesh.position.y = 0.8;
  arm.add(armMesh);
  arm.add(new THREE.AxesHelper(1.0));

  const fore = new THREE.Group();
  fore.position.set(0, 1.6, 0);
  fore.rotation.z = 1.05;
  arm.add(fore);
  const foreMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.2, 0.24), matFore);
  foreMesh.position.y = 0.6;
  fore.add(foreMesh);
  fore.add(new THREE.AxesHelper(0.8));

  const hand = new THREE.Group();
  hand.position.set(0, 1.2, 0);
  fore.add(hand);
  hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), matHand));
  return { base, arm, fore, hand };
}

const SHAPES = [
  () => new THREE.SphereGeometry(0.5, 24, 18),
  () => new THREE.BoxGeometry(0.8, 0.8, 0.8),
  () => new THREE.ConeGeometry(0.5, 0.9, 20),
  () => new THREE.CylinderGeometry(0.4, 0.4, 0.9, 20),
  () => new THREE.TorusGeometry(0.42, 0.16, 14, 28),
  () => new THREE.IcosahedronGeometry(0.55, 0),
  () => new THREE.OctahedronGeometry(0.58, 0),
  () => new THREE.DodecahedronGeometry(0.55, 0),
  () => new THREE.TetrahedronGeometry(0.6, 0),
  () => new THREE.TorusKnotGeometry(0.34, 0.11, 90, 12),
];

const COLORS = [0x4ee6ff, 0xffd76a, 0xff5ac8, 0x6bff9e, 0xb46bff,
  0xff9f5a, 0x7fb2ff, 0x9fe870, 0xff6b6b, 0x5ad8ff];

function addPickables(scene) {
  const list = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const mesh = new THREE.Mesh(
      SHAPES[i](),
      new THREE.MeshStandardMaterial({
        color: COLORS[i], metalness: 0.35, roughness: 0.35,
      })
    );
    mesh.position.set(Math.cos(a) * 6.2, 2.0 + (i % 2) * 0.6, Math.sin(a) * 6.2);
    mesh.name = `OBJ-${String(i + 1).padStart(2, '0')}`;
    scene.add(mesh);
    list.push(mesh);
  }
  return list;
}

function buildDual() {
  const stage = baseScene();
  const { renderer, scene } = stage;
  buildRobot(scene);
  addPickables(scene);

  const persp = new THREE.PerspectiveCamera(50, (W * 2 / 3) / H, 0.1, 300);
  persp.position.set(9, 7.5, 13);
  persp.lookAt(0, 2.2, 0);
  persp.updateMatrixWorld();

  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  ortho.position.set(26, 9, 6);
  ortho.lookAt(0, 2.5, 0);

  const helper = new THREE.CameraHelper(persp);
  helper.layers.set(1);
  scene.add(helper);
  ortho.layers.enable(1);

  renderer.autoClear = false;
  renderer.setScissorTest(true);

  const leftW = Math.round(W * 2 / 3);
  const rightW = W - leftW;
  const orthoSize = 14;
  const orthoAspect = rightW / H;

  function frame() {
    requestAnimationFrame(frame);
    persp.aspect = leftW / H;
    persp.updateProjectionMatrix();
    ortho.left = -orthoSize * orthoAspect;
    ortho.right = orthoSize * orthoAspect;
    ortho.top = orthoSize;
    ortho.bottom = -orthoSize;
    ortho.updateProjectionMatrix();

    renderer.setViewport(0, 0, leftW, H);
    renderer.setScissor(0, 0, leftW, H);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(scene, persp);

    renderer.setViewport(leftW, 0, rightW, H);
    renderer.setScissor(leftW, 0, rightW, H);
    renderer.clear();
    renderer.render(scene, ortho);
  }

  setColumns(['主视口：PerspectiveCamera', '辅助视口：正交 + 视锥']);
  setInfo({
    eyebrow: '计算机图形学 · 实验三',
    title: '双视口：透视主视图与正交辅助视图',
    subtitle: '左侧渲染 PerspectiveCamera；右侧为侧视 OrthographicCamera，叠加主相机的 CameraHelper 视锥',
    legend: [
      '黄色线框为主相机的视锥体（near/far 平面与四条侧棱）',
      '辅助视图只启用 layer 1，主视图不显示视锥线框',
      '两个视口各自独立 setViewport / setScissor 与宽高比',
      '主相机 fov 50 / near 0.1 / far 300；正交 size ±14',
      '场景对象 14 个：机器人 3 级 + 10 个可拾取物',
    ],
  });

  frame();
}

function buildProjection() {
  const stage = baseScene();
  const { renderer, scene } = stage;

  // 沿视线排布的三个等大立方体
  const boxes = [];
  [-1.75, 0, 1.75].forEach((x, i) => {
    const z = -i * 8;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.6, 1.6),
      new THREE.MeshStandardMaterial({ color: [0xffd76a, 0x4ee6ff, 0xff5ac8][i], metalness: 0.4, roughness: 0.4 })
    );
    m.position.set(x, 2, z);
    m.name = `BOX-${i + 1}`;
    scene.add(m);
    boxes.push(m);
  });

  const halfW = W / 2;
  const aspect = halfW / H;
  const persp = new THREE.PerspectiveCamera(45, aspect, 0.1, 300);
  persp.position.set(0, 2.4, 10);
  persp.lookAt(0, 2, -6);

  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  ortho.position.set(0, 2.4, 10);
  ortho.lookAt(0, 2, -6);
  const os = 4.2;
  ortho.left = -os * aspect;
  ortho.right = os * aspect;
  ortho.top = os;
  ortho.bottom = -os;
  ortho.updateProjectionMatrix();

  const heights = (cam) => boxes.map((b) => {
    const top = new THREE.Vector3(b.position.x, b.position.y + 0.8, b.position.z).project(cam);
    const bot = new THREE.Vector3(b.position.x, b.position.y - 0.8, b.position.z).project(cam);
    return Math.round(Math.abs(top.y - bot.y) * 0.5 * H);
  });

  const pHeights = heights(persp);
  const oHeights = heights(ortho);

  renderer.autoClear = false;
  renderer.setScissorTest(true);

  function frame() {
    requestAnimationFrame(frame);
    renderer.setViewport(0, 0, halfW, H);
    renderer.setScissor(0, 0, halfW, H);
    renderer.clear();
    renderer.render(scene, persp);

    renderer.setViewport(halfW, 0, halfW, H);
    renderer.setScissor(halfW, 0, halfW, H);
    renderer.clear();
    renderer.render(scene, ortho);
  }

  setColumns(['PerspectiveCamera (fov 45)', 'OrthographicCamera']);
  dataPanel(
    '屏幕像素高度（1600×900）\n' +
    '距离   透视    正交\n' +
    boxes.map((b, i) => {
      const d = Math.round(10 - b.position.z);
      return `${String(d).padStart(3)} m  ${String(pHeights[i]).padStart(5)}  ${String(oHeights[i]).padStart(5)}`;
    }).join('\n') +
    '\n\n透视：近大远小；正交：与距离无关'
  );
  setInfo({
    eyebrow: '计算机图形学 · 实验三',
    title: '透视投影与正交投影对照',
    subtitle: '三个等大立方体沿视线方向排列在 10 m / 18 m / 26 m；右侧面板为按 projectionMatrix 投影后统计的屏幕像素高度',
    legend: [
      '透视投影的像素高度与距离成反比，远处立方体明显缩小',
      '正交投影的像素高度保持恒定，适合工程制图与俯视图',
      '两相机位置、朝向相同，只改变投影矩阵',
    ],
  });
  frame();
}

function buildDepth() {
  const stage = createStage({ position: [0, 0, 0], lookAt: [0, 0, -1] });
  const { renderer, scene } = stage;
  addLights(scene, { intensity: 0.4 });

  // 两面几乎共面的平面，相距 1 mm
  const mk = (z, color) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 25),
      new THREE.MeshBasicMaterial({ color })
    );
    m.position.set(0, 0, z);
    m.rotation.y = 0.5;
    m.rotation.x = 0.12;
    return m;
  };
  scene.add(mk(-20.0, 0xd8b25a));
  scene.add(mk(-20.001, 0x0b1a2c));

  const halfW = W / 2;
  const aspect = halfW / H;
  const camNear = new THREE.PerspectiveCamera(50, aspect, 0.01, 1000);
  camNear.position.set(0, 0, 0);
  const camFar = new THREE.PerspectiveCamera(50, aspect, 1, 1000);
  camFar.position.set(0, 0, 0);

  const bits = 24;
  const precision = (z, near) => (z * z * (1 / near - 1 / 1000)) / Math.pow(2, bits);
  const dz = (near) => precision(20, near) * 1000;

  renderer.autoClear = false;
  renderer.setScissorTest(true);

  function frame() {
    requestAnimationFrame(frame);
    renderer.setViewport(0, 0, halfW, H);
    renderer.setScissor(0, 0, halfW, H);
    renderer.clear();
    renderer.render(scene, camNear);

    renderer.setViewport(halfW, 0, halfW, H);
    renderer.setScissor(halfW, 0, halfW, H);
    renderer.clear();
    renderer.render(scene, camFar);
  }

  document.getElementById('hud').style.cssText +=
    ';background:rgba(4,10,20,0.62);padding:10px 16px;border-radius:10px;max-width:620px;';
  setColumns(['near = 0.01（深度精度差）', 'near = 1.0（深度精度好）']);
  dataPanel(
    '两面间距 1 mm，位于 20 m 处\n\n' +
    `24 位深度，far = 1000\n` +
    `near 0.01：分辨率 ${dz(0.01).toFixed(2)} mm\n` +
    `near 1.00：分辨率 ${dz(1).toFixed(3)} mm\n\n` +
    '左：1 mm < 2.4 mm → Z-fighting\n' +
    '右：1 mm > 0.024 mm → 正常遮挡'
  );
  setInfo({
    eyebrow: '计算机图形学 · 实验三',
    title: '近裁剪面与深度精度：Z-fighting 对照',
    subtitle: '两个平面相距 1 mm、位于 20 m；左 near = 0.01、右 near = 1.0，far 均为 1000',
    legend: [
      'near 过小会把深度缓冲的动态范围更多分配给近处，远处精度急剧下降',
      '左图出现交替色带（Z-fighting），右图前后关系稳定',
      '深度分辨率近似 Δz ≈ z² (1/near − 1/far) / 2²⁴',
    ],
  });
  frame();
}

function buildPicking() {
  const stage = baseScene();
  const { renderer, scene } = stage;
  buildRobot(scene);
  const pickables = addPickables(scene);

  const camera = stage.camera;
  camera.position.set(9, 7.5, 13);
  camera.lookAt(0, 2.2, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const target = pickables[2];
  scene.updateMatrixWorld(true);
  const ndc = target.position.clone().project(camera);

  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);

  const hits = ray.intersectObjects(pickables, false);
  const hit = hits[0];
  window.__pick = {
    ndc: [ndc.x, ndc.y, ndc.z],
    cam: camera.position.toArray(),
    target: target.position.toArray(),
    hits: hits.length,
    first: hit ? hit.object.name : null,
  };

  let rayLine;
  if (hit) {
    hit.object.material.emissive = new THREE.Color(0x2a7f9e);
    hit.object.material.emissiveIntensity = 0.45;
    rayLine = line([camera.position.clone(), hit.point.clone()], 0xffd76a, 0.95);
    scene.add(rayLine);
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    const wn = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    s.position.copy(hit.point).addScaledVector(wn, 0.1);
    scene.add(s);
  }

  const f = (v) => (v >= 0 ? ' ' : '') + v.toFixed(2);
  dataPanel(
    hit ? (
      `最近交点\n` +
      `  对象    ${hit.object.name}\n` +
      `  距离    ${hit.distance.toFixed(3)}\n` +
      `  世界点  (${f(hit.point.x)}, ${f(hit.point.y)}, ${f(hit.point.z)})\n` +
      `  法线    (${f(hit.face.normal.x)}, ${f(hit.face.normal.y)}, ${f(hit.face.normal.z)})\n` +
      `  面索引  ${hit.faceIndex}\n` +
      `  UV      (${hit.uv ? hit.uv.x.toFixed(3) : '-'}, ${hit.uv ? hit.uv.y.toFixed(3) : '-'})`
    ) : '未命中'
  );

  setInfo({
    eyebrow: '计算机图形学 · 实验三',
    title: '屏幕射线拾取与交点信息',
    subtitle: '由固定 NDC 坐标构造 Raycaster，黄色射线为相机→最近交点，白色小球标记交点；右侧面板显示对象名、距离、面索引与 UV',
    legend: [
      'NDC：x = 2·mx/w − 1，y = 1 − 2·my/h',
      'Raycaster.setFromCamera 生成世界空间射线',
      '交点为最近的正距离命中，面索引与 UV 来自三角面数据',
    ],
  });

  stage.renderer.render(scene, camera);
  function frame() {
    requestAnimationFrame(frame);
    renderer.render(scene, camera);
  }
  frame();
}

export function buildLab3(view) {
  if (view === 'projection') buildProjection();
  else if (view === 'depth') buildDepth();
  else if (view === 'picking') buildPicking();
  else buildDual();
}
