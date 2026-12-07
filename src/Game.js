import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CELL, GRID_RADIUS, CORE_HP, TOWER_TYPES, TOWER_ORDER, DIFFICULTIES,
  ABILITIES, ABILITY_ORDER, COMBO, inspectWave,
} from './config.js';
import { blockedCells } from './maps.js';
import { Enemy } from './gameplay/Enemy.js';
import { Tower } from './gameplay/Tower.js';
import { Effects } from './gameplay/Effects.js';
import { WaveManager } from './gameplay/WaveManager.js';
import { HUD } from './ui/HUD.js';
import { sound } from './audio/Sound.js';
import { reopenMenu } from './settings.js';
import { getBest, recordBest, onCloudChange } from './net/vibehub.js';

export class Game {
  constructor({ scene, camera, renderer, world, settings, map }) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.world = world;
    this.settings = settings;
    this.map = map;
    this.totalWaves = settings.waves;
    this.diff = DIFFICULTIES[settings.difficulty] || DIFFICULTIES.normal;

    this.gold = this.diff.gold;
    this.coreHp = CORE_HP;
    this.kills = 0;
    this.combo = 0;                 // 连击数
    this.comboTimer = 0;            // 连击剩余窗口
    this.comboBest = 0;             // 本局最高连击
    this.state = 'build';           // build | wave | won | lost
    this.towers = new Map();        // "x,z" -> Tower
    this.towerList = [];            // 与 towers 同步的数组，避免每帧展开 Map
    this.amps = [];                 // 增幅塔缓存，光环只在建造/升级/出售时重算
    this.enemies = [];
    this.abilityHudTimer = 0;
    this.wasCooling = false;
    this.selectedType = 'laser';
    this.selectedTower = null;
    this.blocked = blockedCells(map);

    // 战术技能
    this.cooldowns = Object.fromEntries(ABILITY_ORDER.map((id) => [id, 0]));
    this.aiming = null;   // 正在瞄准的技能 id（轨道炮击）

    // 相机环绕（限制范围，保持俯视）
    this.controls = new OrbitControls(camera, renderer.domElement);
    this.controls.target.set(0, 0.5, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 11;
    this.controls.maxDistance = 30;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.25;

    // 鼠标拾取
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.intersect = new THREE.Vector3();
    this.pointerDown = { x: 0, y: 0 };

    this.effects = new Effects(scene);
    this.waves = new WaveManager(
      (type, wave) => this.spawnEnemy(type, wave),
      this.totalWaves
    );

    this.hud = new HUD({
      onSelect: (type) => this.selectType(type),
      onStartWave: () => this.startWave(),
      onUpgrade: () => this.upgradeSelected(),
      onSell: () => this.sellSelected(),
      onCloseTower: () => this.clearTowerSelection(),
      onSettings: () => reopenMenu(),
      onAbility: (id) => this.useAbility(id),
    });

    this.hud.setGold(this.gold);
    this.hud.setHp(this.coreHp, CORE_HP);
    this.hud.setWave(0, this.totalWaves);
    this.hud.setKills(0);
    this.hud.setCombo(0, 1);
    this.hud.select('laser');
    this.hud.setStartButton(true, '开始第 1 波');
    this.hud.setAbilities(this.cooldowns, this.aiming);
    this.hud.setWaveIntel(inspectWave(1, this.totalWaves));

    this.refreshBest();
    this.unsubscribeCloud = onCloudChange(() => this.refreshBest());

    this.world.setCoreHealth(1);
    this.bindEvents();
  }

