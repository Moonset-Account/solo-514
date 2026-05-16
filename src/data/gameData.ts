import type { Character, Order, GameEvent, Ending } from '../types/game';

export const CHARACTERS: Character[] = [
  {
    id: 'master',
    name: '陈师父',
    title: '钟表世家传人',
    description: '你的恩师，传承了百年钟表修复技艺。为人严厉但心地善良。',
    relationship: 70,
    maxRelationship: 100,
    traits: ['传统', '严格', '技艺精湛'],
    avatar: '👴'
  },
  {
    id: 'collector',
    name: '林收藏家',
    title: '古董鉴赏家',
    description: '富有的收藏家，对古董钟表有深厚研究，是你的重要客户。',
    relationship: 50,
    maxRelationship: 100,
    traits: ['富有', '挑剔', '知识渊博'],
    avatar: '🧔'
  },
  {
    id: 'apprentice',
    name: '小师妹',
    title: '学徒',
    description: '刚入行的小学徒，对钟表修复充满热情，但经验不足。',
    relationship: 80,
    maxRelationship: 100,
    traits: ['勤奋', '好奇', '年轻'],
    avatar: '👧'
  },
  {
    id: 'merchant',
    name: '王商人',
    title: '零件供应商',
    description: '经营古董钟表零件生意，为人精明但讲信用。',
    relationship: 60,
    maxRelationship: 100,
    traits: ['精明', '务实', '可靠'],
    avatar: '👨‍💼'
  }
];

export const ORDERS: Order[] = [
  {
    id: 'order1',
    clientId: 'collector',
    title: '维多利亚怀表',
    description: '林收藏家送来一块1890年的维多利亚怀表，机芯严重锈蚀，需要完整修复。',
    difficulty: 3,
    reward: { money: 500, reputation: 20 },
    cost: { time: 3, parts: 2 },
    deadline: 5,
    requirements: [],
    choices: [
      {
        id: 'choice1',
        text: '使用原装零件精心修复',
        effect: { money: -100, parts: -2, time: -3, reputation: 15, relationship: { characterId: 'collector', change: 15 } }
      },
      {
        id: 'choice2',
        text: '使用现代零件快速修复',
        effect: { parts: -1, time: -1, reputation: 5, relationship: { characterId: 'collector', change: -10 } }
      },
      {
        id: 'choice3',
        text: '婉拒订单',
        effect: { relationship: { characterId: 'collector', change: -5 } }
      }
    ]
  },
  {
    id: 'order2',
    clientId: 'master',
    title: '祖传座钟',
    description: '陈师父让你修复店铺的祖传座钟，这是店铺的象征。',
    difficulty: 4,
    reward: { money: 0, reputation: 30 },
    cost: { time: 4, parts: 3 },
    deadline: 6,
    requirements: [],
    choices: [
      {
        id: 'choice1',
        text: '全力以赴，做到完美',
        effect: { parts: -3, time: -4, reputation: 25, relationship: { characterId: 'master', change: 20 } }
      },
      {
        id: 'choice2',
        text: '按标准流程修复',
        effect: { parts: -2, time: -2, reputation: 10, relationship: { characterId: 'master', change: 5 } }
      }
    ]
  },
  {
    id: 'order3',
    clientId: 'apprentice',
    title: '练习用旧钟',
    description: '小师妹想让你帮忙修复一块旧钟作为练习，报酬不多但能增进感情。',
    difficulty: 1,
    reward: { money: 50, reputation: 5 },
    cost: { time: 1, parts: 1 },
    deadline: 3,
    requirements: [],
    choices: [
      {
        id: 'choice1',
        text: '认真指导并一起修复',
        effect: { parts: -1, time: -1, relationship: { characterId: 'apprentice', change: 20 } }
      },
      {
        id: 'choice2',
        text: '让她自己尝试，只做指导',
        effect: { time: -1, relationship: { characterId: 'apprentice', change: 10 } }
      }
    ]
  },
  {
    id: 'order4',
    clientId: 'merchant',
    title: '批量机芯清洁',
    description: '王商人有一批旧机芯需要清洁保养，量大但价格优惠。',
    difficulty: 2,
    reward: { money: 300, reputation: 10 },
    cost: { time: 2, parts: 0 },
    deadline: 4,
    requirements: [],
    choices: [
      {
        id: 'choice1',
        text: '接受全部订单',
        effect: { time: -2, money: 300, reputation: 10, relationship: { characterId: 'merchant', change: 10 } }
      },
      {
        id: 'choice2',
        text: '只接受一半',
        effect: { time: -1, money: 150, relationship: { characterId: 'merchant', change: 5 } }
      }
    ]
  },
  {
    id: 'order5',
    clientId: 'collector',
    title: '神秘天文钟',
    description: '林收藏家带来一件极其罕见的天文钟，结构复杂到无人能修复。',
    difficulty: 5,
    reward: { money: 1000, reputation: 50 },
    cost: { time: 5, parts: 4 },
    deadline: 8,
    requirements: [],
    choices: [
      {
        id: 'choice1',
        text: '接受挑战，潜心研究',
        effect: { parts: -4, time: -5, money: 1000, reputation: 50, relationship: { characterId: 'collector', change: 25 } }
      },
      {
        id: 'choice2',
        text: '推荐给其他师傅',
        effect: { reputation: -10, relationship: { characterId: 'collector', change: -15 } }
      }
    ]
  }
];

