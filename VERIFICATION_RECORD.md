# 手工香水工作室 - 项目状态记录

## 构建与 Lint 状态

### 1. 构建状态

**执行命令：**
```bash
npm run build
```

**实际输出（2026-05-16）：**
```
> q-347@0.0.0 build
> tsc -b && vite build

vite v8.0.13 building client environment for production...
✓ 730 modules transformed.
computing gzip size...
dist/index.html                         0.45 kB │ gzip:   0.29 kB
dist/assets/index-C26ia_0q.css          8.94 kB │ gzip:   2.31 kB
dist/assets/webworkerAll-BAnZL6VW.js    0.05 kB │ gzip:   0.06 kB
dist/assets/init-CeyEpKdQ.js            0.08 kB │ gzip:   0.08 kB
dist/assets/browserAll-qZAe_8AQ.js      0.16 kB │ gzip:   0.13 kB
dist/assets/index-C92XA09l.js         695.97 kB │ gzip: 204.51 kB

✓ built in 668ms
[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
```

**状态说明：**
- TypeScript 编译：无错误
- Vite 构建：成功完成
- 输出目录：`dist/`
- 构建耗时：0.68 秒
- 警告：存在 chunk 大小警告（不影响功能，可后续优化）

### 2. Lint 状态

**执行命令：**
```bash
npm run lint
```

**实际输出（2026-05-16）：**
```
> q-347@0.0.0 lint
> eslint .

(无错误输出)
```

**状态说明：**
- ESLint 规则检查：无错误
- TypeScript 类型检查：无错误

---

## 游戏数据配置

### 结局条件配置

以下为 `src/data/gameData.ts` 中的实际配置：

| 结局 | 条件1 | 条件2 | 条件3 |
|------|--------|--------|--------|
| 🏆 香水大师 | 完成订单 ≥ 6 | 声望 ≥ 100 | 金币 ≥ 1000 |
| 💰 商业巨头 | 金币 ≥ 1800 | 声望 ≥ 60 | - |
| 💕 友谊长存 | 艾莲娜好感 ≥ 70 | - | - |
| 🤝 亦敌亦友 | 索菲亚好感 ≥ 60 | 声望 ≥ 60 | - |
| 🎓 传承者 | 老师傅好感 ≥ 70 | 声望 ≥ 50 | - |
| 😐 勉强维持 | 声望 ≥ 30 | - | - |
| 😢 黯然离场 | 默认条件 | - | - |

### 订单配置

- 初始订单：5 个
- 额外订单：4 个（订单不足时补充）
- 总计可用订单：9 个

---

## 示例存档说明

### example_save_day5.json

存档位置：`saves/example_save_day5.json`

**存档状态：**
- 当前天数：第 5 天
- 当前阶段：下午（phase = 2）
- 已完成订单：2 个
- 金币：850
- 声望：78
- 精力：85
- 已触发事件：1 个
- 艾莲娜好感度：48
- 教程完成：是

**使用说明详见：** `saves/README.md`

---

## 项目结构说明

```
src/
├── components/
│   ├── PixiBackground.tsx    # PixiJS 粒子背景
│   ├── MainPanel.tsx         # 主面板（资源、时间）
│   ├── OrdersList.tsx        # 订单列表
│   ├── CharactersList.tsx    # 角色关系
│   ├── IngredientsList.tsx   # 香料库存
│   ├── TutorialModal.tsx     # 教程弹窗
│   ├── EventModal.tsx        # 事件弹窗
│   ├── SaveModal.tsx         # 存档管理
│   └── EndingModal.tsx       # 结局结算
├── context/
│   └── GameContext.tsx       # 游戏状态管理
├── data/
│   └── gameData.ts           # 游戏数据配置
├── types/
│   └── game.ts               # 类型定义
├── App.tsx
├── main.tsx
└── index.css
```

---

## 技术栈

根据 `package.json` 实际版本：
- **React 19** (19.2.6)
- **TypeScript 6** (6.0.2)
- **Vite 8** (8.0.13)
- **PixiJS 8** (8.18.1)
- **ESLint 10** (10.3.0)
- LocalStorage 持久化
