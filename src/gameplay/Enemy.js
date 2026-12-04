import * as THREE from 'three';
import { ENEMY_TYPES } from '../config.js';
import { buildEnemyModel } from './EnemyModels.js';

const SPIN = {
  scout: 1.5,
  brute: 0.8,
  boss: 0.35,
  phantom: 2.4,
};

export class Enemy {
  constructor(scene, type, wave, path, modifiers = {}) {
    const def = ENEMY_TYPES[type];
    this.scene = scene;
    this.type = type;
    this.def = def;
    this.path = path;
    this.pathIndex = 1;

    this.hpMul = 1 + (wave - 1) * 0.18;
    this.maxHp = def.hp * this.hpMul * (modifiers.hpMul ?? 1);
    this.hp = this.maxHp;
    this.speedVar = 0.92 + Math.random() * 0.16;
    this.speed =
      def.speed *
      (1 + (wave - 1) * 0.015) *
      (modifiers.speedMul ?? 1) *
      this.speedVar;
    this.reward = def.reward;
    this.coreDamage = def.damage;
    this.radius = def.radius;

    const model = buildEnemyModel(type, def.color);
    this.mesh = model.group;
    this.shaderMaterials = model.shaderMaterials;
    this.accents = model.accents;
    this.spinners = model.spinners;

    this.baseY =
      type === 'boss' ? 1.35 : type === 'brute' ? 0.8 : type === 'phantom' ? 0.85 : 0.7;
    this.slowResist = def.slowResist ?? 0;
    this.mesh.position.copy(path[0]);
    this.mesh.position.y = this.baseY;
    this.scene.add(this.mesh);

    this.alive = true;
    this.slowUntil = 0;
    this.slowFactor = 1;
    this.stunUntil = 0;       // EMP 瘫痪：完全停止移动，无视减速抗性
    this.poisonDps = 0;       // 中毒每层的每秒伤害
    this.poisonUntil = 0;     // 中毒持续时间截止
    this.poisonStacks = 0;    // 中毒层数
    this.poisonSpread = 0;    // 死亡时扩散半径（毒雾塔施加）
    this.hit = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.killCredit = null;   // 毒素击杀的击杀归属回调

    // 中毒视觉：绿色光环
    this.poisonHalo = new THREE.Mesh(
      new THREE.TorusGeometry(this.radius * 1.5, 0.045, 6, 24),
      new THREE.MeshBasicMaterial({
        color: 0x7bff5a, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    this.poisonHalo.rotation.x = Math.PI / 2;
    this.poisonHalo.position.y = -this.baseY + 0.12;
    this.poisonHalo.visible = false;
    this.poisonHalo.raycast = () => {};
    this.mesh.add(this.poisonHalo);
  }

  /** 沿路径点前进；走完最后一点返回 'leak' */
  update(dt, time) {
    if (!this.alive) return 'none';

    // 中毒持续伤害（与瘫痪/移动无关，独立结算）
    if (this.poisonStacks > 0 && time < this.poisonUntil) {
      this.hp -= this.poisonDps * this.poisonStacks * dt;
      this.hit = Math.max(this.hit, 0.18);
      if (this.hp <= 0) {
        this.alive = false;
        if (this.killCredit) this.killCredit(this);
      }
      this.poisonHalo.rotation.z += dt * 3;
      this.poisonHalo.material.opacity = 0.55 + Math.sin(time * 12) * 0.25;
    } else if (this.poisonStacks > 0) {
      // 到期清除
      this.poisonStacks = 0;
      this.poisonDps = 0;
      this.poisonHalo.visible = false;
    }

    if (!this.alive) return 'none';

    const p = this.mesh.position;
    const target = this.path[Math.min(this.pathIndex, this.path.length - 1)];
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const dist = Math.hypot(dx, dz);

    // 瘫痪优先级最高：期间完全静止
    if (time < this.stunUntil) {
      const p = this.mesh.position;
      p.y = this.baseY + Math.sin(time * 9 + this.phase) * 0.05;
      for (const mat of this.shaderMaterials) {
        mat.uniforms.uTime.value = time;
        mat.uniforms.uHit.value = 0.55;
      }
      return 'none';
    }

    const speedMul = time < this.slowUntil ? this.slowFactor : 1;
    const step = this.speed * speedMul * dt;

    if (dist <= step) {
      p.x = target.x;
      p.z = target.z;
      this.pathIndex += 1;
      if (this.pathIndex >= this.path.length) {
        return 'leak';
      }
    } else {
      p.x += (dx / dist) * step;
      p.z += (dz / dist) * step;
    }

    p.y = this.baseY + Math.sin(time * 4.0 + this.phase) * 0.12;

    this.mesh.rotation.y += dt * SPIN[this.type];
    this.mesh.rotation.x = Math.sin(time * 1.2 + this.phase) * 0.12;

    for (const s of this.spinners) {
      s.node.rotation[s.axis] += dt * s.speed;
    }

    this.hit = Math.max(0, this.hit - dt * 5.0);
    for (const mat of this.shaderMaterials) {
      mat.uniforms.uHit.value = this.hit;
      mat.uniforms.uTime.value = time;
    }
    for (const mat of this.accents) {
      mat.emissiveIntensity = mat.userData.baseEmissive * (1 + this.hit * 2.2);
    }

    return 'none';
  }

  damage(amount) {
    if (!this.alive) return false;
    this.hp -= amount;
    this.hit = Math.max(this.hit, Math.min(1, amount * 0.25));
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  applySlow(time, factor, duration) {
    // 减速抗性：把减速强度往 1（无减速）方向拉近
    const effective = 1 - (1 - factor) * (1 - this.slowResist);
    this.slowUntil = Math.max(this.slowUntil, time + duration);
    this.slowFactor = Math.min(this.slowFactor, effective);
  }

  stun(time, duration) {
    this.stunUntil = Math.max(this.stunUntil, time + duration);
  }

  // 施加中毒：重复命中叠加层数（上限 max），刷新持续时间
  applyPoison(time, dps, duration, max, spread = 0) {
    this.poisonDps = Math.max(this.poisonDps, dps);
    this.poisonUntil = Math.max(this.poisonUntil, time + duration);
    this.poisonStacks = Math.min(max, this.poisonStacks + 1);
    this.poisonSpread = Math.max(this.poisonSpread, spread);
    this.poisonHalo.visible = true;
    this.poisonHalo.scale.setScalar(1 + (this.poisonStacks - 1) * 0.22);
  }

  dispose() {
    this.scene.remove(this.mesh);
    const geometries = new Set();
    const materials = new Set();
    this.mesh.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.geometry) geometries.add(obj.geometry);
      if (Array.isArray(obj.material)) obj.material.forEach((m) => materials.add(m));
      else if (obj.material) materials.add(obj.material);
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }
}
