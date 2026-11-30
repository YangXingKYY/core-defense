import * as THREE from 'three';
import { createEnemyMaterial } from '../shaders/enemy.js';

const UP = new THREE.Vector3(0, 1, 0);

function metalMaterial(color) {
  return new THREE.MeshStandardMaterial({
    color: 0x121a24,
    emissive: new THREE.Color(color).multiplyScalar(0.22),
    emissiveIntensity: 1,
    metalness: 0.85,
    roughness: 0.3,
    flatShading: true,
  });
}

function glowMaterial(color, intensity = 1.5) {
  return new THREE.MeshStandardMaterial({
    color: 0x0a0e14,
    emissive: color,
    emissiveIntensity: intensity,
    metalness: 0.4,
    roughness: 0.2,
  });
}

function additiveGlow(color) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function track(material, accents) {
  material.userData.baseEmissive = material.emissiveIntensity;
  accents.push(material);
  return material;
}

function addSpike(group, dir, radius, height, material, bodyRadius) {
  const spike = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 5), material);
  spike.position.copy(dir).multiplyScalar(bodyRadius + height * 0.5);
  spike.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  group.add(spike);
}

// ---- 侦察体：轻量四翼无人机 ----
function buildScout(color) {
  const group = new THREE.Group();
  const accents = [];
  const coreMat = createEnemyMaterial(color);

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), coreMat);
  group.add(core);

  const metal = track(metalMaterial(color), accents);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    addSpike(group, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 0.06, 0.52, metal, 0.3);
  }
  addSpike(group, new THREE.Vector3(0, 1, 0), 0.05, 0.3, metal, 0.3);
  addSpike(group, new THREE.Vector3(0, -1, 0), 0.05, 0.3, metal, 0.3);

  const glow = track(glowMaterial(color, 1.7), accents);
  const ringH = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.02, 5, 32), glow);
  ringH.rotation.x = Math.PI / 2;
  group.add(ringH);

  const ringT = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.016, 5, 28), glow);
  ringT.rotation.set(Math.PI / 3, 0, Math.PI / 4);
  group.add(ringT);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), additiveGlow(color));
  eye.position.set(0, 0, 0.33);
  group.add(eye);

  return {
    group,
    shaderMaterials: [coreMat],
    accents,
    spinners: [
      { node: ringH, axis: 'z', speed: 1.6 },
      { node: ringT, axis: 'y', speed: -2.2 },
    ],
  };
}

// ---- 重装体：装甲板 + 环带 + 尖刺 ----
function buildBrute(color) {
  const group = new THREE.Group();
  const accents = [];
  const coreMat = createEnemyMaterial(color);

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), coreMat);
  group.add(core);

  const metal = track(metalMaterial(color), accents);
  const glow = track(glowMaterial(color, 1.3), accents);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.14), metal);
    plate.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
    plate.rotation.y = Math.PI / 2 - a;
    group.add(plate);

    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    addSpike(group, dir, 0.075, 0.34, metal, 0.46);
  }

  const ringH = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.028, 5, 36), glow);
  ringH.rotation.x = Math.PI / 2;
  group.add(ringH);

  const ringT = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.02, 5, 30), glow);
  ringT.rotation.set(Math.PI / 2.8, 0, Math.PI / 5);
  group.add(ringT);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), additiveGlow(color));
  eye.position.set(0, 0.54, 0);
  group.add(eye);

  return {
    group,
    shaderMaterials: [coreMat],
    accents,
    spinners: [
      { node: ringH, axis: 'z', speed: 0.9 },
      { node: ringT, axis: 'y', speed: -1.3 },
    ],
  };
}

// ---- 毁灭者：多层环 + 轨道碎片 ----
function buildBoss(color) {
  const group = new THREE.Group();
  const accents = [];
  const coreMat = createEnemyMaterial(color);

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 2), coreMat);
  group.add(core);

  const metal = track(metalMaterial(color), accents);
  const glow = track(glowMaterial(color, 1.8), accents);

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    addSpike(group, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 0.14, 0.8, metal, 0.8);
  }
  addSpike(group, new THREE.Vector3(0, 1, 0), 0.13, 0.7, metal, 0.8);

  const ringH = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.05, 6, 48), glow);
  ringH.rotation.x = Math.PI / 2;
  group.add(ringH);

  const ringT = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.035, 6, 52), glow);
  ringT.rotation.set(Math.PI / 3, Math.PI / 8, 0);
  group.add(ringT);

  const ringV = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.03, 6, 44), glow);
  ringV.rotation.y = Math.PI / 2;
  group.add(ringV);

  // 轨道碎片
  const shardRing = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.2, 0), metal);
    shard.position.set(Math.cos(a) * 1.9, Math.sin(a * 2) * 0.25, Math.sin(a) * 1.9);
    shard.rotation.set(a, a * 1.7, a * 0.5);
    shardRing.add(shard);
  }
  group.add(shardRing);

  // 环上的发光节点
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), additiveGlow(color));
    node.position.set(Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35);
    group.add(node);
  }

  return {
    group,
    shaderMaterials: [coreMat],
    accents,
    spinners: [
      { node: ringH, axis: 'z', speed: 0.7 },
      { node: ringT, axis: 'y', speed: -0.45 },
      { node: ringV, axis: 'x', speed: 0.9 },
      { node: shardRing, axis: 'y', speed: -0.35 },
    ],
  };
}

// ---- 相位体：高速轻盈的双环晶体 + 残影碎片 ----
function buildPhantom(color) {
  const group = new THREE.Group();
  const accents = [];
  const coreMat = createEnemyMaterial(color);

  // 细长八面体核心
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
  core.scale.set(0.72, 1.5, 0.72);
  group.add(core);

  const metal = track(metalMaterial(color), accents);
  const glow = track(glowMaterial(color, 2.0), accents);

  // 上下两道倾斜相位环
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 5, 30), glow);
  ringA.rotation.set(Math.PI / 2.6, 0, Math.PI / 6);
  ringA.position.y = 0.16;
  group.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.018, 5, 28), glow);
  ringB.rotation.set(Math.PI / 2.6, 0, -Math.PI / 6);
  ringB.position.y = -0.16;
  group.add(ringB);

  // 三片悬浮残影
  const shards = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.14, 0), metal);
    shard.position.set(Math.cos(a) * 0.62, Math.sin(a * 3) * 0.18, Math.sin(a) * 0.62);
    shard.rotation.set(a, a * 1.4, 0);
    shards.add(shard);
  }
  group.add(shards);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), additiveGlow(color));
  eye.position.set(0, 0, 0.34);
  group.add(eye);

  return {
    group,
    shaderMaterials: [coreMat],
    accents,
    spinners: [
      { node: ringA, axis: 'y', speed: 2.6 },
      { node: ringB, axis: 'y', speed: -2.6 },
      { node: shards, axis: 'y', speed: -1.8 },
    ],
  };
}

export function buildEnemyModel(type, color) {
  switch (type) {
    case 'scout':
      return buildScout(color);
    case 'brute':
      return buildBrute(color);
    case 'boss':
      return buildBoss(color);
    case 'phantom':
      return buildPhantom(color);
    default:
      return buildScout(color);
  }
}
