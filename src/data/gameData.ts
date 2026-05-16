import type { Ingredient, Character, Order, GameEvent, Ending } from '../types/game';

export const INITIAL_INGREDIENTS: Ingredient[] = [
  {
    id: 'lemon',
    name: '柠檬',
    type: 'top',
    rarity: 'common',
    quantity: 10,
    buyPrice: 20,
    sellPrice: 10,
    description: '清新的柑橘香调，适合作为前调'
  },
  {
    id: 'bergamot',
    name: '佛手柑',
    type: 'top',
    rarity: 'common',
    quantity: 8,
    buyPrice: 25,
    sellPrice: 12,
    description: '优雅的柑橘香气，经典香水的首选'
  },
  {
    id: 'rose',
    name: '玫瑰',
    type: 'middle',
    rarity: 'rare',
    quantity: 5,
    buyPrice: 80,
    sellPrice: 40,
    description: '高贵的花香，香水之王'
  },
  {
    id: 'jasmine',
    name: '茉莉',
    type: 'middle',
    rarity: 'rare',
    quantity: 4,
    buyPrice: 90,
    sellPrice: 45,
    description: '浓郁的白花香气，迷人而神秘'
  },
  {
    id: 'sandalwood',
    name: '檀香',
    type: 'base',
    rarity: 'legendary',
    quantity: 2,
    buyPrice: 200,
    sellPrice: 100,
    description: '温暖的木质香调，持久而深邃'
  },
  {
    id: 'vanilla',
    name: '香草',
    type: 'base',
    rarity: 'common',
    quantity: 6,
    buyPrice: 35,
    sellPrice: 18,
    description: '甜蜜的美食调，增添温暖感'
  },
  {
    id: 'lavender',
    name: '薰衣草',
    type: 'middle',
    rarity: 'common',
    quantity: 7,
    buyPrice: 30,
    sellPrice: 15,
    description: '舒缓的草本香气，带来宁静'
  },
  {
    id: 'musk',
    name: '麝香',
    type: 'base',
    rarity: 'legendary',
    quantity: 1,
    buyPrice: 300,
    sellPrice: 150,
    description: '神秘的动物香调，极具诱惑力'
  }
];

export const INITIAL_CHARACTERS: Character[] = [
  {
    id: 'elena',
    name: '艾莲娜',
    role: '常客',
    affection: 30,
    relationshipLevel: 1,
    description: '一位优雅的女士，对香水有着独特的品味',
    avatar: '👩',
    dialogueHistory: []
  },
  {
    id: 'marcus',
    name: '马库斯',
    role: '香料供应商',
    affection: 20,
    relationshipLevel: 1,
    description: '经验丰富的香料商人，总能找到稀有原料',
    avatar: '👨',
    dialogueHistory: []
  },
  {
    id: 'sophia',
    name: '索菲亚',
    role: '竞争对手',
    affection: 10,
    relationshipLevel: 1,
    description: '隔壁香水店的老板，既是对手也是朋友',
    avatar: '👩‍🦰',
    dialogueHistory: []
  },
  {
    id: 'old_master',
    name: '老师傅',
    role: '调香导师',
    affection: 50,
    relationshipLevel: 2,
    description: '传说中的调香大师，偶尔会来指点',
    avatar: '👴',
    dialogueHistory: []
  }
];