export const EVENTS: GameEvent[] = [
  {
    id: 'event1',
    title: '零件短缺',
    description: '市场上古董零件突然短缺，王商人的进货价格上涨了。',
    phase: 2,
    choices: [
      {
        id: 'choice1',
        text: '高价购买囤积',
        effect: { money: -200, parts: 3 }
      },
      {
        id: 'choice2',
        text: '暂时不买，等价格回落',
        effect: { parts: 0 }
      },
      {
        id: 'choice3',
        text: '和王商人商量赊账',
        effect: { parts: 2, relationship: { characterId: 'merchant', change: -10 } }
      }
    ]
  },
  {
    id: 'event2',
    title: '师傅病倒',
    description: '陈师父突然病倒了，需要有人照顾，店里的工作暂时停滞。',
    phase: 4,
    choices: [
      {
        id: 'choice1',
        text: '放下工作，悉心照顾',
        effect: { time: -2, relationship: { characterId: 'master', change: 30 } }
      },
      {
        id: 'choice2',
        text: '请小师妹照顾，自己继续工作',
        effect: { relationship: [{ characterId: 'master', change: 10 }, { characterId: 'apprentice', change: 15 }] }
      },
      {
        id: 'choice3',
        text: '花钱请护工',
        effect: { money: -150, relationship: { characterId: 'master', change: 5 } }
      }
    ]
  },
  {
    id: 'event3',
    title: '钟表展览',
    description: '城市将举办古董钟表大展，邀请你参加。这是提升名声的好机会。',
    phase: 3,
    choices: [
      {
        id: 'choice1',
        text: '花重金准备展品',
        effect: { money: -300, reputation: 40, time: -2 }
      },
      {
        id: 'choice2',
        text: '简单准备参加',
        effect: { money: -50, reputation: 15 }
      },
      {
        id: 'choice3',
        text: '不参加，专注工作',
        effect: { reputation: -5 }
      }
    ]
  },
  {
    id: 'event4',
    title: '小师妹的选择',
    description: '小师妹收到了大城市钟表学院的录取通知书，她在犹豫要不要去。',
    phase: 5,
    choices: [
      {
        id: 'choice1',
        text: '鼓励她去追求梦想',
        effect: { relationship: { characterId: 'apprentice', change: 25 } }
      },
      {
        id: 'choice2',
        text: '劝她留下继承店铺',
        effect: { relationship: [{ characterId: 'apprentice', change: -10 }, { characterId: 'master', change: 15 }] }
      },
      {
        id: 'choice3',
        text: '让她自己做决定',
        effect: { relationship: { characterId: 'apprentice', change: 10 } }
      }
    ]
  },
  {
    id: 'event5',
    title: '神秘委托',
    description: '一位匿名客人出价天价，请你修复一件来路不明的古钟。',
    phase: 6,
    choices: [
      {
        id: 'choice1',
        text: '接受委托，赚这笔钱',
        effect: { money: 800, reputation: -20 }
      },
      {
        id: 'choice2',
        text: '拒绝，坚守原则',
        effect: { reputation: 20 }
      }
    ]
  }
];

