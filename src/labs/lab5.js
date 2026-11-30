import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createStage, setInfo, setColumns, addLights, addGrid, makeCanvasTexture, rafLoop,
} from './common.js';

const GOLD = 0xd8b25a;

export function buildLab5(view) {
  const stage = createStage({
    fov: 45,
    position: [0, 3.2, 10.5],
    lookAt: [0, 1.3, 0],
    toneMapping: THREE.ACESFilmicToneMapping,
    exposure: 1,
  });
  const { renderer, scene, camera } = stage;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  addLights(scene, { intensity: 0.45 });
  const fill = new THREE.PointLight(0x7fd8ff, 35, 30, 2);
  fill.position.set(-5, 4.2, 5);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(11, 64),
    new THREE.MeshStandardMaterial({ color: 0x081018, metalness: 0.45, roughness: 0.55 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  addGrid(scene, { size: 30, divisions: 30, y: 0.01 });

  if (view === 'materials') buildMaterials(scene, camera);
  else if (view === 'matrix') buildMatrix(scene, camera);
  else if (view === 'tonemap') {
    buildTonemap(scene, camera, renderer);
    return;
  } else if (view === 'color') buildColor(scene, camera);
  else buildMaterials(scene, camera);

  rafLoop(() => renderer.render(scene, camera));
}

function buildMaterials(scene, camera) {
  camera.position.set(5.0, 3.6, 10.4);
  camera.lookAt(0, 1.55, 0);

  const geo = new THREE.SphereGeometry(1.15, 48, 32);
  const defs = [
    {
      x: -3.1,
      mat: new THREE.MeshLambertMaterial({ color: GOLD }),
      name: 'Lambert',
    },
    {
      x: 0,
      mat: new THREE.MeshPhongMaterial({
        color: GOLD,
        specular: 0xffffff,
        shininess: 90,
      }),
      name: 'Blinn-Phong',
    },
    {
      x: 3.1,
      mat: new THREE.MeshPhysicalMaterial({
        color: GOLD,
        metalness: 0.9,
        roughness: 0.28,
        envMapIntensity: 1.1,
      }),
      name: 'PBR',
    },
  ];

  const meshes = defs.map((d) => {
    const mesh = new THREE.Mesh(geo, d.mat);
    mesh.position.set(d.x, 1.5, 0);
    scene.add(mesh);
    return mesh;
  });

  // N / L / V / H 向量（画在中间球体上）
  const center = new THREE.Vector3(0, 1.5, 0);
  const lightDir = new THREE.Vector3(5, 9, 6).normalize();
  const viewDir = new THREE.Vector3().subVectors(camera.position, center).normalize();
  const halfDir = new THREE.Vector3().addVectors(lightDir, viewDir).normalize();
  const dirs = [
    { dir: new THREE.Vector3(0, 1, 0), color: 0x4ee6ff, len: 1.9, name: 'N' },
    { dir: lightDir, color: 0xffd76a, len: 2.2, name: 'L' },
    { dir: viewDir, color: 0x6bff9e, len: 2.0, name: 'V' },
    { dir: halfDir, color: 0xff5ac8, len: 2.1, name: 'H' },
  ];
  for (const d of dirs) {
    const start = center.clone().addScaledVector(d.dir, 1.15);
    scene.add(new THREE.ArrowHelper(d.dir, start, d.len, d.color, 0.22, 0.11));
  }

  setInfo({
    eyebrow: '计算机图形学 · 实验五',
    title: 'Lambert / Blinn-Phong / PBR 材质对照',
    subtitle: '相同基色、光源与相机；中间球显示 N（青）、L（黄）、V（绿）、H（粉）向量',
    legend: [
      { color: '#8fa3b5', text: '左：Lambert 漫反射' },
      { color: '#4ee6ff', text: '中：Blinn-Phong 高光' },
      { color: '#ffd76a', text: '右：PBR（金属度 0.9 / 粗糙度 0.28，环境反射）' },
      'V 指向相机，因此在屏幕投影中近似为一个点',
    ],
  });
}

function buildMatrix(scene, camera) {
  camera.position.set(0, 4.2, 14);
  camera.lookAt(0, 3.4, 0);

  const geo = new THREE.SphereGeometry(0.52, 32, 24);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: GOLD,
        metalness: i / 4,
        roughness: 0.05 + (j / 4) * 0.95,
        envMapIntensity: 1.2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((i - 2) * 1.3, 5.6 - j * 1.1, 0);
      scene.add(mesh);
    }
  }

  setInfo({
    eyebrow: '计算机图形学 · 实验五',
    title: '5×5 金属度 / 粗糙度材质球矩阵',
    subtitle: 'HDR 环境光照 + PMREM 预过滤；横向金属度 0→1，纵向粗糙度 0.05→1',
    legend: [
      '横向：金属度 metalness 0 → 1',
      '纵向：粗糙度 roughness 0.05 → 1',
      '基色统一为金色，便于观察高光宽度与环境反射清晰度',
    ],
  });
}

