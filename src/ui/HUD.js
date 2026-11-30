import {
  TOWER_TYPES, TOWER_ORDER, ABILITIES, ABILITY_ORDER, ENEMY_TYPES,
} from '../config.js';

export class HUD {
  constructor({ onSelect, onStartWave, onUpgrade, onSell, onCloseTower, onSettings, onAbility }) {
    this.onSelect = onSelect;
    this.onAbility = onAbility;

    this.goldEl = document.getElementById('gold');
    this.hpFill = document.getElementById('hpFill');
    this.hpText = document.getElementById('hpText');
    this.waveEl = document.getElementById('wave');
    this.killsEl = document.getElementById('kills');
    this.comboEl = document.getElementById('combo');
    this.comboStat = document.getElementById('comboStat');
    this.comboMulEl = document.getElementById('comboMul');
    this.comboBurst = document.getElementById('comboBurst');
    this.waveIntel = document.getElementById('waveIntel');
    this.wiWave = document.getElementById('wiWave');
    this.wiList = document.getElementById('wiList');
    this.wiTotal = document.getElementById('wiTotal');
    this.bestEl = document.getElementById('bestText');
    this.bannerEl = document.getElementById('banner');
    this.startBtn = document.getElementById('startWave');
    this.overlay = document.getElementById('overlay');
    this.ovTitle = document.getElementById('ovTitle');
    this.ovSub = document.getElementById('ovSub');
    this.towerbar = document.getElementById('towerbar');
    this.abilitybar = document.getElementById('abilitybar');
    this.settingsBtn = document.getElementById('settingsBtn');

    this.towerPanel = document.getElementById('towerPanel');
    this.tpName = document.getElementById('tpName');
    this.tpLevel = document.getElementById('tpLevel');
    this.tpStats = document.getElementById('tpStats');
    this.tpUpgrade = document.getElementById('tpUpgrade');
    this.tpSell = document.getElementById('tpSell');
    this.tpClose = document.getElementById('tpClose');

    this.cards = new Map();
    for (const type of TOWER_ORDER) {
      const def = TOWER_TYPES[type];
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="key">${def.key}</div>
        <div class="name">${def.name}</div>
        <div class="desc">${def.desc}</div>
        <div class="cost">${def.cost}</div>
      `;
      card.addEventListener('click', () => this.onSelect(type));
      this.towerbar.appendChild(card);
      this.cards.set(type, card);
    }

    // 战术技能栏
    this.abilityCards = new Map();
    for (const id of ABILITY_ORDER) {
      const def = ABILITIES[id];
      const card = document.createElement('div');
      card.className = 'ability-card';
      card.innerHTML = `
        <div class="ab-icon" style="color:#${def.color.toString(16).padStart(6, '0')}">${def.icon}</div>
        <div class="ab-body">
          <div class="ab-name">${def.name}</div>
          <div class="ab-desc">${def.desc}</div>
        </div>
        <div class="ab-key">${def.key}</div>
        <div class="ab-cd"></div>
      `;
      card.addEventListener('click', () => this.onAbility(id));
      this.abilitybar.appendChild(card);
      this.abilityCards.set(id, card);
    }

    this.startBtn.addEventListener('click', () => onStartWave());
    this.tpUpgrade.addEventListener('click', () => onUpgrade());
    this.tpSell.addEventListener('click', () => onSell());
    this.tpClose.addEventListener('click', () => onCloseTower());
    this.settingsBtn.addEventListener('click', () => onSettings());
    document.getElementById('restart').addEventListener('click', () => location.reload());

    this.bannerTimer = null;
    this.selected = null;
    this.gold = 0;
    this.currentTower = null;
    this.aiming = null;
  }

  // 更新技能冷却与瞄准态；cooldowns: { id: 剩余秒数 }
  setAbilities(cooldowns, aiming) {
    for (const [id, card] of this.abilityCards) {
      const left = cooldowns[id] || 0;
      const active = aiming === id;
      card.classList.toggle('cooling', left > 0);
      card.classList.toggle('aiming', active);
      card.querySelector('.ab-cd').textContent = left > 0 ? Math.ceil(left) + 's' : '';
    }
  }

  setGold(gold) {
    this.gold = gold;
    this.goldEl.textContent = gold;
    for (const [type, card] of this.cards) {
      card.classList.toggle('disabled', gold < TOWER_TYPES[type].cost);
    }
    if (this.currentTower) this.updateTowerPanel(this.currentTower);
  }

  setHp(hp, max) {
    const pct = (Math.max(0, hp) / max) * 100;
    this.hpFill.style.width = `${pct}%`;
    this.hpText.textContent = Math.max(0, Math.round(hp));
  }

  setWave(n, total) {
    this.waveEl.textContent = `${n} / ${total}`;
  }

  setKills(n) {
    this.killsEl.textContent = n;
  }

  // 连击：count 连击数，multiplier 金币倍率
  setCombo(count, multiplier) {
    this.comboEl.textContent = count;
    const active = count >= 2;
    this.comboStat.classList.toggle('active', active);
    this.comboMulEl.textContent = active ? ` ×${multiplier.toFixed(2)}` : '';
    if (active) {
      // 重新触发放大动画
      this.comboStat.classList.remove('bump');
      void this.comboStat.offsetWidth;
      this.comboStat.classList.add('bump');
    }
  }

  comboMilestone(text) {
    this.comboBurst.textContent = text;
    this.comboBurst.classList.remove('show');
    void this.comboBurst.offsetWidth;
    this.comboBurst.classList.add('show');
  }

  // 波次情报：info = inspectWave() 的结果，null 表示隐藏
  setWaveIntel(info) {
    if (!info) {
      this.waveIntel.classList.add('hidden');
      return;
    }
    this.waveIntel.classList.remove('hidden');
    this.wiWave.textContent = `#${info.wave}`;
    this.wiList.innerHTML = Object.entries(info.counts)
      .map(([type, count]) => {
        const def = ENEMY_TYPES[type];
        const color = `#${def.color.toString(16).padStart(6, '0')}`;
        const label = type === 'boss' ? '毁 灭 者' : def.name;
        return `<div class="wi-row${type === 'boss' ? ' boss' : ''}"><i style="background:${color};box-shadow:0 0 8px ${color}"></i><span>${label}</span><b>×${count}</b></div>`;
      })
      .join('');
    this.wiTotal.textContent = info.hasBoss
      ? `⚠ 含 Boss · 共 ${info.total} 个敌人`
      : `共 ${info.total} 个敌人`;
    this.wiTotal.classList.toggle('boss', info.hasBoss);
  }

  setBest(text) {
    this.bestEl.textContent = text;
  }

  select(type) {
    this.selected = this.selected === type ? null : type;
    for (const [t, card] of this.cards) {
      card.classList.toggle('selected', t === this.selected);
    }
    return this.selected;
  }

  clearSelection() {
    this.selected = null;
    for (const card of this.cards.values()) card.classList.remove('selected');
  }

  setStartButton(enabled, label) {
    this.startBtn.disabled = !enabled;
    this.startBtn.textContent = label;
  }

  showTowerPanel(tower, gold) {
    this.currentTower = tower;
    this.gold = gold;
    this.towerPanel.classList.remove('hidden');
    this.updateTowerPanel(tower);
  }

  updateTowerPanel(tower) {
    if (!tower) return;

    this.tpName.textContent = tower.def.name;
    this.tpLevel.textContent = `Lv.${tower.level}`;
    this.tpStats.innerHTML = tower.statLines().map((line) => `<div>${line}</div>`).join('');

    if (tower.level >= tower.maxLevel) {
      this.tpUpgrade.disabled = true;
      this.tpUpgrade.textContent = '已满级';
    } else {
      const cost = tower.upgradeCost();
      this.tpUpgrade.disabled = this.gold < cost;
      this.tpUpgrade.textContent = `升级 ◆${cost}`;
    }

    this.tpSell.textContent = `出售 ◆${tower.sellValue()}`;
    this.tpSell.disabled = false;
  }

  hideTowerPanel() {
    this.currentTower = null;
    this.towerPanel.classList.add('hidden');
  }

  banner(text, duration = 1600) {
    this.bannerEl.textContent = text;
    this.bannerEl.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.bannerEl.classList.remove('show');
    }, duration);
  }

  showOverlay(title, sub) {
    this.ovTitle.textContent = title;
    this.ovSub.textContent = sub;
    this.overlay.classList.remove('hidden');
  }
}
