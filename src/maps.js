import { CELL, GRID_RADIUS } from './config.js';

// 路径点为世界坐标 [x, z]，第一点是出生点，最后一点是核心 (0,0)
export const MAPS = {
  cross: {
    id: 'cross',
    name: '十字交汇',
    desc: '四路直入，对称经典',
    theme: 0x4ee6ff,
    speed: 1,
    paths: [
      [[0, -11.2], [0, 0]],
      [[0, 11.2], [0, 0]],
      [[-11.2, 0], [0, 0]],
      [[11.2, 0], [0, 0]],
    ],
  },
  snake: {
    id: 'snake',
    name: '蛇形回廊',
    desc: '东西两路，连续折返',
    theme: 0xffa14a,
    speed: 1.05,
    paths: [
      [[-11.2, -4.8], [-4.8, -4.8], [-4.8, 4.8], [0, 4.8], [0, 0]],
      [[11.2, 4.8], [4.8, 4.8], [4.8, -4.8], [0, -4.8], [0, 0]],
    ],
  },
  ring: {
    id: 'ring',
    name: '回旋要塞',
    desc: '单路长环，火力集中',
    theme: 0xff58c8,
    speed: 1.18,
    paths: [
      [[0, -11.2], [0, -7.2], [-7.2, -7.2], [-7.2, 7.2], [7.2, 7.2], [7.2, 0], [0, 0]],
    ],
  },
  crossfire: {
    id: 'crossfire',
    name: '交叉火力',
    desc: '四角斜入，长线拉扯',
    theme: 0x66f0d0,
    speed: 1.12,
    paths: [
      [[-7.9, -7.9], [-4.8, -4.8], [0, -4.8], [0, 0]],
      [[7.9, -7.9], [4.8, -4.8], [0, -2.4], [0, 0]],
      [[-7.9, 7.9], [-4.8, 4.8], [0, 2.4], [0, 0]],
      [[7.9, 7.9], [4.8, 4.8], [0, 4.8], [0, 0]],
    ],
  },
};

export const MAP_ORDER = ['cross', 'snake', 'ring', 'crossfire'];

// 把每条路径覆盖的格子标记为不可建造
export function blockedCells(map) {
  const set = new Set();

  for (const path of map.paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const [x1, z1] = path[i];
      const [x2, z2] = path[i + 1];
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const steps = Math.max(1, Math.ceil(dist / 0.4));

      for (let s = 0; s <= steps; s++) {
        const x = x1 + ((x2 - x1) * s) / steps;
        const z = z1 + ((z2 - z1) * s) / steps;
        const cx = Math.round(x / CELL);
        const cz = Math.round(z / CELL);
        if (Math.abs(cx) <= GRID_RADIUS && Math.abs(cz) <= GRID_RADIUS) {
          set.add(`${cx},${cz}`);
        }
      }
    }
  }

  return set;
}
