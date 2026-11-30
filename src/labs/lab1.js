import * as THREE from 'three';
import {
  createStage, setInfo, setColumns, addLights, addGrid, line, rafLoop,
} from './common.js';

const GOLD = 0xd8b25a;

export function buildLab1(view, params) {
  if (view === 'fault') {
    buildFault(params.get('case') || 'near');
    return;
  }
  if (view === 'hierarchy') {
    buildHierarchy();
    return;
  }
  buildTRS();
}

function makeProbe() {
  const group = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.7, 0.5),
    new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.55, roughness: 0.35 })
  );
  box.position.y = 0.35;
  group.add(box);

  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 20, 16),
    new THREE.MeshStandardMaterial({
      color: 0x4ee6ff, emissive: 0x4ee6ff, emissiveIntensity: 0.8,
    })
  );
  marker.position.set(0.9, 0.55, 0);
  group.add(marker);
  return group;
}

function panel(text = '') {
  const div = document.createElement('div');
  div.style.cssText = `
    position:fixed; right:28px; top:120px; padding:12px 16px;
    background:rgba(6,14,28,0.72); border:1px solid rgba(90,200,255,0.22);
    border-radius:10px; color:#c5e6f5; font:11.5px/1.5 Consolas, monospace;
    white-space:pre; backdrop-filter:blur(6px);
  `;
  div.textContent = text;
  document.body.appendChild(div);
  return div;
}

function fmtMatrix(m) {
  const e = m.elements;
  const f = (v) => (Math.abs(v) < 0.0005 ? 0 : v).toFixed(2).padStart(6);
  return [
    [e[0], e[4], e[8], e[12]],
    [e[1], e[5], e[9], e[13]],
    [e[2], e[6], e[10], e[14]],
    [e[3], e[7], e[11], e[15]],
  ].map((r) => '[' + r.map(f).join(' ') + ']').join('\n');
}

function buildTRS() {
  const stage = createStage({ position: [0, 3.4, 11], lookAt: [0, 1.2, 0] });
  const { renderer, scene, camera } = stage;
  addLights(scene);
  addGrid(scene, { size: 26, divisions: 26 });
  scene.add(new THREE.AxesHelper(2.2));

  const T = new THREE.Vector3(1.0, 0.6, 0);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 4, 0));
  const S = new THREE.Vector3(1.3, 0.7, 1.0);

  const m1 = new THREE.Matrix4().compose(T, q, S);
  const m2 = new THREE.Matrix4()
    .makeRotationY(Math.PI / 4)
    .multiply(new THREE.Matrix4().makeTranslation(T.x, T.y, T.z))
    .multiply(new THREE.Matrix4().makeScale(S.x, S.y, S.z));

  const p = new THREE.Vector3(0.9, 0.55, 0);
  const p1 = p.clone().applyMatrix4(m1);
  const p2 = p.clone().applyMatrix4(m2);

  const leftParent = new THREE.Group();
  leftParent.position.x = -5.2;
  scene.add(leftParent);
  const left = makeProbe();
  left.matrixAutoUpdate = false;
  left.matrix.copy(m1);
  left.matrixWorldNeedsUpdate = true;
  leftParent.add(left);
  leftParent.add(new THREE.AxesHelper(1.4));

  const rightParent = new THREE.Group();
  rightParent.position.x = 5.2;
  scene.add(rightParent);
  const right = makeProbe();
  right.matrixAutoUpdate = false;
  right.matrix.copy(m2);
  right.matrixWorldNeedsUpdate = true;
  rightParent.add(right);
  rightParent.add(new THREE.AxesHelper(1.4));

  setColumns(['M1 = T · R · S', 'M2 = R · T · S']);
  setInfo({
    eyebrow: '计算机图形学 · 实验一',
    title: 'TRS 顺序对比：T · R · S 与 R · T · S',
    subtitle: '同一组 T(1.0, 0.6, 0)、R(绕 Y 45°)、S(1.3, 0.7, 1.0)，仅改变乘法顺序；青色小球为局部点 p(0.9, 0.55, 0)',
    legend: [
      'M1 = T·R·S：先缩放、再旋转、最后平移（Three.js 默认）',
      'M2 = R·T·S：先缩放、再平移、最后旋转，平移量被旋转带走',
      '两侧都画了局部坐标轴，可用于核对基向量方向',
    ],
  });

  panel(
    'M1 = T·R·S\n' + fmtMatrix(m1) +
    `\n\np1 = (${p1.x.toFixed(2)}, ${p1.y.toFixed(2)}, ${p1.z.toFixed(2)})` +
    '\n\nM2 = R·T·S\n' + fmtMatrix(m2) +
    `\n\np2 = (${p2.x.toFixed(2)}, ${p2.y.toFixed(2)}, ${p2.z.toFixed(2)})` +
    `\n\n|p1 - p2| = ${p1.distanceTo(p2).toFixed(2)}`
  );

  rafLoop(() => renderer.render(scene, camera));
}

