import { buildWave, TOTAL_WAVES } from '../config.js';

export class WaveManager {
  constructor(onSpawn, totalWaves = TOTAL_WAVES) {
    this.onSpawn = onSpawn;
    this.totalWaves = totalWaves;
    this.wave = 0;
    this.queue = [];
    this.timer = 0;
    this.interval = 0.7;
    this.active = false;
  }

  startNext() {
    this.wave += 1;
    this.queue = buildWave(this.wave, this.totalWaves);
    this.interval = Math.max(0.36, 0.72 - this.wave * 0.025);
    this.timer = 0.5;
    this.active = true;
    return this.wave;
  }

  update(dt) {
    if (!this.active || this.queue.length === 0) return;

    this.timer -= dt;
    if (this.timer <= 0) {
      const type = this.queue.shift();
      this.onSpawn(type, this.wave);
      this.timer = this.interval;
    }
  }

  stop() {
    this.active = false;
  }
}
