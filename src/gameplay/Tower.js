import * as THREE from 'three';
import { createBeamMaterial } from '../shaders/beam.js';
import { TOWER_TYPES, CELL } from '../config.js';

const UP = new THREE.Vector3(0, 1, 0);
const TMP_FROM = new THREE.Vector3();
const TMP_DIR = new THREE.Vector3();
const TMP_NORM = new THREE.Vector3();

// 防御塔的几何体与静态材质按类型共享，只有会随等级/选中态变化的材质按实例创建。
const GEO_CACHE = new Map();
function cachedGeo(key, make) {
  let geo = GEO_CACHE.get(key);
  if (!geo) {
    geo = make();
    GEO_CACHE.set(key, geo);
  }
  return geo;
}
function ringGeo(range) {
  const key = `range:${range.toFixed(2)}`;
  return cachedGeo(key, () => new THREE.RingGeometry(range - 0.05, range, 72));
}

const SHARED_BASE_MAT = new THREE.MeshStandardMaterial({
  color: 0x1a1b38,
  emissive: 0x120e26,
  emissiveIntensity: 0.6,
  metalness: 0.8,
  roughness: 0.28,
});
const SHARED_PLINTH_MAT = new THREE.MeshBasicMaterial({
  color: 0xffc887,
  transparent: true,
  opacity: 0.55,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

export class Tower {
  constructor(scene, type, cellX, cellZ) {
    this.scene = scene;
    this.type = type;
    this.def = TOWER_TYPES[type];
    this.cellX = cellX;
    this.cellZ = cellZ;
    this.level = 1;
    this.invested = this.def.cost;
    this.cooldown = 0;
    this.buff = 1;
    this.muzzleHeight = 1.05;
    this.firing = false;

    this.group = new THREE.Group();
    this.group.position.set(cellX * CELL, 0, cellZ * CELL);
    scene.add(this.group);

    this.baseMat = SHARED_BASE_MAT;
    this.accentMat = new THREE.MeshStandardMaterial({
      color: this.def.color,
      emissive: this.def.color,
      emissiveIntensity: 2.6,
      metalness: 0.35,
      roughness: 0.22,
    });
    this._hits = [];
    this._hitSet = new Set();
    this._arcFrom = new THREE.Vector3();

    const base = new THREE.Mesh(
      cachedGeo('base', () => new THREE.CylinderGeometry(0.72, 0.88, 0.38, 6)),
      this.baseMat
    );
    base.position.y = 0.19;
    this.group.add(base);

    // 统一的金色底座刻线，呼应“星轨仪”视觉语言
    const plinth = new THREE.Mesh(
      cachedGeo('plinth', () => new THREE.TorusGeometry(0.79, 0.018, 6, 40)),
      SHARED_PLINTH_MAT
    );
    plinth.rotation.x = Math.PI / 2;
    plinth.position.y = 0.37;
    this.group.add(plinth);

    const column = new THREE.Mesh(
      cachedGeo('column', () => new THREE.CylinderGeometry(0.28, 0.36, 0.6, 8)),
      this.baseMat
    );
    column.position.y = 0.66;
    this.group.add(column);

    this.head = this.buildHead(type);
    this.head.position.y = 1.05;
    this.group.add(this.head);

    // 攻击范围提示环（不参与拾取，避免点到大圆环）
    this.rangeRing = new THREE.Mesh(
      ringGeo(this.range),
      new THREE.MeshBasicMaterial({
        color: this.def.color,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.03;
    this.rangeRing.raycast = () => {};
    this.group.add(this.rangeRing);

    // 激光塔的持续光束
    this.beam = null;
    if (type === 'laser') {
      this.beamMat = createBeamMaterial(this.def.color);
      this.beam = new THREE.Mesh(
        cachedGeo('laserBeam', () => new THREE.CylinderGeometry(0.065, 0.065, 1, 8, 1, true)),
        this.beamMat
      );
      this.beam.visible = false;
      this.beam.raycast = () => {};
      scene.add(this.beam);
    }

    this.group.traverse((obj) => {
      obj.userData.tower = this;
    });
  }

  buildHead(type) {
    if (type === 'laser') {
      return new THREE.Mesh(
        cachedGeo('head:laser', () => new THREE.OctahedronGeometry(0.34, 0)),
        this.accentMat
      );
    }
    if (type === 'frost') {
      return new THREE.Mesh(
        cachedGeo('head:frost', () => new THREE.ConeGeometry(0.32, 0.58, 6)),
        this.accentMat
      );
    }
    if (type === 'arc') {
      const head = new THREE.Mesh(
        cachedGeo('head:arc', () => new THREE.OctahedronGeometry(0.3, 1)),
        this.accentMat
      );
      const halo = new THREE.Mesh(
        cachedGeo('halo:arc', () => new THREE.TorusGeometry(0.46, 0.025, 5, 24)),
        this.accentMat
      );
      halo.rotation.x = Math.PI / 2.4;
      head.add(halo);
      return head;
    }
    if (type === 'toxin') {
      const head = new THREE.Mesh(
        cachedGeo('head:toxin', () => new THREE.IcosahedronGeometry(0.32, 0)),
        this.accentMat
      );
      const halo = new THREE.Mesh(
        cachedGeo('halo:toxin', () => new THREE.TorusGeometry(0.44, 0.035, 5, 24)),
        this.accentMat
      );
      halo.rotation.x = Math.PI / 2.2;
      head.add(halo);
      return head;
    }
    if (type === 'amp') {
      const head = new THREE.Mesh(
        cachedGeo('head:amp', () => new THREE.TorusKnotGeometry(0.2, 0.06, 48, 6)),
        this.accentMat
      );
      const halo = new THREE.Mesh(
        cachedGeo('halo:amp', () => new THREE.TorusGeometry(0.5, 0.02, 5, 32)),
        this.accentMat
      );
      halo.rotation.x = Math.PI / 2;
      head.add(halo);
      return head;
    }
    const head = new THREE.Mesh(
      cachedGeo('head:pulse', () => new THREE.TorusGeometry(0.3, 0.1, 8, 22)),
      this.accentMat
    );
    head.rotation.x = Math.PI / 2;
    return head;
  }

  get range() {
    return this.def.range + (this.level - 1) * 0.4;
  }

  get damageScale() {
    return 1 + (this.level - 1) * 0.35;
  }

  get maxLevel() {
    return 3;
  }

  upgradeCost() {
    return Math.round(this.def.cost * (this.level === 1 ? 0.9 : 1.5));
  }

  sellValue() {
    return Math.round(this.invested * 0.7);
  }

  buffAmount() {
    if (this.type !== 'amp') return 0;
    return this.def.buff + (this.level - 1) * 0.05;
  }

  upgrade(cost) {
    this.level += 1;
    this.invested += cost;
    this.head.scale.setScalar(1 + (this.level - 1) * 0.16);
    this.accentMat.emissiveIntensity = 2.6 + (this.level - 1) * 0.9;

    this.rangeRing.geometry = ringGeo(this.range);
  }

  setSelected(selected) {
    this.rangeRing.material.opacity = selected ? 0.26 : 0.09;
  }

  findTarget(enemies) {
    let best = null;
    let bestCoreDistSq = Infinity;
    const px = this.group.position.x;
    const pz = this.group.position.z;
    const rangeSq = this.range * this.range;

    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.mesh.position.x - px;
      const dz = e.mesh.position.z - pz;
      if (dx * dx + dz * dz > rangeSq) continue;
      const coreDistSq = e.mesh.position.x * e.mesh.position.x + e.mesh.position.z * e.mesh.position.z;
      if (coreDistSq < bestCoreDistSq) {
        bestCoreDistSq = coreDistSq;
        best = e;
      }
    }
    return best;
  }

  collectHits(enemies) {
    const out = this._hits;
    out.length = 0;
    const px = this.group.position.x;
    const pz = this.group.position.z;
    const rangeSq = this.range * this.range;

    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.mesh.position.x - px;
      const dz = e.mesh.position.z - pz;
      if (dx * dx + dz * dz <= rangeSq) out.push(e);
    }
    return out;
  }

  update(dt, time, enemies, effects, onKill, onFire = () => {}) {
    this.cooldown -= dt;

    if (this.type === 'amp') {
      this.head.rotation.y += dt * 0.8;
      this.head.rotation.z += dt * 0.35;
      if (this.head.children[0]) this.head.children[0].rotation.z += dt * 1.4;
      return;
    }

    if (this.type === 'laser') {
      const target = this.findTarget(enemies);
      if (target) {
        if (!this.firing) onFire('laser'); // 光束开启瞬间触发一次
        this.firing = true;
        target.damage(this.def.dps * this.damageScale * this.buff * dt);
        if (!target.alive) onKill(target);
        this.drawBeam(target.mesh.position);
      } else {
        this.firing = false;
        if (this.beam) this.beam.visible = false;
      }
      if (this.beam) this.beamMat.uniforms.uTime.value = time;
      return;
    }

    if (this.cooldown > 0) return;
    this.cooldown = this.def.interval;

    const hits = this.collectHits(enemies);

    if (this.type === 'arc') {
      if (this.fireArc(enemies, effects, onKill)) onFire('arc');
      return;
    }

    if (hits.length === 0) return;
    onFire(this.type);

    if (this.type === 'toxin') {
      for (const e of hits) {
        e.applyPoison(
          time, this.def.poisonDps * this.damageScale * this.buff,
          this.def.poisonTime, this.def.maxPoison, this.def.spreadRadius
        );
        e.damage(this.def.damage * this.damageScale * this.buff);
        if (!e.alive) onKill(e);
      }
      effects.ring(this.group.position, this.def.color, this.range, 0.7);
    } else if (this.type === 'frost') {
      for (const e of hits) {
        e.applySlow(time, this.def.slowFactor, this.def.slowTime);
        e.damage(this.def.damage * this.damageScale * this.buff);
        if (!e.alive) onKill(e);
      }
      effects.ring(this.group.position, this.def.color, this.range, 0.6);
    } else {
      for (const e of hits) {
        e.damage(this.def.damage * this.damageScale * this.buff);
        if (!e.alive) onKill(e);
        effects.explosion(e.mesh.position, this.def.color, 1.1, 0.32);
      }
      effects.ring(this.group.position, this.def.color, this.range, 0.45);
    }

    this.head.rotation.y += 0.8;
  }

  fireArc(enemies, effects, onKill) {
    let current = this.findTarget(enemies);
    if (!current) return false;

    const hit = this._hitSet;
    hit.clear();
    let damage = this.def.damage * this.damageScale * this.buff;
    const from = this._arcFrom;
    from.set(this.group.position.x, this.muzzleHeight, this.group.position.z);

    for (let i = 0; i < this.def.chains; i++) {
      if (!current || hit.has(current)) break;
      hit.add(current);

      effects.beam(from, current.mesh.position, this.def.color, 0.16, 0.05);
      current.damage(damage);
      if (!current.alive) onKill(current);
      effects.explosion(current.mesh.position, this.def.color, 0.8, 0.2);

      from.copy(current.mesh.position);
      damage *= this.def.falloff;
      current = this.findChainTarget(current, enemies, hit);
    }

    this.head.rotation.y += 1.2;
    return true;
  }

  findChainTarget(fromEnemy, enemies, hitSet) {
    let best = null;
    let bestDistSq = this.def.chainRange * this.def.chainRange;
    const fx = fromEnemy.mesh.position.x;
    const fz = fromEnemy.mesh.position.z;

    for (const e of enemies) {
      if (!e.alive || hitSet.has(e)) continue;
      const dx = e.mesh.position.x - fx;
      const dz = e.mesh.position.z - fz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    }
    return best;
  }

  drawBeam(targetPos) {
    TMP_FROM.copy(this.group.position);
    TMP_FROM.y = this.muzzleHeight;

    TMP_DIR.subVectors(targetPos, TMP_FROM);
    const len = TMP_DIR.length();
    if (len < 0.001) return;

    TMP_NORM.copy(TMP_DIR).divideScalar(len);
    this.beam.position.copy(TMP_FROM).addScaledVector(TMP_DIR, 0.5);
    this.beam.quaternion.setFromUnitVectors(UP, TMP_NORM);
    this.beam.scale.set(1, len, 1);
    this.beam.visible = true;
    this.beamMat.uniforms.uOpacity.value = 0.85 + Math.random() * 0.3;
  }

  statLines() {
    const lines = [];
    const dmg = (v) => (v * this.damageScale * this.buff).toFixed(1);

    if (this.type === 'laser') {
      lines.push(`DPS  ${dmg(this.def.dps)}`);
    } else if (this.type === 'frost') {
      lines.push(`伤害  ${dmg(this.def.damage)} / ${this.def.interval}s`);
      lines.push(`减速  ${Math.round((1 - this.def.slowFactor) * 100)}%`);
    } else if (this.type === 'pulse') {
      lines.push(`伤害  ${dmg(this.def.damage)} / ${this.def.interval}s`);
    } else if (this.type === 'arc') {
      lines.push(`伤害  ${dmg(this.def.damage)} × ${this.def.chains} 链`);
    } else if (this.type === 'toxin') {
      lines.push(`毒伤  ${dmg(this.def.poisonDps)}/s ×${this.def.maxPoison} 层`);
      lines.push(`持续  ${this.def.poisonTime}s · 死亡扩散`);
    } else if (this.type === 'amp') {
      lines.push(`光环  +${Math.round(this.buffAmount() * 100)}% 伤害`);
      lines.push('自身不攻击');
    }

    lines.push(`射程  ${this.range.toFixed(1)}`);
    if (this.buff > 1.001) lines.push(`增幅  ×${this.buff.toFixed(2)}`);
    return lines;
  }

  dispose() {
    this.scene.remove(this.group);
    if (this.beam) {
      this.scene.remove(this.beam);
      this.beamMat.dispose();
    }
    // 几何体与静态材质是全局共享的，只释放每个塔独有的动态材质。
    this.accentMat.dispose();
    this.rangeRing.material.dispose();
  }
}