export const ENDINGS: Ending[] = [
  {
    id: 'ending_master',
    title: '一代宗师',
    description: '你继承了师父的衣钵，成为了远近闻名的钟表修复大师。',
    conditions: { minReputation: 80, minRelationship: { characterId: 'master', value: 80 }, completedOrders: 4 },
    epilogue: '许多年后，人们仍在谈论那位能让时光倒流的钟表师。你的徒弟传承了你的技艺，老字号店铺依然在街巷中静静屹立。'
  },
  {
    id: 'ending_wealth',
    title: '商业巨子',
    description: '你将钟表铺发展成了著名的古董钟表收藏与交易中心。',
    conditions: { minMoney: 2000, minRelationship: { characterId: 'merchant', value: 70 } },
    epilogue: '财富让你拥有了一切，但在深夜里，你偶尔会想念那些只专注于修复技艺的日子。不过，你从不后悔自己的选择。'
  },
  {
    id: 'ending_love',
    title: '神仙眷侣',
    description: '小师妹学成归来，你们一起经营着小小的钟表铺，过着幸福的生活。',
    conditions: { minRelationship: { characterId: 'apprentice', value: 90 } },
    epilogue: '钟表滴答，岁月静好。你们的爱情如同那些精密的机械，在时光的打磨下愈发珍贵动人。'
  },
  {
    id: 'ending_collector',
    title: '御用修复师',
    description: '你成为了林收藏家的私人钟表修复师，过着优渥的生活。',
    conditions: { minRelationship: { characterId: 'collector', value: 85 }, minMoney: 1000 },
    epilogue: '你住进了林家庄园的厢房，每天与珍贵的古董为伴。虽然失去了一些自由，但这或许就是你想要的生活。'
  },
  {
    id: 'ending_failure',
    title: '关门大吉',
    description: '经营不善，老钟表铺最终还是关门了。',
    conditions: { minMoney: -500 },
    epilogue: '你锁上了老店的门，最后看了一眼那块停摆的座钟。也许这条路本就不适合你，是时候开始新的生活了。'
  },
  {
    id: 'ending_normal',
    title: '平凡生活',
    description: '你维持着这家小小的钟表铺，过着平淡而安稳的日子。',
    conditions: {},
    epilogue: '钟表铺不大，但足够维持生计。每天听着滴答的钟声，你觉得这样的生活也挺好。平凡，也是一种幸福。'
  }
];

export const TUTORIAL_STEPS = [
  { title: '欢迎来到钟表铺', content: '你是这家百年钟表铺的新主人。在这里，你将修复古董钟表，处理各种订单，还要维护与客户的关系。' },
  { title: '资源管理', content: '注意管理你的资源：金钱💰用于购买零件，零件⚙️用于修复钟表，声望⭐影响你能接到的订单质量。' },
  { title: '时间系统', content: '每轮游戏有8个阶段，每个选择都会消耗时间。合理安排时间是成功的关键！' },
  { title: '角色关系', content: '与不同角色的关系会影响游戏走向，高好感度可能解锁特殊订单和隐藏结局。' },
  { title: '开始你的故事', content: '准备好了吗？点击开始，开启你的钟表修复师之旅！' }
];

export const getInitialState = () => ({
  phase: 1,
  maxPhase: 8,
  resources: {
    money: 500,
    parts: 5,
    reputation: 30,
    time: 8,
    maxTime: 8
  },
  characters: JSON.parse(JSON.stringify(CHARACTERS)),
  currentOrders: JSON.parse(JSON.stringify(ORDERS.slice(0, 3))),
  completedOrders: [],
  events: JSON.parse(JSON.stringify(EVENTS)),
  triggeredEvents: [],
  currentEvent: null,
  isPaused: false,
  isTutorial: true,
  tutorialStep: 0,
  cycle: 1,
  ending: null,
  showEnding: false,
  showCycleResult: false,
  message: null,
  selectedOrder: null,
  showOrderDetail: false
});
