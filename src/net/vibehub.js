import { WORK_SLUG, BEST_KEY } from '../vibehubConfig.js';

const LOCAL_BEST_KEY = 'core-defense-best-v1';

let vibe = null;
let user = null;
let best = readLocalBest();
const listeners = new Set();

function readLocalBest() {
  try {
    const raw = localStorage.getItem(LOCAL_BEST_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function writeLocalBest() {
  try {
    localStorage.setItem(LOCAL_BEST_KEY, JSON.stringify(best));
  } catch (e) {
    // 本地存储不可用时忽略
  }
}

function prefer(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (b.waves !== a.waves) return b.waves > a.waves ? b : a;
  return b.kills > a.kills ? b : a;
}

function mergeBest(local, cloud) {
  const merged = { ...local };
  for (const [key, value] of Object.entries(cloud || {})) {
    merged[key] = prefer(merged[key], value);
  }
  return merged;
}

function notify() {
  const snapshot = { user, best };
  for (const fn of listeners) fn(snapshot);
}

/** 订阅登录状态 / 云存档变化；返回取消订阅函数。 */
export function onCloudChange(fn) {
  listeners.add(fn);
  fn({ user, best });
  return () => listeners.delete(fn);
}

export function getVibe() {
  return vibe;
}

export function getUser() {
  return user;
}

export function isCloudReady() {
  return !!vibe;
}

export function getBest(map, difficulty, totalWaves) {
  return best[`${map}:${difficulty}:${totalWaves}`] || null;
}

/** 初始化 SDK；失败时返回 null，游戏继续以游客/本地存档运行。 */
export async function initVibeHub() {
  if (vibe) return vibe;
  if (typeof window === 'undefined' || !window.VibeHub || !WORK_SLUG) return null;

  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      vibe = await window.VibeHub.init({ work: WORK_SLUG });
      break;
    } catch (e) {
      lastError = e;
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  if (!vibe) {
    console.warn('[VibeHub] init failed:', lastError?.message || lastError);
    notify();
    return null;
  }

  vibe.onAuthChange(async (nextUser) => {
    user = nextUser;
    if (nextUser) await loadCloudBest();
    notify();
  });

  user = vibe.user || null;
  if (user) await loadCloudBest();
  notify();
  return vibe;
}

async function loadCloudBest() {
  if (!vibe || !user) return;
  try {
    const cloud = await vibe.save.get(BEST_KEY);
    if (cloud && typeof cloud === 'object') {
      best = mergeBest(best, cloud);
      writeLocalBest();
      notify();
    }
  } catch (e) {
    console.warn('[VibeHub] load best failed:', e?.message || e);
  }
}

/** 记录一局最好成绩；游客写本地，登录后同步到 vibe.save。 */
export async function recordBest(run) {
  const key = `${run.map}:${run.difficulty}:${run.totalWaves}`;
  const record = {
    map: run.map,
    difficulty: run.difficulty,
    totalWaves: run.totalWaves,
    waves: run.waves,
    kills: run.kills,
    coreHp: run.coreHp,
    at: Date.now(),
  };

  const previous = best[key];
  if (previous) {
    if (previous.waves > record.waves) return previous;
    if (previous.waves === record.waves && previous.kills >= record.kills) return previous;
  }

  best = { ...best, [key]: record };
  writeLocalBest();
  notify();

  if (vibe && user) {
    try {
      await vibe.save.set(BEST_KEY, best);
    } catch (e) {
      console.warn('[VibeHub] save best failed:', e?.message || e);
    }
  }

  return record;
}