function buildTonemap(scene, camera, renderer) {
  camera.position.set(0, 2.2, 18);
  camera.lookAt(0, 1.2, 0);

  const geo = new THREE.SphereGeometry(0.95, 48, 32);
  [-2.4, 0, 2.4].forEach((x) => {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: 0x080808,
        emissive: 0xffb060,
        emissiveIntensity: 6,
        metalness: 0.25,
        roughness: 0.35,
      })
    );
    mesh.position.set(x, 1.3, 0);
    scene.add(mesh);
  });

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(12, 64),
    new THREE.MeshStandardMaterial({ color: 0x0a1420, metalness: 0.3, roughness: 0.6 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  addGrid(scene, { size: 30, divisions: 30, y: 0.01 });

  setColumns(['Linear', 'Reinhard', 'ACES Filmic']);
  setInfo({
    eyebrow: '计算机图形学 · 实验五',
    title: '色调映射对照：Linear / Reinhard / ACES Filmic',
    subtitle: '相同 HDR 场景（自发光强度 6.0），曝光 1.0；三列仅切换渲染器 toneMapping，宽高比分别校正',
    legend: [
      'Linear：高光直接截断，白色区域丢失层次',
      'Reinhard：压缩高光，整体偏灰',
      'ACES Filmic：肩部平滑过渡，高光细节保留最多',
    ],
  });

  const modes = [
    THREE.LinearToneMapping,
    THREE.ReinhardToneMapping,
    THREE.ACESFilmicToneMapping,
  ];
  renderer.autoClear = false;
  renderer.setScissorTest(true);

  rafLoop(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / 3 / h;
    camera.updateProjectionMatrix();
    for (let i = 0; i < 3; i++) {
      renderer.setViewport((i * w) / 3, 0, w / 3, h);
      renderer.setScissor((i * w) / 3, 0, w / 3, h);
      renderer.toneMapping = modes[i];
      renderer.clear();
      renderer.render(scene, camera);
    }
  });
}

function buildColor(scene, camera) {
  camera.position.set(0, 2.9, 9);
  camera.lookAt(0, 1.5, 0);

  const canvas = makeCanvasTexture((ctx, size) => {
    for (let x = 0; x < size; x++) {
      const h = (x / size) * 360;
      ctx.fillStyle = `hsl(${h}, 85%, 55%)`;
      ctx.fillRect(x, 0, 1, size);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(i * 32 + 6, 96, 20, 64);
    }
  }, 256);

  const correct = new THREE.CanvasTexture(canvas);
  correct.colorSpace = THREE.SRGBColorSpace;
  correct.wrapS = correct.wrapT = THREE.RepeatWrapping;
  correct.repeat.set(1.6, 1.6);

  const wrong = new THREE.CanvasTexture(canvas);
  wrong.colorSpace = THREE.NoColorSpace;
  wrong.wrapS = wrong.wrapT = THREE.RepeatWrapping;
  wrong.repeat.set(1.6, 1.6);

  const geo = new THREE.SphereGeometry(1.35, 48, 32);
  const left = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: correct, roughness: 0.45, metalness: 0.1 })
  );
  left.position.set(-2.3, 1.6, 0);
  scene.add(left);

  const right = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: wrong, roughness: 0.45, metalness: 0.1 })
  );
  right.position.set(2.3, 1.6, 0);
  scene.add(right);

  setInfo({
    eyebrow: '计算机图形学 · 实验五',
    title: '颜色空间诊断：sRGB 解码正确 / 错误',
    subtitle: '同一张颜色纹理；左球标记 sRGB，右球按线性读取（不做 sRGB→Linear 解码）',
    legend: [
      { color: '#4ee6ff', text: '左：texture.colorSpace = SRGBColorSpace（正确）' },
      { color: '#ff5ac8', text: '右：NoColorSpace（中高明度偏亮、对比下降）' },
    ],
  });
}
