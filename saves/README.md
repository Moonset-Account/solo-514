# 📂 示例存档说明

本目录包含游戏的示例存档文件，可直接在游戏中导入使用。

## 📋 存档列表

| 存档文件名 | 说明 | 周目 | 阶段 |
|-----------|------|------|------|
| [新手存档_第3阶段.json](./新手存档_第3阶段.json) | 适合新手体验游戏基础玩法的存档，已完成前2阶段游戏内容 | 1 | 第3阶段 |
| [大师存档_第7阶段.json](./大师存档_第7阶段.json) | 高玩进阶存档，第7阶段接近结局，资源充足，可体验所有结局分支 | 2 | 第7阶段 |

## 🎮 导入方法

### 方法一：游戏内注入（推荐）
1. 启动游戏，访问 http://localhost:5173
2. 在右侧「开发者工具」区域，点击「📁 注入示例存档」按钮
3. 按 `ESC` 键打开暂停菜单，点击「存档管理」
4. 即可在存档列表中看到注入的两个示例存档

### 方法二：手动导入 localStorage
1. 打开浏览器开发者工具（F12）
2. 切换到 Console（控制台）标签
3. 复制以下代码并执行：

```javascript
// 导入新手存档
const beginnerSave = await fetch('/saves/新手存档_第3阶段.json').then(r => r.json());
localStorage.setItem('clockmaker_save_新手存档', JSON.stringify({
  state: beginnerSave.state,
  timestamp: Date.now(),
  cycle: 1
}));

// 导入大师存档
const masterSave = await fetch('/saves/大师存档_第7阶段.json').then(r => r.json());
localStorage.setItem('clockmaker_save_大师存档', JSON.stringify({
  state: masterSave.state,
  timestamp: Date.now(),
  cycle: 2
}));
```

## 📝 存档格式说明

每个存档为标准 JSON 格式，包含以下字段：

```typescript
{
  name: string;           // 存档名称
  description: string;    // 存档描述
  timestamp: string;      // 保存时间 ISO 格式
  state: {                // 游戏状态
    phase: number;        // 当前阶段
    maxPhase: number;     // 最大阶段
    resources: {          // 资源状态
      money: number;      // 金钱
      parts: number;      // 零件
      reputation: number; // 声望
      time: number;       // 时间
      maxTime: number;    // 最大时间
    };
    characters: Array<{   // 角色关系列表
      id: string;
      name: string;
      title: string;
      description: string;
      relationship: number;
      maxRelationship: number;
      traits: string[];
      avatar: string;
    }>;
    currentOrders: Array<{/* 订单数据 */}>;
    completedOrders: string[];  // 已完成订单ID
    triggeredEvents: string[];  // 已触发事件ID
    cycle: number;         // 周目数
    ending: any;          // 结局（达成时有值）
    // ... 其他游戏状态字段
  }
}
```

## 💡 使用建议

1. **新手玩家**：导入「新手存档_第3阶段.json」，体验订单处理和事件选择
2. **剧情玩家**：导入「大师存档_第7阶段.json」，推进到结局，体验不同结局分支
3. **多周目挑战**：在结算界面选择「开始新周目」，体验多周目游戏

## 🎯 结局提示

根据存档状态，你可以通过不同选择达成以下结局：

| 结局 | 要求 |
|------|------|
| 🏆 一代宗师 | 声望≥80 + 陈师父好感≥80 + 完成≥4订单 |
| 💎 商业巨子 | 金钱≥2000 + 王商人好感≥70 |
| 💕 神仙眷侣 | 小师妹好感≥90 |
| 👑 御用修复师 | 林收藏家好感≥85 + 金钱≥1000 |
| 💔 关门大吉 | 金钱≤-500 |
| 🎭 平凡生活 | 其他情况 |
