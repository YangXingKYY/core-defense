import * as THREE from 'three';
import { createGlowMaterial } from '../shaders/glow.js';
import { createRingMaterial } from '../shaders/ring.js';
import { createBeamMaterial } from '../shaders/beam.js';

const UP = new THREE.Vector3(0, 1, 0);

// 几何体全局共享：特效只改变 transform / uniform，不再每次创建和销毁 buffer。
const GEO = {
  explosion: new THREE.SphereGeometry(1, 16, 12),
  ring: new THREE.PlaneGeometry(2, 2),
  beam: new THREE.CylinderGeometry(1, 1, 1, 6, 1, true),
};

const TMP_DIR = new THREE.Vector3();
const TMP_NORM = new THREE.Vector3();

// 临时特效池：爆炸光球 + 地面冲击环 + 瞬间光束
export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.pools = new Map();
  }

  acquire(kind, color) {
    const key = `${kind}:${color}`;
    let pool = this.pools.get(key);
    if (!pool) {
      pool = [];
      this.pools.set(key, pool);
    }

    let item = pool.pop();
    if (!item) {
      let mat;
      if (kind === 'explosion') mat = createGlowMaterial(color);
      else if (kind === 'ring') mat = createRingMaterial(color);
      else mat = createBeamMaterial(color);

      const mesh = new THREE.Mesh(GEO[kind], mat);
      if (kind === 'ring') mesh.rotation.x = -Math.PI / 2;
      mesh.raycast = () => {};
      item = { kind, color, mesh, mat };
    }

    item.mesh.visible = true;
    this.scene.add(item.mesh);
    return item;
  }

  release(item) {
    this.scene.remove(item.mesh);
    item.mesh.visible = false;
    const key = `${item.kind}:${item.color}`;
    let pool = this.pools.get(key);
    if (!pool) {
      pool = [];
      this.pools.set(key, pool);
    }
    if (pool.length < 32) pool.push(item);
  }

  explosion(pos, color, radius = 2.0, duration = 0.45) {
    const it = this.acquire('explosion', color);
    it.mesh.position.copy(pos);
    it.mesh.position.y = Math.max(pos.y, 0.6);
    it.mesh.scale.setScalar(0.2);
    it.mat.uniforms.uOpacity.value = 0.8;
    this.items.push({ ...it, age: 0, duration, radius });
  }

  ring(pos, color, radius = 5.0, duration = 0.55) {
    const it = this.acquire('ring', color);
    it.mesh.position.copy(pos);
    it.mesh.position.y = 0.06;
    it.mesh.scale.setScalar(radius);
    it.mat.uniforms.uOpacity.value = 0.35;
    it.mat.uniforms.uRing.value = 0.15;
    this.items.push({ ...it, age: 0, duration, radius });
  }

  beam(from, to, color, duration = 0.18, width = 0.045) {
    TMP_DIR.subVectors(to, from);
    const len = TMP_DIR.length();
    if (len < 0.001) return;

    TMP_NORM.copy(TMP_DIR).divideScalar(len);
    const it = this.acquire('beam', color);
    it.mesh.position.copy(from).addScaledVector(TMP_DIR, 0.5);
    it.mesh.quaternion.setFromUnitVectors(UP, TMP_NORM);
    it.mesh.scale.set(width, len, width);
    it.mat.uniforms.uOpacity.value = 1.2;
    this.items.push({ ...it, age: 0, duration });
  }

  update(dt, time) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      const t = Math.min(1, it.age / it.duration);

      if (it.kind === 'explosion') {
        it.mesh.scale.setScalar(0.2 + t * it.radius);
        it.mat.uniforms.uOpacity.value = (1 - t) * 0.8;
      } else if (it.kind === 'ring') {
        it.mat.uniforms.uTime.value = time;
        it.mat.uniforms.uRing.value = 0.15 + t * 0.85;
        it.mat.uniforms.uOpacity.value = (1 - t) * 0.35;
      } else {
        it.mat.uniforms.uTime.value = time;
        it.mat.uniforms.uOpacity.value = (1 - t) * 1.2;
      }

      if (t >= 1) {
        this.release(it);
        this.items.splice(i, 1);
      }
    }
  }
}