export const INITIAL_ORDERS: Order[] = [
  {
    id: 'order_1',
    customerId: 'elena',
    customerName: '艾莲娜',
    title: '清新晨露香水',
    description: '想要一款清新的香水，适合早晨使用',
    requirements: {
      ingredientIds: ['lemon', 'lavender'],
      ingredientQuantities: [2, 2],
      energyCost: 10
    },
    reward: {
      gold: 150,
      reputation: 12,
      affection: { characterId: 'elena', amount: 8 }
    },
    acceptedAtDay: 0,
    deadlineDays: 3,
    difficulty: 'easy',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  },
  {
    id: 'order_2',
    customerId: 'marcus',
    customerName: '马库斯',
    title: '商人专属香水',
    description: '需要一款彰显身份的香水，适合商务场合',
    requirements: {
      ingredientIds: ['bergamot', 'sandalwood'],
      ingredientQuantities: [2, 1],
      energyCost: 15
    },
    reward: {
      gold: 280,
      reputation: 20,
      affection: { characterId: 'marcus', amount: 12 }
    },
    acceptedAtDay: 0,
    deadlineDays: 4,
    difficulty: 'medium',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  },
  {
    id: 'order_3',
    customerId: 'sophia',
    customerName: '索菲亚',
    title: '挑战款香水',
    description: '让我看看你的实力，做一款让我惊艳的香水',
    requirements: {
      ingredientIds: ['rose', 'jasmine', 'musk'],
      ingredientQuantities: [2, 2, 1],
      energyCost: 25
    },
    reward: {
      gold: 450,
      reputation: 35,
      affection: { characterId: 'sophia', amount: 25 }
    },
    acceptedAtDay: 0,
    deadlineDays: 6,
    difficulty: 'hard',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  },
  {
    id: 'order_4',
    customerId: 'elena',
    customerName: '艾莲娜',
    title: '浪漫约会香水',
    description: '为今晚的约会准备一款迷人的香水',
    requirements: {
      ingredientIds: ['rose', 'vanilla'],
      ingredientQuantities: [2, 2],
      energyCost: 12
    },
    reward: {
      gold: 180,
      reputation: 15,
      affection: { characterId: 'elena', amount: 10 }
    },
    acceptedAtDay: 0,
    deadlineDays: 2,
    difficulty: 'easy',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  },
  {
    id: 'order_5',
    customerId: 'old_master',
    customerName: '老师傅',
    title: '经典传承香水',
    description: '按照古法配方制作一款传统香水',
    requirements: {
      ingredientIds: ['sandalwood', 'jasmine', 'vanilla'],
      ingredientQuantities: [2, 2, 2],
      energyCost: 20
    },
    reward: {
      gold: 350,
      reputation: 30,
      affection: { characterId: 'old_master', amount: 20 }
    },
    acceptedAtDay: 0,
    deadlineDays: 5,
    difficulty: 'hard',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  }
];

export const ADDITIONAL_ORDERS: Order[] = [
  {
    id: 'order_extra_1',
    customerId: 'marcus',
    customerName: '马库斯',
    title: '供应商答谢礼',
    description: '为我的客户准备一批香水小样',
    requirements: {
      ingredientIds: ['bergamot', 'vanilla'],
      ingredientQuantities: [3, 3],
      energyCost: 18
    },
    reward: {
      gold: 220,
      reputation: 18,
      affection: { characterId: 'marcus', amount: 15 }
    },
    acceptedAtDay: 0,
    deadlineDays: 4,
    difficulty: 'medium',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  },
  {
    id: 'order_extra_2',
    customerId: 'sophia',
    customerName: '索菲亚',
    title: '友好竞争',
    description: '这次是合作订单，我们一起完成这个大单吧',
    requirements: {
      ingredientIds: ['lavender', 'rose', 'lemon'],
      ingredientQuantities: [3, 2, 2],
      energyCost: 22
    },
    reward: {
      gold: 380,
      reputation: 28,
      affection: { characterId: 'sophia', amount: 20 }
    },
    acceptedAtDay: 0,
    deadlineDays: 5,
    difficulty: 'medium',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  },
  {
    id: 'order_extra_3',
    customerId: 'elena',
    customerName: '艾莲娜',
    title: '晚宴定制香水',
    description: '为今晚的慈善晚宴定制一款独特的香水',
    requirements: {
      ingredientIds: ['jasmine', 'musk', 'vanilla'],
      ingredientQuantities: [2, 1, 2],
      energyCost: 20
    },
    reward: {
      gold: 320,
      reputation: 22,
      affection: { characterId: 'elena', amount: 15 }
    },
    acceptedAtDay: 0,
    deadlineDays: 3,
    difficulty: 'medium',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  },
  {
    id: 'order_extra_4',
    customerId: 'old_master',
    customerName: '老师傅',
    title: '传承配方复刻',
    description: '复刻一款失传的经典配方，这是对你技艺的考验',
    requirements: {
      ingredientIds: ['sandalwood', 'rose', 'jasmine', 'musk'],
      ingredientQuantities: [2, 2, 2, 1],
      energyCost: 30
    },
    reward: {
      gold: 500,
      reputation: 40,
      affection: { characterId: 'old_master', amount: 25 }
    },
    acceptedAtDay: 0,
    deadlineDays: 7,
    difficulty: 'hard',
    isCompleted: false,
    isAccepted: false,
    isFailed: false
  }
];

