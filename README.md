# 核心守卫 · Core Defense

基于 **Vite vanilla 模板** + **Three.js** 的塔防小游戏，全部视觉效果由**自定义 GLSL 着色器**实现，不使用任何外部模型或贴图。

![游戏画面](docs/screenshot.png)

## 运行

```bash
npm install
npm run dev
```

浏览器打开终端输出的地址（默认 `http://localhost:5173`）。

打包：

```bash
npm run build
npm run preview
```

## VibeHub 接入

- 已发布：<https://gamesvibe.app/play/dUKLxZsQmuNoqS8yINGrL>，项目 slug `core-defense`（映射见 `.vibehub/project.json`）。
- 更新：`npm run build` 后运行 `vibehub update --slug core-defense --dir dist ...`。
- SDK 通过官方绝对地址引入：`https://gamesvibe.app/sdk/v3/vibehub.js`（`index.html`）。
- 账号：右上角按钮登录/退出，`vibe.onAuthChange` 同步当前账号状态。
- 云存档：最佳成绩写入 `vibe.save` 的 `best-runs-v1`，按「地图:难度:总波数」记录；未登录时写本地 `core-defense-best-v1`，登录后与云端合并。
- 项目 slug 配置在 `src/vibehubConfig.js`，可用 `VITE_VIBEHUB_WORK` 覆盖；必须与 `vibehub list` 显示的精确 slug 一致。
- **同步模型声明**：本项目为单机塔防，当前版本不发送实时 P2P 消息，不使用轮询同步；数据层仅使用 `vibe.save`。若后续加入联机，按 `host-authority`（房主权威）实现，对局状态走 `room.sendRealtime`，结算等不可丢事件走 `room.send`，禁止写库同步逐帧状态。

## 开局设置

启动后先在菜单里选择规则，设置会写入 `localStorage`，重新开始或刷新后保留：

- **地图**：十字交汇（4 条直路）、蛇形回廊（2 条折返路径）、回旋要塞（1 条长环路径）。
- **总波数**：5 / 10 / 15 / 20，每 5 波和最后一波出现 Boss。
- **难度**：简单（敌人更弱、初始金币 200）、普通（150）、困难（敌人更强、120）。

游戏内右上角「设置」可返回菜单重新选择。

菜单与塔面板预览：

![功能预览](docs/features.png)

## 操作

| 操作 | 说明 |
| --- | --- |
| 鼠标左键点击空地 | 在选中格建造防御塔 |
| 1 / 2 / 3 / 4 / 5 | 选择激光塔 / 冰霜塔 / 脉冲塔 / 电弧塔 / 增幅塔 |
| 点击已建防御塔 | 打开塔面板，可升级或出售 |
| ESC | 关闭塔面板 / 取消塔型选择 |
| 空格 | 开始下一波 |
| 鼠标拖动 | 环绕视角（拖动超过 6px 不会误建造） |

## 玩法

- 敌人从地图的传送门出发，沿路径折线进攻中心**核心**；路径格不可建造。
- 核心生命 100，敌人抵达核心造成伤害；核心血量越低，护盾越红、越不稳定。
- 五种防御塔：
  - **激光塔**（30）：单体持续伤害，实时激光束。
  - **冰霜塔**（40）：范围减速 + 少量伤害。
  - **脉冲塔**（55）：范围爆发伤害。
  - **电弧塔**（65）：链式闪电，最多命中 3 个目标，伤害逐级衰减。
  - **增幅塔**（70）：不攻击，光环内其他防御塔伤害 +25%。
- **升级**：每座塔最高 3 级，伤害每级 +35%、射程 +0.4；升级费用随等级提高。
- **出售**：返还累计投入的 70%。
- 击杀获得金币；难度影响敌人血量、移动速度与初始金币。
- 撑过所选总波数即胜利，核心归零则失败。

## 敌人模型

敌人不是单一多面体，而是 `src/gameplay/EnemyModels.js` 里程序化组合出来的：

