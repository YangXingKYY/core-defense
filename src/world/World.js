import * as THREE from 'three';
import { createNebulaMaterial } from '../shaders/nebula.js';
import { createGroundMaterial } from '../shaders/ground.js';
import { createShieldMaterial } from '../shaders/shield.js';
import { createPathMaterial } from '../shaders/path.js';
import { CELL, WORLD_SIZE } from '../config.js';

const PORTAL_PALETTE = [0x4ee6ff, 0xc08cff, 0xff6fc0, 0x8dffb0, 0xffb45a];

export class World {
  constructor(scene, map) {
    this.scene = scene;
    this.map = map;
    this.pulses = [];
    this.shieldHitTimer = 0;

    // 路径点转成三维坐标，供敌人寻路
    this.paths = map.paths.map((path) =>
      path.map(([x, z]) => new THREE.Vector3(x, 0.6, z))
    );

    // ---- 程序化星云背景 ----
    this.nebulaMat = createNebulaMaterial();
    const nebula = new THREE.Mesh(
      new THREE.SphereGeometry(150, 48, 32),
      this.nebulaMat
    );
    nebula.renderOrder = -10;
    scene.add(nebula);

    // ---- 灯光：暖金主光 + 冰青轮廓 + 紫色环境 ----
    scene.add(new THREE.AmbientLight(0x9a8cff, 0.95));
    const key = new THREE.DirectionalLight(0xffd7a8, 2.15);
    key.position.set(6, 12, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x4ee6ff, 1.35);
    rim.position.set(-8, 6, -6);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xb46bff, 0.55);
    fill.position.set(-3, 4, 9);
    scene.add(fill);

    // ---- 地面 ----
    this.groundMat = createGroundMaterial(CELL);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
      this.groundMat
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    scene.add(ground);

    // ---- 路径发光带 ----
    this.pathMat = createPathMaterial(map.theme);
    for (const path of this.paths) {
      const ribbon = new THREE.Mesh(this.buildRibbon(path), this.pathMat);
      scene.add(ribbon);
    }

    // ---- 核心 + 护盾 ----
    this.core = new THREE.Group();
    scene.add(this.core);

    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0x1c8288,
      emissive: 0x36d9c4,
      emissiveIntensity: 0.72,
      metalness: 0.72,
      roughness: 0.16,
      flatShading: true,
    });
    this.crystal = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.85, 0),
      this.crystalMat
    );
    this.crystal.position.y = 1.1;
    this.core.add(this.crystal);

    this.innerGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 20, 16),
      new THREE.MeshBasicMaterial({
      color: 0x6affe2,
      transparent: true,
      opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.innerGlow.position.y = 1.1;
    this.core.add(this.innerGlow);

    this.orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.035, 8, 64),
      new THREE.MeshBasicMaterial({
        color: 0x4ee6ff,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.orbitRing.position.y = 1.1;
    this.orbitRing.rotation.x = Math.PI / 2.6;
    this.core.add(this.orbitRing);

    // 外层金色反向环：与青环形成“星轨仪”轮廓
    this.outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.014, 6, 80),
      new THREE.MeshBasicMaterial({
        color: 0xffc887,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.outerRing.position.y = 1.1;
    this.outerRing.rotation.x = -Math.PI / 2.8;
    this.core.add(this.outerRing);

    this.shieldMat = createShieldMaterial();
    this.shield = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 44, 30),
      this.shieldMat
    );
    this.shield.position.y = 1.1;
    this.core.add(this.shield);

    // ---- 传送门（沿每条路径的出生点）----
    this.portals = [];
    this.paths.forEach((path, index) => {
      const color = index === 0 ? map.theme : PORTAL_PALETTE[index % PORTAL_PALETTE.length];
      const from = path[0];
      const next = path[Math.min(1, path.length - 1)];
      const dir = new THREE.Vector3().subVectors(next, from);
      const rotY = Math.atan2(dir.x, dir.z);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.09, 12, 48),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      // 内层金色细环随外环转动，让传送门更有层次
      const inner = new THREE.Mesh(
        new THREE.TorusGeometry(0.94, 0.022, 6, 40),
        new THREE.MeshBasicMaterial({
          color: 0xffd7a0,
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.add(inner);

      ring.position.set(from.x, 1.5, from.z);
      ring.rotation.y = rotY;
      scene.add(ring);
      this.portals.push(ring);

      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(1.12, 40),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.1,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      disc.position.copy(ring.position);
      disc.rotation.y = rotY;
      scene.add(disc);
      this.portals.push(disc);
    });
  }

  buildRibbon(points) {
    const half = 0.95;
    const positions = [];
    const uvs = [];
    const indices = [];
    let distance = 0;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      const px = (-dz / len) * half;
      const pz = (dx / len) * half;

      if (i > 0) distance += points[i].distanceTo(points[i - 1]);

      positions.push(p.x + px, 0.035, p.z + pz);
      positions.push(p.x - px, 0.035, p.z - pz);
      uvs.push(0, distance / 2);
      uvs.push(1, distance / 2);
    }

    for (let i = 0; i < points.length - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  addPulse(x, z, strength = 1, life = 0.8) {
    if (this.pulses.length >= 8) {
      this.pulses.sort((a, b) => a.t - b.t);
      this.pulses.pop();
    }
    this.pulses.push({ x, z, t: 0, life, strength });
  }

  setHover(cellX, cellZ, valid) {
    this.groundMat.uniforms.uHover.value.set(cellX, cellZ);
    this.groundMat.uniforms.uHoverValid.value = valid ? 1 : 0;
  }

  clearHover() {
    this.groundMat.uniforms.uHover.value.set(-999, -999);
  }

  setCoreHealth(frac) {
    this.shieldMat.uniforms.uHealth.value = THREE.MathUtils.clamp(frac, 0.001, 1);
  }

  shieldHit() {
    this.shieldHitTimer = 1;
  }

  update(dt, time) {
    this.nebulaMat.uniforms.uTime.value = time;
    this.groundMat.uniforms.uTime.value = time;
    this.shieldMat.uniforms.uTime.value = time;
    this.pathMat.uniforms.uTime.value = time;

    this.shieldHitTimer = Math.max(0, this.shieldHitTimer - dt * 3.2);
    this.shieldMat.uniforms.uHit.value = this.shieldHitTimer;

    this.crystal.rotation.y += dt * 0.8;
    this.crystal.rotation.x += dt * 0.22;
    this.innerGlow.scale.setScalar(1 + Math.sin(time * 3.0) * 0.08);
    this.orbitRing.rotation.z += dt * 0.6;
    this.outerRing.rotation.z -= dt * 0.4;

    for (let i = 0; i < this.portals.length; i += 2) {
      this.portals[i].rotation.z += dt * 0.5;
    }

    const arr = this.groundMat.uniforms.uPulses.value;
    for (let i = 0; i < 8; i++) arr[i].set(0, 0, 1, 0);

    let write = 0;
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.t += dt / p.life;
      if (p.t >= 1) {
        this.pulses.splice(i, 1);
        continue;
      }
      if (write < 8) {
        arr[write].set(p.x, p.z, p.t, p.strength);
        write++;
      }
    }
  }
}