export const GAME_EVENTS: GameEvent[] = [
  {
    id: 'event_1',
    title: '客人的投诉',
    description: '一位客人怒气冲冲地走进店里，声称上次买的香水留香时间太短。你该如何应对？',
    type: 'complaint',
    phase: 1,
    choices: [
      {
        id: 'choice_1_1',
        text: '诚恳道歉并全额退款 (-50金币)',
        consequences: {
          resources: { gold: -50 },
          affection: { characterId: 'elena', amount: 8 }
        }
      },
      {
        id: 'choice_1_2',
        text: '解释香水特性并赠送小样 (+10声望)',
        consequences: {
          resources: { reputation: 10 },
          affection: { characterId: 'elena', amount: 12 }
        }
      },
      {
        id: 'choice_1_3',
        text: '拒绝退款，坚持产品没问题 (-20声望)',
        consequences: {
          resources: { reputation: -20 },
          affection: { characterId: 'elena', amount: -18 }
        }
      }
    ],
    characterId: 'elena',
    isTriggered: false
  },
  {
    id: 'event_2',
    title: '香料供应商的提议',
    description: '马库斯带来了一批稀有香料，问你是否愿意以优惠价格全部买下。',
    type: 'special',
    phase: 2,
    choices: [
      {
        id: 'choice_2_1',
        text: '全部买下，抓住机会 (-200金币, +3香料)',
        consequences: {
          resources: { gold: -200 },
          affection: { characterId: 'marcus', amount: 18 }
        }
      },
      {
        id: 'choice_2_2',
        text: '只买一部分，分散风险 (-80金币, +1香料)',
        consequences: {
          resources: { gold: -80 },
          affection: { characterId: 'marcus', amount: 8 }
        }
      },
      {
        id: 'choice_2_3',
        text: '婉拒，暂时不需要',
        consequences: {
          affection: { characterId: 'marcus', amount: -5 }
        }
      }
    ],
    characterId: 'marcus',
    isTriggered: false
  },
  {
    id: 'event_3',
    title: '竞争对手的挑战',
    description: '索菲亚来到店里，提出要和你进行一场调香比赛。',
    type: 'story',
    phase: 3,
    choices: [
      {
        id: 'choice_3_1',
        text: '接受挑战，全力以赴 (+30声望, -20精力)',
        consequences: {
          resources: { reputation: 30, energy: -20 },
          affection: { characterId: 'sophia', amount: 22 }
        }
      },
      {
        id: 'choice_3_2',
        text: '友好建议改为交流赛 (+15声望)',
        consequences: {
          resources: { reputation: 15 },
          affection: { characterId: 'sophia', amount: 18 }
        }
      },
      {
        id: 'choice_3_3',
        text: '拒绝挑战，专注做生意 (-10声望)',
        consequences: {
          resources: { reputation: -10 },
          affection: { characterId: 'sophia', amount: -12 }
        }
      }
    ],
    characterId: 'sophia',
    isTriggered: false
  },
  {
    id: 'event_4',
    title: '老师傅的指点',
    description: '老师傅偶然经过，看到你在调香，提出可以指导你一些独门技巧。',
    type: 'special',
    phase: 4,
    choices: [
      {
        id: 'choice_4_1',
        text: '虚心求教，认真学习 (+40声望, -30精力)',
        consequences: {
          resources: { energy: -30, reputation: 40 },
          affection: { characterId: 'old_master', amount: 25 }
        }
      },
      {
        id: 'choice_4_2',
        text: '感谢但表示自己摸索',
        consequences: {
          affection: { characterId: 'old_master', amount: -8 }
        }
      }
    ],
    characterId: 'old_master',
    isTriggered: false
  },
  {
    id: 'event_5',
    title: '市场波动',
    description: '最近香料市场价格波动剧烈，你听说明天可能会大幅涨价或降价。',
    type: 'random',
    phase: 2,
    choices: [
      {
        id: 'choice_5_1',
        text: '趁现在多囤货 (-100金币)',
        consequences: {
          resources: { gold: -100 }
        }
      },
      {
        id: 'choice_5_2',
        text: '先卖一部分观望 (+60金币)',
        consequences: {
          resources: { gold: 60 }
        }
      },
      {
        id: 'choice_5_3',
        text: '按兵不动，静观其变',
        consequences: {}
      }
    ],
    isTriggered: false
  },
  {
    id: 'event_6',
    title: '媒体采访',
    description: '当地一家生活杂志想采访你的香水工作室，这是提高知名度的好机会。',
    type: 'special',
    phase: 5,
    choices: [
      {
        id: 'choice_6_1',
        text: '精心准备，展示最好的一面 (+35声望, -25精力, -30金币)',
        consequences: {
          resources: { reputation: 35, energy: -25, gold: -30 }
        }
      },
      {
        id: 'choice_6_2',
        text: '简单接受，顺其自然 (+18声望, -10精力)',
        consequences: {
          resources: { reputation: 18, energy: -10 }
        }
      },
      {
        id: 'choice_6_3',
        text: '婉拒采访，太忙了 (-5声望)',
        consequences: {
          resources: { reputation: -5 }
        }
      }
    ],
    isTriggered: false
  },
  {
    id: 'event_7',
    title: '老顾客回访',
    description: '一位老顾客回来感谢你上次推荐的香水，说非常满意！',
    type: 'random',
    phase: 3,
    choices: [
      {
        id: 'choice_7_1',
        text: '赠送VIP会员卡，感谢支持 (+8声望, -20金币)',
        consequences: {
          resources: { reputation: 8, gold: -20 },
          affection: { characterId: 'elena', amount: 10 }
        }
      },
      {
        id: 'choice_7_2',
        text: '热情寒暄，赠送香水小样 (+5声望)',
        consequences: {
          resources: { reputation: 5 },
          affection: { characterId: 'elena', amount: 6 }
        }
      }
    ],
    characterId: 'elena',
    isTriggered: false
  }
];

