// 全局配置：格子尺寸、波次、塔与敌人属性
export const CELL = 2.4;
export const GRID_RADIUS = 4;      // 可建造格范围 -4..4
export const SPAWN_DIST = 11.2;    // 传送门到核心的距离
export const WORLD_SIZE = 26;      // 地面尺寸
export const TOTAL_WAVES = 10;     // 默认总波数
export const START_GOLD = 150;
export const CORE_HP = 100;

export const TOWER_ORDER = ['laser', 'frost', 'pulse', 'arc', 'amp', 'toxin'];

export const TOWER_TYPES = {
  laser: {
    name: '激光塔',
    key: '1',
    cost: 30,
    range: 6.4,
    dps: 17,
    color: 0x35e0ff,
    desc: '单体持续高伤',
  },
  frost: {
    name: '冰霜塔',
    key: '2',
    cost: 40,
    range: 5.4,
    damage: 6,
    interval: 1.3,
    slowFactor: 0.45,
    slowTime: 1.6,
    color: 0x7fb8ff,
    desc: '范围减速 + 小额伤害',
  },
  pulse: {
    name: '脉冲塔',
    key: '3',
    cost: 55,
    range: 5.6,
    damage: 18,
    interval: 1.6,
    color: 0xff58c8,
    desc: '范围爆发伤害',
  },
  arc: {
    name: '电弧塔',
    key: '4',
    cost: 65,
    range: 5.8,
    damage: 11,
    interval: 0.85,
    chains: 3,
    chainRange: 3.2,
    falloff: 0.72,
    color: 0x9d7bff,
    desc: '链式闪电，最多 3 个目标',
  },
  amp: {
    name: '增幅塔',
    key: '5',
    cost: 70,
    range: 4.4,
    buff: 0.25,
    color: 0xffd76a,
    desc: '光环内防御塔伤害 +25%',
  },
  toxin: {
    name: '毒雾塔',
    key: '6',
    cost: 50,
    range: 5.0,
    damage: 3,
    interval: 1.0,
    poisonDps: 5,
    poisonTime: 3.5,
    maxPoison: 3,
    spreadRadius: 2.6,
    color: 0x7bff5a,
    desc: '中毒持续掉血，可叠加，死亡扩散',
  },
};

export const ENEMY_TYPES = {
  scout: {
    name: '侦察体',
    hp: 26,
    speed: 2.0,
    reward: 6,
    damage: 2,
    radius: 0.5,
    color: 0xffa14a,
  },
  brute: {
    name: '重装体',
    hp: 80,
    speed: 1.15,
    reward: 14,
    damage: 5,
    radius: 0.72,
    color: 0xff4f8b,
  },
  boss: {
    name: '毁灭者',
    hp: 420,
    speed: 0.75,
    reward: 80,
    damage: 15,
    radius: 1.15,
    color: 0xff2d2d,
  },
  phantom: {
    name: '相位体',
    hp: 54,
    speed: 2.6,
    reward: 11,
    damage: 3,
    radius: 0.46,
    color: 0x66f0d0,
    slowResist: 0.6,   // 减速效果降低 60%，高速难缠
  },
};

export const DIFFICULTIES = {
  easy: { id: 'easy', name: '简单', hp: 0.8, speed: 0.9, gold: 200, desc: '敌人更弱，金币更多' },
  normal: { id: 'normal', name: '普通', hp: 1, speed: 1, gold: 150, desc: '标准体验' },
  hard: { id: 'hard', name: '困难', hp: 1.3, speed: 1.12, gold: 120, desc: '敌人更强，金币更少' },
};

// 战术技能：玩家在战斗中主动释放，按冷却时间恢复
export const ABILITIES = {
  emp: {
    id: 'emp', name: 'EMP 脉冲', key: 'Q', icon: '◎',
    cooldown: 18, color: 0x4ee6ff, targeted: false,
    desc: '全场敌人瘫痪 3 秒',
  },
  strike: {
    id: 'strike', name: '轨道炮击', key: 'W', icon: '✦',
    cooldown: 14, color: 0xff7a4a, targeted: true,
    radius: 3.4, damage: 120,
    desc: '点选位置，范围轰炸',
  },
  repair: {
    id: 'repair', name: '核心修复', key: 'E', icon: '✚',
    cooldown: 26, color: 0x42ffa8,
    heal: 25, targeted: false,
    desc: '核心恢复 25 点耐久',
  },
};

export const ABILITY_ORDER = ['emp', 'strike', 'repair'];

// 连击奖励：限时内连续击杀累积 Combo，击杀金币随倍率提升
export const COMBO = {
  window: 3.2,          // 连击窗口（秒），超时归零
  step: 0.05,           // 每层连击提升的金币倍率
  maxMultiplier: 2.0,   // 倍率上限
  milestones: [10, 20, 30, 50], // 达成时触发特效与音效
};

// 波次配方：数量随波数增长，每 5 波和最后一波追加 Boss
// 相位体从第 4 波起登场，Boss 波前会额外扎堆出现
export function buildWave(n, totalWaves = TOTAL_WAVES) {
  const scoutCount = 4 + Math.round(n * 1.8);
  const bruteCount = n >= 3 ? Math.floor((n - 2) * 1.1) : 0;
  const phantomCount = n >= 4 ? Math.max(2, Math.floor((n - 3) * 1.1)) : 0;
  const bossCount = n % 5 === 0 || n === totalWaves ? 1 : 0;

  const queue = [];
  const maxSide = Math.max(scoutCount, bruteCount, phantomCount);
  for (let i = 0; i < maxSide; i++) {
    if (i < scoutCount) queue.push('scout');
    if (i < bruteCount) queue.push('brute');
    if (i < phantomCount) queue.push('phantom');
  }
  // Boss 波前插入快速相位体，制造节奏压力
  if (bossCount && phantomCount) {
    queue.splice(Math.max(0, queue.length - 3), 0, 'phantom', 'phantom');
  }
  for (let i = 0; i < bossCount; i++) queue.push('boss');
  return queue;
}

// 波次情报：统计某波敌人构成，供建造阶段预览（不改变游戏状态）
export function inspectWave(n, totalWaves = TOTAL_WAVES) {
  const counts = {};
  for (const type of buildWave(n, totalWaves)) {
    counts[type] = (counts[type] || 0) + 1;
  }
  return { wave: n, counts, hasBoss: !!counts.boss, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}