  bindEvents() {
    const el = this.renderer.domElement;

    el.addEventListener('pointermove', (e) => this.onPointerMove(e));

    el.addEventListener('pointerdown', (e) => {
      this.pointerDown.x = e.clientX;
      this.pointerDown.y = e.clientY;
    });

    el.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDown.x;
      const dy = e.clientY - this.pointerDown.y;
      if (e.button === 0 && Math.hypot(dx, dy) < 6) this.onClick(e);
    });

    el.addEventListener('pointerleave', () => this.world.clearHover());

    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  onKey(e) {
    // 战术技能 Q/W/E
    const abilityIndex = ['KeyQ', 'KeyW', 'KeyE'].indexOf(e.code);
    if (abilityIndex >= 0 && ABILITY_ORDER[abilityIndex]) {
      this.useAbility(ABILITY_ORDER[abilityIndex]);
      return;
    }

    const index = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(e.code);
    if (index >= 0 && TOWER_ORDER[index]) {
      this.selectType(TOWER_ORDER[index]);
    } else if (e.code === 'Escape') {
      if (this.aiming) {
        this.aiming = null;
        this.hud.setAbilities(this.cooldowns, this.aiming);
      } else if (this.selectedTower) {
        this.clearTowerSelection();
      } else {
        this.hud.clearSelection();
        this.selectedType = null;
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.startWave();
    }
  }

  setNdc(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  pickCell(event) {
    this.setNdc(event);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.intersect)) {
      return null;
    }
    return {
      cx: Math.round(this.intersect.x / CELL),
      cz: Math.round(this.intersect.z / CELL),
    };
  }

  pickTower(event) {
    const groups = this.towerList.map((t) => t.group);
    if (groups.length === 0) return null;

    this.setNdc(event);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(groups, true);

    for (const hit of hits) {
      let obj = hit.object;
      while (obj) {
        if (obj.userData.tower) return obj.userData.tower;
        obj = obj.parent;
      }
    }
    return null;
  }

  inGrid(cx, cz) {
    return Math.abs(cx) <= GRID_RADIUS && Math.abs(cz) <= GRID_RADIUS;
  }

  isBuildable(cx, cz) {
    if (!this.inGrid(cx, cz)) return false;
    const key = `${cx},${cz}`;
    if (this.blocked.has(key)) return false;
    return !this.towers.has(key);
  }

  onPointerMove(e) {
    if (this.state === 'won' || this.state === 'lost') return;

    const cell = this.pickCell(e);
    if (!cell || !this.inGrid(cell.cx, cell.cz)) {
      this.world.clearHover();
      return;
    }
    this.world.setHover(cell.cx, cell.cz, this.isBuildable(cell.cx, cell.cz));
  }

  onClick(e) {
    if (this.state === 'won' || this.state === 'lost') return;

    // 瞄准模式：点地面释放轨道炮击
    if (this.aiming) {
      const cell = this.pickCell(e);
      if (!cell) return;
      this.castStrike(cell.cx * CELL, cell.cz * CELL);
      return;
    }

    const tower = this.pickTower(e);
    if (tower) {
      this.selectTower(tower);
      return;
    }

    this.clearTowerSelection();
    const cell = this.pickCell(e);
    if (!cell) return;
    this.placeAt(cell.cx, cell.cz);
  }

  placeAt(cx, cz) {
    if (this.state === 'won' || this.state === 'lost') return false;
    if (!this.inGrid(cx, cz)) return false;

    const key = `${cx},${cz}`;

    if (this.blocked.has(key)) {
      this.hud.banner('路径上不能建造', 1100);
      return false;
    }
    if (this.towers.has(key)) {
      this.hud.banner('该格子已有防御塔', 1100);
      return false;
    }
    if (!this.selectedType) {
      this.hud.banner('先选择一种防御塔', 1100);
      return false;
    }

    const def = TOWER_TYPES[this.selectedType];
    if (this.gold < def.cost) {
      this.hud.banner('金币不足', 1100);
      return false;
    }

    const tower = new Tower(this.scene, this.selectedType, cx, cz);
    this.towers.set(key, tower);
    this.towerList.push(tower);
    if (tower.type === 'amp') this.amps.push(tower);
    this.refreshAmpBuffs();
    this.gold -= def.cost;
    this.hud.setGold(this.gold);
    sound.play('build');

    const pos = new THREE.Vector3(cx * CELL, 0, cz * CELL);
    this.effects.ring(pos, def.color, 1.7, 0.45);
    this.world.addPulse(pos.x, pos.z, 0.85, 0.55);
    return true;
  }

  selectType(type) {
    this.clearTowerSelection();
    const selected = this.hud.select(type);
    this.selectedType = selected;
    if (selected) sound.play('select');
  }

  selectTower(tower) {
    if (!tower) return;
    if (this.selectedTower === tower) return;
    if (this.selectedTower) this.selectedTower.setSelected(false);
    this.selectedTower = tower;
    tower.setSelected(true);
    this.hud.clearSelection();
    this.selectedType = null;
    this.hud.showTowerPanel(tower, this.gold);
  }

  clearTowerSelection() {
    if (this.selectedTower) {
      this.selectedTower.setSelected(false);
      this.selectedTower = null;
    }
    this.hud.hideTowerPanel();
  }

  upgradeSelected() {
    const tower = this.selectedTower;
    if (!tower) return;
    if (tower.level >= tower.maxLevel) {
      this.hud.banner('已经满级', 1000);
      return;
    }

    const cost = tower.upgradeCost();
    if (this.gold < cost) {
      this.hud.banner('金币不足', 1100);
      return;
    }

    this.gold -= cost;
    tower.upgrade(cost);
    this.refreshAmpBuffs();
    this.hud.setGold(this.gold);
    this.hud.updateTowerPanel(tower);
    sound.play('upgrade');
    this.effects.ring(tower.group.position, tower.def.color, 1.5, 0.4);
    this.world.addPulse(tower.group.position.x, tower.group.position.z, 0.8, 0.5);
  }

  sellSelected() {
    const tower = this.selectedTower;
    if (!tower) return;

    const key = `${tower.cellX},${tower.cellZ}`;
    const refund = tower.sellValue();
    const pos = tower.group.position.clone();

    this.towers.delete(key);
    const ti = this.towerList.indexOf(tower);
    if (ti >= 0) this.towerList.splice(ti, 1);
    const ai = this.amps.indexOf(tower);
    if (ai >= 0) this.amps.splice(ai, 1);
    tower.dispose();
    this.refreshAmpBuffs();
    this.clearTowerSelection();

    this.gold += refund;
    this.hud.setGold(this.gold);
    sound.play('sell');
    this.effects.explosion(pos, 0xffd76a, 1.6, 0.4);
    this.world.addPulse(pos.x, pos.z, 0.7, 0.4);
    this.hud.banner(`出售 +${refund} 金币`, 1000);
  }

  // 增幅光环只随塔的布局/等级变化，没必要每帧重算。
  refreshAmpBuffs() {
    const towers = this.towerList;
    for (const tower of towers) tower.buff = 1;

    for (const amp of this.amps) {
      const ax = amp.group.position.x;
      const az = amp.group.position.z;
      const rangeSq = amp.range * amp.range;
      const amount = amp.buffAmount();
      for (const tower of towers) {
        if (tower === amp) continue;
        const dx = tower.group.position.x - ax;
        const dz = tower.group.position.z - az;
        if (dx * dx + dz * dz <= rangeSq) tower.buff += amount;
      }
    }

    for (const tower of towers) {
      tower.buff = 1 + Math.min(0.75, tower.buff - 1);
    }
  }

  // ============ 战术技能 ============
  useAbility(id) {
    if (this.state === 'won' || this.state === 'lost') return;
    const def = ABILITIES[id];
    if (!def) return;

    if ((this.cooldowns[id] || 0) > 0) {
      this.hud.banner(`${def.name} 冷却中`, 800);
      return;
    }

    // 点击选点型技能：进入瞄准态，等待玩家点地面
    if (def.targeted) {
      this.aiming = this.aiming === id ? null : id;
      this.hud.setAbilities(this.cooldowns, this.aiming);
      if (this.aiming) this.hud.banner('点击地面选择轰炸位置', 1400);
      return;
    }

    if (id === 'emp') this.castEmp(def);
    else if (id === 'repair') this.castRepair(def);
  }

  castEmp(def) {
    sound.play('emp');
    const now = this.elapsed || 0;
    for (const e of this.enemies) {
      if (e.alive) e.stun(now, 3);
    }
    this.effects.ring(new THREE.Vector3(0, 0, 0), def.color, 24, 0.9);
    this.world.addPulse(0, 0, 2.2, 1.2);
    this.cooldowns.emp = def.cooldown;
    this.hud.setAbilities(this.cooldowns, this.aiming);
    this.hud.banner('EMP · 全场瘫痪', 1300);
  }

  castStrike(x, z) {
    const def = ABILITIES.strike;
    const pos = new THREE.Vector3(x, 0, z);
    this.aiming = null;

    sound.play('strike');
    this.effects.beam(
      new THREE.Vector3(x, 26, z), pos.clone().setY(0.5), def.color, 0.35, 0.14
    );
    this.effects.explosion(pos.clone().setY(0.6), def.color, def.radius * 1.3, 0.6);
    this.effects.ring(pos, def.color, def.radius, 0.5);
    this.world.addPulse(x, z, 1.8, 0.8);

    let hitCount = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const dx = e.mesh.position.x - x;
      const dz = e.mesh.position.z - z;
      if (dx * dx + dz * dz <= def.radius * def.radius) {
        if (e.damage(def.damage)) {
          this.onKill(e);
          this.effects.explosion(e.mesh.position, e.def.color, 1.8, 0.45);
          e.dispose();
          this.enemies.splice(i, 1);
        }
        hitCount++;
      }
    }

    this.cooldowns.strike = def.cooldown;
    this.hud.setAbilities(this.cooldowns, this.aiming);
    this.hud.banner(hitCount ? `轨道炮击 · 命中 ${hitCount}` : '轨道炮击', 1200);
  }

  castRepair(def) {
    if (this.coreHp >= CORE_HP) {
      this.hud.banner('核心耐久已满', 900);
      return;
    }
    sound.play('repair');
    const before = this.coreHp;
    this.coreHp = Math.min(CORE_HP, this.coreHp + def.heal);
    const gained = Math.round(this.coreHp - before);

    this.hud.setHp(this.coreHp, CORE_HP);
    this.world.setCoreHealth(this.coreHp / CORE_HP);
    this.effects.ring(new THREE.Vector3(0, 0, 0), def.color, 6, 0.7);
    this.world.addPulse(0, 0, 1.2, 0.7);
    this.cooldowns.repair = def.cooldown;
    this.hud.setAbilities(this.cooldowns, this.aiming);
    this.hud.banner(`核心修复 +${gained}`, 1200);
  }

  startWave() {
    if (this.state !== 'build') return;
    if (this.waves.wave >= this.totalWaves) return;

    this.state = 'wave';
    const n = this.waves.startNext();
    sound.play('wave');
    this.hud.setWave(n, this.totalWaves);
    this.hud.setWaveIntel(null);
    this.hud.setStartButton(false, `第 ${n} 波进行中…`);
    this.hud.banner(`第 ${n} 波 来袭`, 1500);
    this.world.addPulse(0, 0, 1.2, 1.0);
  }

  spawnEnemy(type, wave) {
    const paths = this.world.paths;
    const path = paths[Math.floor(Math.random() * paths.length)];

    const enemy = new Enemy(this.scene, type, wave, path, {
      hpMul: this.diff.hp,
      speedMul: this.diff.speed * (this.map.speed ?? 1),
    });
    // 毒素持续伤害造成的击杀也要结算金币与连击
    enemy.killCredit = (e) => this.onKill(e);
    this.enemies.push(enemy);

    if (type === 'boss') {
      sound.play('boss');
      this.hud.banner('毁 灭 者 来 袭', 2000);
    }
  }

  onKill(enemy) {
    this.kills += 1;

    // 连击：窗口内连续击杀提升金币倍率
    this.combo += 1;
    this.comboTimer = COMBO.window;
    const multiplier = this.comboMultiplier();
    const reward = Math.round(enemy.reward * multiplier);
    this.gold += reward;

    this.hud.setKills(this.kills);
    this.hud.setGold(this.gold);
    this.hud.setCombo(this.combo, multiplier);
    sound.play('kill');

    if (COMBO.milestones.includes(this.combo)) {
      this.comboBest = Math.max(this.comboBest, this.combo);
      sound.play('combo');
      this.hud.comboMilestone(`${this.combo} 连击 · 金币 ×${multiplier.toFixed(2)}`);
      this.effects.ring(enemy.mesh.position, 0xffd76a, 3.2, 0.5);
    }
  }

  comboMultiplier() {
    return Math.min(COMBO.maxMultiplier, 1 + Math.max(0, this.combo - 1) * COMBO.step);
  }

  resetCombo() {
    if (this.combo > this.comboBest) this.comboBest = this.combo;
    this.combo = 0;
    this.comboTimer = 0;
    this.hud.setCombo(0, 1);
  }

  update(dt, time) {
    this.controls.update();
    this.elapsed = time;

    // 战术技能冷却：HUD 最多 10 次/秒刷新，避免每帧写 DOM
    let cooling = false;
    for (const id of ABILITY_ORDER) {
      if (this.cooldowns[id] > 0) {
        this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt);
        cooling = true;
      }
    }
    this.abilityHudTimer -= dt;
    if ((cooling || this.wasCooling) && (this.abilityHudTimer <= 0 || (!cooling && this.wasCooling))) {
      this.hud.setAbilities(this.cooldowns, this.aiming);
      this.abilityHudTimer = 0.1;
    }
    this.wasCooling = cooling;

    // 连击窗口：超时归零
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.resetCombo();
    }

    if (this.state === 'won' || this.state === 'lost') {
      this.effects.update(dt, time);
      return;
    }

    this.waves.update(dt);

    // ---- 敌人沿路径移动与漏怪 ----
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const result = enemy.update(dt, time);

      if (result === 'leak') {
        sound.play('leak');
        this.coreHp -= enemy.coreDamage;
        this.world.shieldHit();
        this.world.addPulse(0, 0, 1.4, 0.9);
        this.effects.explosion(new THREE.Vector3(0, 1.1, 0), 0xff5a5a, 3.2, 0.5);

        enemy.dispose();
        this.enemies.splice(i, 1);

        this.hud.setHp(this.coreHp, CORE_HP);
        this.world.setCoreHealth(this.coreHp / CORE_HP);

        if (this.coreHp <= 0) {
          this.lose();
          return;
        }
      }
    }

    // ---- 防御塔开火（增幅光环已在布局变化时重算）----
    const towers = this.towerList;
    for (const tower of towers) {
      tower.update(
        dt, time, this.enemies, this.effects,
        (e) => this.onKill(e),
        (type) => sound.play('fire', type)
      );
    }

    // ---- 清理本帧死亡的敌人 ----
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.alive) continue;

      this.effects.explosion(
        enemy.mesh.position,
        enemy.def.color,
        enemy.type === 'boss' ? 4.5 : 1.8,
        0.45
      );
      this.world.addPulse(enemy.mesh.position.x, enemy.mesh.position.z, 0.6, 0.45);

      // 中毒死亡：把毒素扩散给附近敌人
      if (enemy.poisonSpread > 0 && enemy.poisonDps > 0) {
        const spreadDps = enemy.poisonDps * 0.7;
        const spreadTime = TOWER_TYPES.toxin.poisonTime;
        const spreadMax = TOWER_TYPES.toxin.maxPoison;
        let spreadCount = 0;
        for (const other of this.enemies) {
          if (other === enemy || !other.alive) continue;
          const sdx = other.mesh.position.x - enemy.mesh.position.x;
          const sdz = other.mesh.position.z - enemy.mesh.position.z;
          if (sdx * sdx + sdz * sdz <= enemy.poisonSpread * enemy.poisonSpread) {
            other.applyPoison(this.elapsed || 0, spreadDps, spreadTime, spreadMax);
            spreadCount += 1;
          }
        }
        this.effects.ring(enemy.mesh.position, TOWER_TYPES.toxin.color, enemy.poisonSpread, 0.45);
        if (spreadCount > 0) sound.play('toxin');
      }

      enemy.dispose();
      this.enemies.splice(i, 1);
    }

    this.effects.update(dt, time);

    // ---- 波次结束判定 ----
    if (
      this.state === 'wave' &&
      this.waves.active &&
      this.waves.queue.length === 0 &&
      this.enemies.length === 0
    ) {
      this.waves.stop();

      if (this.waves.wave >= this.totalWaves) {
        this.win();
      } else {
        this.state = 'build';
        this.resetCombo();
        sound.play('waveClear');
        this.hud.banner(`第 ${this.waves.wave} 波清除`, 1400);
        this.hud.setStartButton(true, `开始第 ${this.waves.wave + 1} 波`);
        this.hud.setWaveIntel(inspectWave(this.waves.wave + 1, this.totalWaves));
      }
    }
  }

  refreshBest() {
    const best = getBest(this.map.id, this.settings.difficulty, this.totalWaves);
    this.hud.setBest(best ? `${best.waves} / ${best.totalWaves}` : '—');
  }

  win() {
    this.state = 'won';
    sound.play('win');
    this.hud.setStartButton(false, '全部波次清除');
    this.hud.setWaveIntel(null);
    this.hud.showOverlay(
      '守 住 了',
      `全部 ${this.totalWaves} 波清除 · 击杀 ${this.kills} · 最高连击 ${this.comboBest} · 剩余金币 ${this.gold}`
    );

    recordBest({
      map: this.map.id,
      difficulty: this.settings.difficulty,
      totalWaves: this.totalWaves,
      waves: this.totalWaves,
      kills: this.kills,
      coreHp: Math.max(0, this.coreHp),
    }).then(() => this.refreshBest());
  }

  lose() {
    this.state = 'lost';
    sound.play('lose');
    this.waves.stop();
    this.hud.setStartButton(false, '核心已陷落');
    this.hud.setWaveIntel(null);
    this.hud.showOverlay(
      '核 心 陷 落',
      `坚持到第 ${this.waves.wave} 波 · 击杀 ${this.kills} · 最高连击 ${this.comboBest}`
    );

    recordBest({
      map: this.map.id,
      difficulty: this.settings.difficulty,
      totalWaves: this.totalWaves,
      waves: Math.max(0, this.waves.wave - 1),
      kills: this.kills,
      coreHp: 0,
    }).then(() => this.refreshBest());
  }
}
