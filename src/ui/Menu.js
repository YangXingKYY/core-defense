import { MAPS, MAP_ORDER } from '../maps.js';
import { DIFFICULTIES } from '../config.js';
import { sound } from '../audio/Sound.js';

const WAVE_OPTIONS = [5, 10, 15, 20];

export class Menu {
  constructor({ settings, onStart }) {
    this.settings = { ...settings };
    this.onStart = onStart;

    document.getElementById('menu').classList.remove('hidden');
    this.mapList = document.getElementById('mapList');
    this.waveList = document.getElementById('waveList');
    this.diffList = document.getElementById('diffList');

    this.buildMaps();
    this.buildWaves();
    this.buildDifficulties();
    this.refresh();

    document.getElementById('menuStart').addEventListener('click', () => {
      sound.unlock();
      sound.play('build');
      this.onStart(this.settings);
    });
  }

  buildMaps() {
    this.mapCards = new Map();
    for (const id of MAP_ORDER) {
      const map = MAPS[id];
      const card = document.createElement('div');
      card.className = 'map-card';
      card.innerHTML = `
        <div class="map-name">${map.name}</div>
        <div class="map-desc">${map.desc}</div>
        <div class="map-meta">${map.paths.length} 条路径</div>
      `;
      card.addEventListener('click', () => {
        this.settings.map = id;
        sound.play('select');
        this.refresh();
      });
      this.mapList.appendChild(card);
      this.mapCards.set(id, card);
    }
  }

  buildWaves() {
    this.waveBtns = new Map();
    for (const n of WAVE_OPTIONS) {
      const btn = document.createElement('button');
      btn.className = 'opt';
      btn.textContent = `${n} 波`;
      btn.addEventListener('click', () => {
        this.settings.waves = n;
        sound.play('select');
        this.refresh();
      });
      this.waveList.appendChild(btn);
      this.waveBtns.set(n, btn);
    }
  }

  buildDifficulties() {
    this.diffBtns = new Map();
    for (const id of ['easy', 'normal', 'hard']) {
      const diff = DIFFICULTIES[id];
      const btn = document.createElement('button');
      btn.className = 'opt opt-col';
      btn.innerHTML = `<b>${diff.name}</b><span>${diff.desc}</span>`;
      btn.addEventListener('click', () => {
        this.settings.difficulty = id;
        sound.play('select');
        this.refresh();
      });
      this.diffList.appendChild(btn);
      this.diffBtns.set(id, btn);
    }
  }

  refresh() {
    for (const [id, card] of this.mapCards) {
      card.classList.toggle('selected', this.settings.map === id);
    }
    for (const [n, btn] of this.waveBtns) {
      btn.classList.toggle('selected', this.settings.waves === n);
    }
    for (const [id, btn] of this.diffBtns) {
      btn.classList.toggle('selected', this.settings.difficulty === id);
    }
  }
}
