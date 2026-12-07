import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCinematicPass } from './shaders/cinematic.js';
import GUI from 'lil-gui';
import { World } from './world/World.js';
import { Game } from './Game.js';
import { enemyGlobals } from './shaders/enemy.js';
import { Menu } from './ui/Menu.js';
import { MAPS } from './maps.js';
import { loadSettings, saveSettings } from './settings.js';
import { sound } from './audio/Sound.js';
import { initVibeHub, getVibe, getUser, onCloudChange } from './net/vibehub.js';

const settings = loadSettings();
sound.setMuted(!settings.sound);

// 浏览器要求音频在用户手势后才能启动
const unlockSound = () => sound.unlock();
window.addEventListener('pointerdown', unlockSound, { once: true });
window.addEventListener('keydown', unlockSound, { once: true });

if (!settings.started) {
  new Menu({
    settings,
    onStart: (chosen) => {
      saveSettings({ ...chosen, started: true });
      location.reload();
    },
  });
} else {
  startGame(settings);
}

function startGame(settings) {
  const map = MAPS[settings.map] || MAPS.cross;

  // ---- 渲染器 ----
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    // 有后处理时画布自身的 MSAA 基本用不上，关掉可省一份多重采样缓冲。
    antialias: false,
    powerPreference: 'high-performance',
  });
  const MAX_DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  let currentDpr = MAX_DPR;
  renderer.setPixelRatio(currentDpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.1,
    400
  );
  camera.position.set(0, 20, 17);
  camera.lookAt(0, 0.5, 0);

  // ---- 世界与游戏 ----
  const world = new World(scene, map);

  // ---- 后处理 ----
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.68,
    0.6,
    0.74
  );
  // 泛光在 60% 分辨率的离屏缓冲上计算，视觉几乎无损但显著减少填充率。
  const bloomSetSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => {
    bloomSetSize(Math.max(1, Math.round(w * 0.6)), Math.max(1, Math.round(h * 0.6)));
  };
  composer.addPass(bloom);
  const cinematic = createCinematicPass();
  composer.addPass(cinematic);
  composer.addPass(new OutputPass());

  const game = new Game({ scene, camera, renderer, world, settings, map });

  if (import.meta.env.DEV) {
    window.__game = game;
    window.__world = world;
  }

  // ---- 音效开关 ----
  const soundBtn = document.getElementById('soundBtn');
  const refreshSoundBtn = () => {
    soundBtn.textContent = `音效：${settings.sound ? '开' : '关'}`;
  };
  refreshSoundBtn();
  soundBtn.addEventListener('click', () => {
    settings.sound = !settings.sound;
    sound.setMuted(!settings.sound);
    saveSettings(settings);
    refreshSoundBtn();
    if (settings.sound) sound.play('select');
  });

  // ---- VibeHub 账号 ----
  const accountBtn = document.getElementById('accountBtn');
  let cloudInitDone = false;

  function refreshAccount() {
    const vibe = getVibe();
    const user = getUser();
    if (!vibe) {
      accountBtn.textContent = cloudInitDone ? 'VibeHub 离线' : '连接 VibeHub…';
      accountBtn.disabled = true;
      return;
    }
    accountBtn.disabled = false;
    accountBtn.textContent = user ? `退出 ${user.name || '玩家'}` : '登录 VibeHub';
  }

  onCloudChange(refreshAccount);
  accountBtn.addEventListener('click', async () => {
    const vibe = getVibe();
    if (!vibe) return;
    try {
      if (getUser()) vibe.logout();
      else await vibe.login();
    } catch (e) {
      console.warn('[VibeHub] auth failed:', e?.message || e);
    }
  });

  initVibeHub().finally(() => {
    cloudInitDone = true;
    refreshAccount();
  });

  // ---- 着色器参数面板 ----
  const gui = new GUI({ title: '着色器参数' });
  gui.add(world.nebulaMat.uniforms.uIntensity, 'value', 0, 2, 0.01).name('星云亮度');
  gui.add(world.shieldMat.uniforms.uIntensity, 'value', 0, 2, 0.01).name('护盾强度');
  gui.add(world.groundMat.uniforms.uGridIntensity, 'value', 0, 2, 0.01).name('网格亮度');
  gui.add(enemyGlobals.scanSpeed, 'value', 0.5, 6, 0.1).name('敌人扫描速度');
  gui.add(renderer, 'toneMappingExposure', 0.4, 2, 0.01).name('曝光');
  const bloomFolder = gui.addFolder('Bloom 后处理');
  bloomFolder.add(bloom, 'strength', 0, 2, 0.01).name('强度');
  bloomFolder.add(bloom, 'radius', 0, 1, 0.01).name('半径');
  bloomFolder.add(bloom, 'threshold', 0, 1, 0.01).name('阈值');
  const gradeFolder = gui.addFolder('电影调色');
  gradeFolder.add(cinematic.uniforms.uVignette, 'value', 0, 1.2, 0.01).name('暗角');
  gradeFolder.add(cinematic.uniforms.uAberration, 'value', 0, 0.006, 0.0002).name('色差');
  gradeFolder.add(cinematic.uniforms.uGrain, 'value', 0, 0.12, 0.005).name('颗粒');
  gui.close();

  // ---- 自适应 ----
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---- 主循环 ----
  const timer = new THREE.Timer();
  timer.connect(document);

  // 自适应分辨率：连续两秒帧时间偏高就降档，恢复流畅后再升档。
  const quality = { frames: 0, elapsed: 0 };
  function applyDpr(value) {
    const next = Math.max(0.75, Math.min(MAX_DPR, Math.round(value * 100) / 100));
    if (Math.abs(next - currentDpr) < 0.01) return;
    currentDpr = next;
    renderer.setPixelRatio(next);
    composer.setPixelRatio(next);
  }

  function frame(timestamp) {
    requestAnimationFrame(frame);

    timer.update(timestamp);
    const dt = Math.min(timer.getDelta(), 0.05);
    const time = timer.getElapsed();

    quality.frames += 1;
    quality.elapsed += dt;
    if (quality.elapsed >= 2) {
      const avg = quality.elapsed / quality.frames;
      if (avg > 0.024) applyDpr(currentDpr - 0.25);
      else if (avg < 0.014) applyDpr(currentDpr + 0.25);
      quality.frames = 0;
      quality.elapsed = 0;
    }

    game.update(dt, time);
    world.update(dt, time);
    cinematic.uniforms.uTime.value = time;
    composer.render();
  }

  requestAnimationFrame(frame);
}
