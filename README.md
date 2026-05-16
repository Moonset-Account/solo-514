# 🧪 手工香水工作室 - 调香与客诉处理模拟游戏

一款基于 React + TypeScript + Vite + PixiJS 开发的叙事模拟游戏。经营你的香水工作室，管理香料库存，处理客户订单，应对各种随机事件，最终达成不同的结局！

## ✨ 游戏特色

### 六大核心系统

1.  **👥 角色关系系统** - 与4位重要NPC建立关系，提升好感度解锁更多好处
2.  **📋 订单/任务选择系统** - 接受不同难度的香水订单，获得金币和声望奖励
3.  **🌸 资源管理系统** - 买卖8种不同香料，管理金币、声望和精力
4.  **🎲 阶段事件系统** - 应对各种随机事件，你的选择会影响游戏进程
5.  **🏆 多分支结局系统** - 7种不同结局，根据你的游戏表现解锁
6.  **📊 周目结算系统** - 游戏结束后展示详细统计数据

### 辅助功能

- **🎓 游戏教程** - 新手引导，完成后持久化不再显示
- **💾 自动存档** - 每30秒自动保存，不怕丢失进度
- **📂 手动存档** - 支持多存档位，随时保存读取
- **⏸️ 暂停/继续** - 随时暂停游戏时间
- **🔄 重新开始** - 随时开启新的游戏周目

## 🎮 玩法说明

### 基本操作

1.  **接受订单** - 在订单列表中选择想要完成的订单接受
2.  **完成订单** - 准备好所需香料和足够精力后点击完成
3.  **买卖香料** - 在香料库存中购买或出售各种香料
4.  **推进时间** - 点击"下一阶段"按钮来推进游戏时间

### 时间系统

- 游戏共 **10 天**
- 每天分为 **5 个阶段**（早晨、上午、下午、傍晚、夜晚）
- 每个阶段有概率触发随机事件
- 精力每阶段恢复 15 点

### 资源说明

| 资源 | 说明 | 获取方式 | 消耗方式 |
|------|------|----------|----------|
| 💰 金币 | 游戏货币 | 完成订单、出售香料 | 购买香料、事件选择 |
| ⭐ 声望 | 店铺知名度(0-200) | 完成订单、事件选择 | 订单逾期失败扣15点 |
| ⚡ 精力 | 操作消耗(0-100) | 每阶段自动恢复15点 | 完成订单、事件选择 |

### 香调分类

- **前调 (Top)** - 柠檬、佛手柑
- **中调 (Middle)** - 玫瑰、茉莉、薰衣草
- **基调 (Base)** - 檀香、香草、麝香

## 🎯 结局条件

| 结局 | 条件 | 图标 | 难度 |
|------|------|------|------|
| 🏆 香水大师 | 声望 ≥ 100，金币 ≥ 1000，完成订单 ≥ 6 | 🏆 | ⭐⭐ |
| 💰 商业巨头 | 金币 ≥ 1800，声望 ≥ 60 | 💰 | ⭐⭐ |
| 💕 友谊长存 | 艾莲娜好感度 ≥ 70 | 💕 | ⭐ |
| 🤝 亦敌亦友 | 索菲亚好感度 ≥ 60，声望 ≥ 60 | 🤝 | ⭐⭐ |
| 🎓 传承者 | 老师傅好感度 ≥ 70，声望 ≥ 50 | 🎓 | ⭐⭐ |
| 😐 勉强维持 | 声望 ≥ 30 | 😐 | ⭐ |
| 😢 黯然离场 | 其他情况或声望 ≤ 0 | 😢 | - |

## 🚀 快速开始

### 安装依赖

```bash
npm install
```

### 启动开发服务器

```bash
npm run dev
```

游戏将在 `http://localhost:5173` 启动

### 构建生产版本

```bash
npm run build
```

**实际构建输出（2026-05-16）：**
```
vite v8.0.13 building client environment for production...
✓ 730 modules transformed.
dist/index.html                         0.45 kB
dist/assets/index-C26ia_0q.css          8.94 kB
dist/assets/webworkerAll-GJnx2MRF.js    0.05 kB
dist/assets/init-D0lPL_Wj.js            0.08 kB
dist/assets/browserAll-Ak1HPRVw.js      0.16 kB
dist/assets/index-C92XA09l.js         695.97 kB
✓ built in 0.68s
```

### 代码检查

```bash
npm run lint
```

**实际检查结果（2026-05-16）：**
- TypeScript 类型检查：无错误
- ESLint 规则检查：通过