export const ENDINGS: Ending[] = [
  {
    id: 'ending_1',
    title: '香水大师',
    description: '凭借精湛的技艺和良好的口碑，你的香水工作室成为了城市的标志性店铺。无数人慕名而来，你的名字被载入调香史册。',
    requirements: {
      minReputation: 100,
      minGold: 1000,
      completedOrders: 6
    },
    isGood: true,
    image: '🏆'
  },
  {
    id: 'ending_2',
    title: '商业巨头',
    description: '你不仅是一位出色的调香师，更是一位成功的商人。你的香水品牌风靡全城，分店即将开张。',
    requirements: {
      minGold: 1800,
      minReputation: 60
    },
    isGood: true,
    image: '💰'
  },
  {
    id: 'ending_3',
    title: '友谊长存',
    description: '在经营店铺的过程中，你与艾莲娜、马库斯等人结下了深厚的友谊。虽然不是最富有的，但你拥有最珍贵的人际关系。',
    requirements: {
      relationshipWith: { characterId: 'elena', minAffection: 70 }
    },
    isGood: true,
    image: '💕'
  },
  {
    id: 'ending_4',
    title: '亦敌亦友',
    description: '在与索菲亚的竞争与合作中，你们最终成为了最好的伙伴。两家店铺合并，成为城市最大的香水集团。',
    requirements: {
      relationshipWith: { characterId: 'sophia', minAffection: 60 },
      minReputation: 60
    },
    isGood: true,
    image: '🤝'
  },
  {
    id: 'ending_5',
    title: '传承者',
    description: '老师傅被你的诚意和天赋打动，决定将毕生绝学全部传授给你。你成为了新一代调香宗师，继续传承这门古老的艺术。',
    requirements: {
      relationshipWith: { characterId: 'old_master', minAffection: 70 },
      minReputation: 50
    },
    isGood: true,
    image: '🎓'
  },
  {
    id: 'ending_6',
    title: '勉强维持',
    description: '虽然遇到了不少困难，但你的小店还在勉强维持着。虽然不算成功，但至少你还在做自己喜欢的事情。',
    requirements: {
      minReputation: 30
    },
    isGood: false,
    image: '😐'
  },
  {
    id: 'ending_7',
    title: '黯然离场',
    description: '经营不善，口碑崩坏，你不得不关闭这家倾注心血的香水工作室。也许调香这条路并不适合你...',
    requirements: {},
    isGood: false,
    image: '😢'
  }
];

export const PHASE_NAMES: Record<number, string> = {
  0: '早晨',
  1: '上午',
  2: '下午',
  3: '傍晚',
  4: '夜晚'
};

export const MAX_DAYS = 10;
export const PHASES_PER_DAY = 5;

export const STARTING_GOLD = 300;
export const STARTING_REPUTATION = 50;
export const STARTING_ENERGY = 100;
export const MAX_ENERGY = 100;
export const ENERGY_RECOVER_PER_PHASE = 15;