function buildHierarchy() {
  const stage = createStage({ position: [5.2, 3.8, 9.2], lookAt: [0, 1.7, 0] });
  const { renderer, scene, camera } = stage;
  addLights(scene);
  addGrid(scene, { size: 24, divisions: 24 });
  scene.add(new THREE.AxesHelper(2.4));

  const matBase = new THREE.MeshStandardMaterial({ color: 0x54748c, metalness: 0.5, roughness: 0.45 });
  const matArm = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.55, roughness: 0.35 });
  const matFore = new THREE.MeshStandardMaterial({ color: 0x4ee6ff, metalness: 0.4, roughness: 0.3 });
  const matHand = new THREE.MeshStandardMaterial({ color: 0xff5ac8, metalness: 0.3, roughness: 0.35 });

  const base = new THREE.Group();
  scene.add(base);
  const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.6, 28), matBase);
  baseMesh.position.y = 0.3;
  base.add(baseMesh);
  base.add(new THREE.AxesHelper(1.6));

  const arm = new THREE.Group();
  arm.position.set(0, 0.6, 0);
  arm.rotation.y = 0.5;
  arm.rotation.z = -0.55;
  base.add(arm);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.3), matArm);
  armMesh.position.y = 0.8;
  arm.add(armMesh);
  arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), matBase));
  arm.add(new THREE.AxesHelper(1.3));

  const forearm = new THREE.Group();
  forearm.position.set(0, 1.6, 0);
  forearm.rotation.y = -0.9;
  forearm.rotation.z = 1.15;
  arm.add(forearm);
  const foreMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.2, 0.24), matFore);
  foreMesh.position.y = 0.6;
  forearm.add(foreMesh);
  forearm.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), matBase));
  forearm.add(new THREE.AxesHelper(1.1));

  const hand = new THREE.Group();
  hand.position.set(0, 1.2, 0);
  hand.rotation.z = -0.4;
  forearm.add(hand);
  hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), matHand));
  hand.add(new THREE.AxesHelper(0.9));

  const wp = new THREE.Vector3();
  const info = panel('');
  let frameMs = 16.7;

  rafLoop((t, dt) => {
    base.rotation.y = 0.45 + Math.sin(t * 0.45) * 0.55;
    hand.getWorldPosition(wp);

    frameMs = frameMs * 0.92 + Math.min(dt * 1000, 100) * 0.08;
    info.textContent =
      '层级：base → arm → forearm → hand\n' +
      `hand 世界坐标\n  (${wp.x.toFixed(2)}, ${wp.y.toFixed(2)}, ${wp.z.toFixed(2)})\n` +
      `平均帧时间 ${frameMs.toFixed(1)} ms\n` +
      `平均帧率 ${(1000 / frameMs).toFixed(0)} fps`;
    renderer.render(scene, camera);
  });

  setInfo({
    eyebrow: '计算机图形学 · 实验一',
    title: '三级父子场景图：base → arm → forearm → hand',
    subtitle: '各级局部旋转沿父链传播；红/绿/蓝轴分别为各级局部 X/Y/Z，右侧面板读取 hand 的世界坐标',
    legend: [
      '改变 base 的 Y 旋转，arm、forearm、hand 全部跟随',
      'hand 世界矩阵 = M(base) · M(arm) · M(forearm) · M(hand)',
      '右侧面板实时显示 hand 的 getWorldPosition 与平均帧时间',
    ],
  });
}

function buildFault(kind) {
  const stage = createStage({ position: [0, 2.6, 8], lookAt: [0, 1.1, 0] });
  const { renderer, scene, camera } = stage;
  addLights(scene);
  addGrid(scene, { size: 26, divisions: 26 });
  scene.add(new THREE.AxesHelper(2.0));

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.4, 1.4),
    new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.5, roughness: 0.35 })
  );
  box.position.set(0, 1.0, 0);
  scene.add(box);

  const child = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 22, 16),
    new THREE.MeshStandardMaterial({ color: 0xff5ac8, emissive: 0x8a1f5e })
  );
  child.position.set(1.4, 1.0, 0);
  scene.add(child);

  let title = '';
  let subtitle = '';
  let legend = [];

  if (kind === 'camera') {
    camera.lookAt(0, 30, 0);
    title = '故障 1：相机朝向错误';
    subtitle = 'lookAt 目标设到 (0, 30, 0)，视线朝上，物体与地面都落在视锥外';
    legend = ['现象：物体完全消失', '原因：观察矩阵朝向错误', '修复：camera.lookAt 指向物体包围盒中心'];
  } else if (kind === 'near') {
    camera.near = 9;
    camera.updateProjectionMatrix();
    title = '故障 2：近裁剪面过大';
    subtitle = 'near = 9，而物体距相机约 8，整块几何被近平面裁掉';
    legend = ['现象：近处物体被切开或完全消失', '原因：near 大于物体到相机的距离', '修复：near 取 0.1 左右，并配合 far 控制深度精度'];
  } else if (kind === 'scale') {
    box.scale.set(0, 0, 0);
    child.scale.set(0, 0, 0);
    title = '故障 3：缩放为 0';
    subtitle = 'scale = (0, 0, 0) 使模型矩阵退化，三角形面积变为 0';
    legend = ['现象：物体不可见，但对象仍在场景中', '原因：M 的基向量长度为 0', '修复：缩放分量避免为 0，改用 visible = false'];
  } else if (kind === 'matrix') {
    box.matrixAutoUpdate = false;
    box.position.set(2.2, 1.0, 0);
    box.scale.set(1.4, 1.4, 1.4);
    title = '故障 4：矩阵未更新';
    subtitle = '设置了 position/scale，但 matrixAutoUpdate = false 且未调用 updateMatrix()';
    legend = ['现象：面板数值已变，画面不动', '原因：渲染使用过期的 matrix', '修复：手动 updateMatrix() 或恢复 matrixAutoUpdate'];
  } else if (kind === 'parent') {
    box.rotation.y = 0.8;
    box.position.set(-1.2, 1.0, 0.4);
    child.position.set(0.0, 1.0, 0.0);
    title = '故障 5：父子关系错误';
    subtitle = '粉色小球本应挂在旋转的方块下，却被直接加入 scene';
    legend = ['现象：父物体旋转，小球留在原地', '原因：child 未加入父级，不继承父矩阵', '修复：parent.add(child)，保持局部坐标'];
  }

  setInfo({ eyebrow: '计算机图形学 · 实验一', title, subtitle, legend });
  rafLoop(() => renderer.render(scene, camera));
}