## 📁 项目结构

```
src/
├── components/          # 组件目录
│   ├── PixiBackground.tsx    # PixiJS 粒子背景动画
│   ├── MainPanel.tsx         # 主面板（资源、时间、操作按钮）
│   ├── OrdersList.tsx        # 订单列表 - 香料校验、剩余天数、失败状态
│   ├── CharactersList.tsx    # 角色关系 - 好感度条、关系等级
│   ├── IngredientsList.tsx   # 香料库存 - 买卖功能
│   ├── TutorialModal.tsx     # 教程弹窗 - 持久化完成状态
│   ├── EventModal.tsx        # 事件弹窗 - 选择后果系统
│   ├── SaveModal.tsx         # 存档管理 - 多存档位、读取删除
│   └── EndingModal.tsx       # 结局结算 - 统计展示
├── context/             # React Context
│   └── GameContext.tsx       # 游戏状态管理、所有核心逻辑
├── data/                # 游戏数据配置
│   └── gameData.ts           # 初始数据、事件、结局配置
├── types/               # TypeScript 类型定义
│   └── game.ts               # 完整类型系统
├── App.tsx              # 主应用组件
├── main.tsx             # 入口文件
└── index.css            # 全局样式 - 毛玻璃效果

saves/
├── example_save_day5.json    # 第5天示例存档
└── README.md                 # 存档使用说明
```

## 💾 示例存档使用

项目包含一个第5天的示例存档：`saves/example_save_day5.json`

**存档状态：**
- 第5天下午
- 已完成 2 个订单
- 金币：850
- 声望：78
- 精力：85
- 触发过 1 个事件
- 艾莲娜好感度：48

### 导入存档方法

1. 启动游戏后打开浏览器开发者工具（F12）
2. 切换到 Console（控制台）标签
3. 复制以下代码并执行：

```javascript
// 先复制 example_save_day5.json 的完整内容
const saveData = PASTE_YOUR_SAVE_DATA_HERE;
localStorage.setItem('perfume_shop_autosave', JSON.stringify(saveData));

// 刷新页面生效
location.reload();
```

4. 或者使用 Application 标签手动设置：
   - 找到 Local Storage 下的游戏地址
   - 添加键名：`perfume_shop_autosave`
   - 将存档 JSON 内容粘贴为值
   - 刷新页面

详细说明请参考 `saves/README.md`

## 🎯 结局达成建议

**香水大师路线**
- 优先完成高声望订单
- 事件选择偏向提升声望
- 目标：完成6个订单、声望100、金币1000

**友谊长存路线**
- 优先完成艾莲娜的订单
- 事件选择提升艾莲娜好感度的选项
- 目标：艾莲娜好感度 ≥ 70

**商业巨头路线**
- 优先完成高金币订单
- 低买高卖香料赚取差价
- 目标：金币 ≥ 1800，声望 ≥ 60

## 🛠️ 技术栈

- **React 19** (19.2.6) - UI 框架，Hooks 架构
- **TypeScript 6** (6.0.2) - 完整类型系统
- **Vite 8** (8.0.13) - 极速开发构建工具
- **PixiJS 8** (8.18.1) - WebGL 2D渲染引擎（粒子特效背景）
- **ESLint 10** (10.3.0) - 代码检查工具
- **LocalStorage** - 数据持久化存储

## 📝 开发说明

### 添加新事件

在 `src/data/gameData.ts` 的 `GAME_EVENTS` 数组中添加：

```typescript
{
  id: 'event_unique_id',
  title: '事件标题',
  description: '事件描述',
  type: 'random', // 'random' | 'story' | 'complaint' | 'special'
  phase: 2, // 触发阶段
  choices: [
    {
      id: 'choice_1',
      text: '选择文本',
      consequences: {
        resources: { gold: 100, reputation: 10 },
        affection: { characterId: 'elena', amount: 5 }
      }
    }
  ],
  characterId: 'elena', // 可选
  isTriggered: false
}
```

### 添加新结局

在 `ENDINGS` 数组中添加：

```typescript
{
  id: 'ending_new',
  title: '结局标题',
  description: '结局描述',
  requirements: {
    minReputation: 100,
    minGold: 1000,
    relationshipWith: { characterId: 'elena', minAffection: 50 },
    completedOrders: 6
  },
  isGood: true,
  image: '🌟'
}
```

## 📄 许可证

MIT License

---

**享受你的香水经营之旅！** 🌸
