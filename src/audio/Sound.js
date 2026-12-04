// 程序化音效系统：全部用 Web Audio API 合成，不依赖任何外部音频文件。
// 浏览器要求音频上下文在用户手势后才能启动，unlock() 在首次点击时调用。

const MASTER = 0.5;

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.volume = 1;
    this.lastPlay = new Map(); // name -> 上次播放时间，用于节流
    this.cooldowns = {
      fire: 0.055,   // 开火音效最短间隔
      kill: 0.045,   // 击杀音效最短间隔
      select: 0.03,
    };
  }

  // 在用户手势中调用，创建 / 恢复 AudioContext
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER * this.volume;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.makeNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(muted ? 0 : MASTER * this.volume, t, 0.02);
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (!this.muted && this.master && this.ctx) {
      this.master.gain.setTargetAtTime(MASTER * this.volume, this.ctx.currentTime, 0.02);
    }
  }

  makeNoiseBuffer() {
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  ready() {
    if (!this.ctx) return false;
    // suspended 时也允许排程：resume() 后这些音符会自动播放，
    // 避免用户首次点击的音效被丢弃
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  // 单个音：freq -> endFreq 的滑音，带衰减包络
  tone({ freq, end, type = 'sine', dur = 0.15, gain = 0.25, delay = 0, attack = 0.006 }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end && end !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // 噪声：通过滤波器塑形，用于爆炸 / 电流 / 冰霜
  noise({ dur = 0.15, gain = 0.2, filter = 'bandpass', freq = 1200, q = 1, delay = 0 }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const biquad = ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.frequency.value = freq;
    biquad.Q.value = q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(biquad).connect(env).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  throttled(name, key) {
    const now = this.ctx.currentTime;
    const last = this.lastPlay.get(key) || -Infinity;
    if (now - last < this.cooldowns[name]) return false;
    this.lastPlay.set(key, now);
    return true;
  }

  play(name, type) {
    if (this.muted || !this.ready()) return;

    // 高频事件节流
    if (name === 'fire' && !this.throttled('fire', `fire:${type || ''}`)) return;
    if (name === 'kill' && !this.throttled('kill', 'kill')) return;
    if (name === 'select' && !this.throttled('select', 'select')) return;

    switch (name) {
      case 'build':
        this.tone({ freq: 320, end: 620, type: 'triangle', dur: 0.12, gain: 0.24 });
        this.tone({ freq: 640, end: 880, type: 'sine', dur: 0.1, gain: 0.14, delay: 0.06 });
        break;

      case 'upgrade':
        [523, 659, 784, 1046].forEach((f, i) =>
          this.tone({ freq: f, type: 'triangle', dur: 0.13, gain: 0.16, delay: i * 0.055 })
        );
        break;

      case 'sell':
        this.tone({ freq: 520, end: 180, type: 'triangle', dur: 0.18, gain: 0.2 });
        break;

      case 'select':
        this.tone({ freq: 660, end: 840, type: 'sine', dur: 0.06, gain: 0.12 });
        break;

      case 'wave':
        this.tone({ freq: 180, end: 120, type: 'sawtooth', dur: 0.5, gain: 0.2 });
        this.tone({ freq: 240, end: 160, type: 'triangle', dur: 0.45, gain: 0.12, delay: 0.1 });
        break;

      case 'boss':
        this.tone({ freq: 95, end: 55, type: 'sawtooth', dur: 1.0, gain: 0.3 });
        this.tone({ freq: 142, end: 82, type: 'square', dur: 0.8, gain: 0.08, delay: 0.05 });
        this.noise({ dur: 0.7, gain: 0.1, filter: 'lowpass', freq: 420 });
        break;

      case 'kill':
        this.noise({ dur: 0.09, gain: 0.16, filter: 'bandpass', freq: 900, q: 1.2 });
        this.tone({ freq: 280, end: 120, type: 'triangle', dur: 0.08, gain: 0.09 });
        break;

      case 'leak':
        this.tone({ freq: 220, end: 70, type: 'sawtooth', dur: 0.35, gain: 0.26 });
        this.noise({ dur: 0.2, gain: 0.14, filter: 'lowpass', freq: 600 });
        break;

      case 'waveClear':
        [523, 659, 784].forEach((f, i) =>
          this.tone({ freq: f, type: 'sine', dur: 0.2, gain: 0.16, delay: i * 0.07 })
        );
        break;

      case 'win':
        [523, 659, 784, 1046].forEach((f, i) =>
          this.tone({ freq: f, type: 'triangle', dur: 0.4, gain: 0.2, delay: i * 0.13 })
        );
        break;

      case 'lose':
        [392, 330, 262, 196].forEach((f, i) =>
          this.tone({ freq: f, type: 'triangle', dur: 0.38, gain: 0.19, delay: i * 0.15 })
        );
        break;

      // ---- 战术技能 ----
      case 'emp':
        // 电磁脉冲：高频扫频 + 下滑尾音
        this.tone({ freq: 2400, end: 180, type: 'sawtooth', dur: 0.5, gain: 0.18 });
        this.noise({ dur: 0.35, gain: 0.16, filter: 'highpass', freq: 1800 });
        this.tone({ freq: 90, end: 50, type: 'sine', dur: 0.6, gain: 0.16, delay: 0.05 });
        break;

      case 'strike':
        // 轨道炮击：呼啸 + 沉重轰爆
        this.tone({ freq: 1200, end: 120, type: 'sawtooth', dur: 0.35, gain: 0.16 });
        this.noise({ dur: 0.45, gain: 0.28, filter: 'lowpass', freq: 700, delay: 0.16 });
        this.tone({ freq: 110, end: 40, type: 'sine', dur: 0.6, gain: 0.3, delay: 0.16 });
        break;

      case 'repair':
        // 核心修复：温暖上行琶音
        [440, 554, 659, 880].forEach((f, i) =>
          this.tone({ freq: f, type: 'sine', dur: 0.32, gain: 0.17, delay: i * 0.08 })
        );
        break;

      case 'combo':
        // 连击里程碑：明亮上行五连音
        [659, 784, 988, 1175, 1568].forEach((f, i) =>
          this.tone({ freq: f, type: 'triangle', dur: 0.16, gain: 0.15, delay: i * 0.05 })
        );
        break;

      // ---- 防御塔开火：分塔型音色 ----
      case 'fire':
        if (type === 'laser') {
          this.tone({ freq: 920, end: 1180, type: 'sawtooth', dur: 0.08, gain: 0.05 });
        } else if (type === 'frost') {
          this.tone({ freq: 1200, end: 680, type: 'sine', dur: 0.16, gain: 0.11 });
          this.noise({ dur: 0.11, gain: 0.05, filter: 'highpass', freq: 3200 });
        } else if (type === 'arc') {
          this.noise({ dur: 0.1, gain: 0.14, filter: 'highpass', freq: 2400 });
          this.tone({ freq: 1400, end: 520, type: 'square', dur: 0.07, gain: 0.06 });
        } else if (type === 'toxin') {
          // 毒雾：低频嘶气 + 黏腻下滑音
          this.noise({ dur: 0.18, gain: 0.09, filter: 'bandpass', freq: 700, q: 0.8 });
          this.tone({ freq: 340, end: 150, type: 'sine', dur: 0.16, gain: 0.08 });
        } else {
          // pulse：低频冲击
          this.tone({ freq: 180, end: 65, type: 'sine', dur: 0.16, gain: 0.18 });
          this.noise({ dur: 0.08, gain: 0.06, filter: 'lowpass', freq: 900 });
        }
        break;

      default:
        break;
    }
  }
}

export const sound = new Sound();
