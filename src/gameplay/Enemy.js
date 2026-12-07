import * as THREE from 'three';
import { ENEMY_TYPES } from '../config.js';
import { buildEnemyModel } from './EnemyModels.js';

const SPIN = {
  scout: 1.5,
  brute: 0.8,
  boss: 0.35,
  phantom: 2.4,
};

const BASE_Y = {
  scout: 0.7,
  brute: 0.8,
  boss: 1.35,
  phantom: 0.85,
};

// 敌人模型池：同类型敌人复用整套 Mesh / Geometry / Material，
// 避免每波几十次 GPU 缓冲分配与销毁。
const MODEL_POOLS = new Map();

function acquireModel(type, color) {
  let pool = MODEL_POOLS.get(type);
  if (!pool) {
    pool = [];
    MODEL_POOLS.set(type, pool);
  }

  const model = pool.pop() || buildEnemyModel(type, color);
  model.group.visible = true;
  model.group.position.set(0, 0, 0);
  model.group.rotation.set(0, 0, 0);
  model.group.scale.set(1, 1, 1);

  for (const s of model.spinners) {
    s.node.rotation.set(0, 0, 0);
  }
  for (const mat of model.shaderMaterials) {
    mat.uniforms.uTime.value = 0;
    mat.uniforms.uHit.value = 0;
  }
  for (const mat of model.accents) {
    mat.emissiveIntensity = mat.userData.baseEmissive;
  }
  if (model.poisonHalo) {
    model.poisonHalo.visible = false;
    model.poisonHalo.scale.setScalar(1);
    model.poisonHalo.rotation.z = 0;
    model.poisonHalo.material.opacity = 0.85;
  }
  return model;
}

function releaseModel(type, model) {
  model.group.visible = false;
  let pool = MODEL_POOLS.get(type);
  if (!pool) {
    pool = [];
    MODEL_POOLS.set(type, pool);
  }
  // 限制池大小，避免极端情况下缓存过多不活跃模型
  if (pool.length < 24) pool.push(model);
}

export class Enemy {
  constructor(scene, type, wave, path, modifiers = {}) {
    const def = ENEMY_TYPES[type];
    this.scene = scene;
    this.type = type;
    this.def = def;
    this.path = path;
    this.pathIndex = 1;
    this.disposed = false;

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

    this.baseY = BASE_Y[type] ?? 0.7;
    this.slowResist = def.slowResist ?? 0;
    this.model = acquireModel(type, def.color);
    this.mesh = this.model.group;
    this.shaderMaterials = this.model.shaderMaterials;
    this.accents = this.model.accents;
    this.spinners = this.model.spinners;

    if (!this.model.poisonHalo) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(this.radius * 1.5, 0.045, 6, 24),
        new THREE.MeshBasicMaterial({
          color: 0x7bff5a, transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      halo.rotation.x = Math.PI / 2;
      halo.raycast = () => {};
      this.model.poisonHalo = halo;
      this.mesh.add(halo);
    }
    this.poisonHalo = this.model.poisonHalo;
    this.poisonHalo.position.y = -this.baseY + 0.12;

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
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.mesh);
    releaseModel(this.type, this.model);
    this.model = null;
  }
}