- **侦察体**：二十面体核心 + 4 侧翼尖刺 + 2 个旋转能量环 + 发光眼。
- **重装体**：细分核心 + 6 块装甲板 + 尖刺 + 双层环带。
- **毁灭者（Boss）**：高细分核心 + 8 根尖刺 + 3 层不同朝向的巨环 + 6 块轨道碎片。

核心使用自定义卡通/扫描着色器，装甲、环与尖刺用标准金属材质，受击时一起闪光。

![敌人模型](docs/enemies.png)

## 自定义着色器

| 文件 | 效果 | 技术点 | 可调参数 |
| --- | --- | --- | --- |
| `src/shaders/nebula.js` | 程序化星云背景 | 6 层 fBm 噪声 + 域扭曲 + 哈希星点 | GUI「星云亮度」 |
| `src/shaders/ground.js` | 地面网格与冲击环 | SDF 网格线 + `fwidth` 抗锯齿 + 8 路脉冲 uniform 数组 | GUI「网格亮度」；悬停格/脉冲由玩法驱动 |
| `src/shaders/path.js` | 敌人路径流光带 | 路径 UV 流动 + 横向柔边 + 加色混合 | 颜色随地图主题 |
| `src/shaders/shield.js` | 核心能量护盾 | Fresnel 边缘光 + 正弦顶点位移 + 六边形网格 SDF | GUI「护盾强度」；`uHealth` 随核心血量、`uHit` 受击闪光 |
| `src/shaders/enemy.js` | 敌人材质 | 三级卡通光照 + 竖向扫描条纹 + 受击闪白 | GUI「敌人扫描速度」；`uHit` 受击 |
| `src/shaders/beam.js` | 激光/电弧束 | 柱面 UV 条纹滚动 + 加色混合 | 开火时透明度抖动 |
| `src/shaders/glow.js` | 爆炸光球 | 菲涅尔边缘加色 | 半径/透明度由特效驱动 |
| `src/shaders/ring.js` | 地面冲击波 | 平面 UV 径向环 SDF + 噪声抖动 | 半径/透明度由特效驱动 |
| 后处理 | Bloom 泛光 | `EffectComposer` + `UnrealBloomPass` + `OutputPass` | GUI 强度/半径/阈值 |

> Bloom 在线性 HDR 颜色上计算，最后由 `OutputPass` 完成色调映射与 sRGB 输出，符合 PBR 后处理顺序。

## 工程结构

```
src/
├─ main.js              渲染器、相机、后处理、主循环、GUI、菜单入口
├─ Game.js              游戏状态机、建造/升级/出售、波次与结算
├─ config.js            格子/波次/防御塔/敌人/难度配置
├─ maps.js              三张地图的路径、出生点与不可建造格
├─ settings.js          localStorage 设置读写
├─ vibehubConfig.js     VibeHub 项目 slug 与云存档 key
├─ net/vibehub.js       SDK 初始化、登录状态、云存档最佳成绩
├─ world/World.js       星云、地面、路径带、核心护盾、传送门
├─ gameplay/
│  ├─ Enemy.js          敌人沿路径移动、血量、减速、受击
│  ├─ EnemyModels.js    敌人组合模型
│  ├─ Tower.js          五种防御塔、升级/出售、电弧链击
│  ├─ Effects.js        爆炸光球 / 冲击环 / 瞬间光束
│  └─ WaveManager.js    波次队列、总波数与出兵节奏
├─ ui/
│  ├─ Menu.js           开局地图/波数/难度选择
│  └─ HUD.js            金币/血量/波次、塔卡片、塔面板、结算
└─ shaders/             全部 GLSL（JS 模板字符串）
```

## 调试

- 右上角「着色器参数」面板默认折叠，可实时调整星云、护盾、网格、敌人扫描速度与 Bloom。
- 开发模式下页面暴露 `window.__game` / `window.__world`，可在控制台直接操作游戏状态做测试。

## 性能说明

- `devicePixelRatio` 上限 2；所有资源程序化生成，无网络加载。
- 所有运动使用 `delta time`，帧率变化不影响游戏速度。
- 后处理与全屏噪声是主要 GPU 开销，可通过 Bloom 强度面板降级。
