import * as THREE from 'three';
import { createGlowMaterial } from '../shaders/glow.js';
import { createRingMaterial } from '../shaders/ring.js';
import { createBeamMaterial } from '../shaders/beam.js';

const UP = new THREE.Vector3(0, 1, 0);

// 临时特效池：爆炸光球 + 地面冲击环 + 瞬间光束
export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }

  explosion(pos, color, radius = 2.0, duration = 0.45) {
    const mat = createGlowMaterial(color);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat);
    mesh.position.copy(pos);
    mesh.position.y = Math.max(pos.y, 0.6);
    this.scene.add(mesh);
    this.items.push({ kind: 'explosion', mesh, mat, age: 0, duration, radius });
  }

  ring(pos, color, radius = 5.0, duration = 0.55) {
    const mat = createRingMaterial(color);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(pos);
    mesh.position.y = 0.06;
    mesh.scale.setScalar(radius);
    this.scene.add(mesh);
    this.items.push({ kind: 'ring', mesh, mat, age: 0, duration, radius });
  }

  beam(from, to, color, duration = 0.18, width = 0.045) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    if (len < 0.001) return;

    const mat = createBeamMaterial(color);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(width, width, 1, 6, 1, true),
      mat
    );
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
    mesh.scale.set(1, len, 1);
    this.scene.add(mesh);
    this.items.push({ kind: 'beam', mesh, mat, age: 0, duration });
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
        this.scene.remove(it.mesh);
        it.mesh.geometry.dispose();
        it.mat.dispose();
        this.items.splice(i, 1);
      }
    }
  }
}
