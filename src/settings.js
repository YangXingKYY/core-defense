const KEY = 'core-defense-settings-v1';

export const DEFAULT_SETTINGS = {
  map: 'cross',
  waves: 10,
  difficulty: 'normal',
  started: false,
  sound: true,
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch (e) {
    // localStorage 不可用时忽略，使用默认值
  }
}

export function reopenMenu() {
  saveSettings({ ...loadSettings(), started: false });
  location.reload();
}
