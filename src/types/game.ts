export interface Ingredient {
  id: string;
  name: string;
  type: 'top' | 'middle' | 'base';
  rarity: 'common' | 'rare' | 'legendary';
  quantity: number;
  buyPrice: number;
  sellPrice: number;
  description: string;
}

export interface Resources {
  gold: number;
  reputation: number;
  ingredients: Ingredient[];
  energy: number;
  maxEnergy: number;
}

export interface Character {
  id: string;
  name: string;
  role: string;
  affection: number;
  relationshipLevel: number;
  description: string;
  avatar: string;
  dialogueHistory: string[];
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  description: string;
  requirements: {
    ingredientIds: string[];
    ingredientQuantities: number[];
    energyCost: number;
  };
  reward: {
    gold: number;
    reputation: number;
    affection?: { characterId: string; amount: number };
  };
  acceptedAtDay: number;
  deadlineDays: number;
  difficulty: 'easy' | 'medium' | 'hard';
  isCompleted: boolean;
  isAccepted: boolean;
  isFailed: boolean;
}

export interface Choice {
  id: string;
  text: string;
  consequences: {
    resources?: Partial<Resources>;
    affection?: { characterId: string; amount: number };
    nextEventId?: string;
    endingId?: string;
  };
}

export interface GameEvent {
  id: string;
  title: string;
  description: string;
  type: 'random' | 'story' | 'complaint' | 'special';
  phase: number;
  choices: Choice[];
  characterId?: string;
  isTriggered: boolean;
}

export interface Ending {
  id: string;
  title: string;
  description: string;
  requirements: {
    minReputation?: number;
    minGold?: number;
    relationshipWith?: { characterId: string; minAffection: number };
    completedOrders?: number;
  };
  isGood: boolean;
  image: string;
}

export interface GameStats {
  totalOrdersCompleted: number;
  totalOrdersFailed: number;
  totalGoldEarned: number;
  totalGoldSpent: number;
  totalEventsTriggered: number;
  highestReputation: number;
  lowestReputation: number;
  playthroughCount: number;
  totalPlayTime: number;
  totalIngredientsBought: number;
  totalIngredientsSold: number;
}

export interface SaveData {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  currentDay: number;
  currentPhase: number;
  resources: Resources;
  characters: Character[];
  orders: Order[];
  events: GameEvent[];
  stats: GameStats;
  currentEndingId: string | null;
  isPaused: boolean;
  tutorialCompleted: boolean;
}

export type GamePhase = 'morning' | 'afternoon' | 'evening' | 'night';

export interface GameContextType {
  saveData: SaveData | null;
  isLoading: boolean;
  startNewGame: () => void;
  loadGame: (saveId: string) => void;
  saveGame: (name?: string) => void;
  autoSave: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  advancePhase: () => void;
  acceptOrder: (orderId: string) => void;
  completeOrder: (orderId: string) => boolean;
  canCompleteOrder: (orderId: string) => { canComplete: boolean; reason: string };
  makeChoice: (eventId: string, choiceId: string) => void;
  updateResources: (changes: Partial<Resources>) => void;
  updateAffection: (characterId: string, amount: number) => void;
  buyIngredient: (ingredientId: string, quantity: number) => boolean;
  sellIngredient: (ingredientId: string, quantity: number) => boolean;
  getAllSaves: () => SaveData[];
  deleteSave: (saveId: string) => void;
  showTutorial: boolean;
  setShowTutorial: (show: boolean) => void;
  completeTutorial: () => void;
  currentEvent: GameEvent | null;
  setCurrentEvent: (event: GameEvent | null) => void;
  showModal: string | null;
  setShowModal: (modal: string | null) => void;
  getOrderDaysRemaining: (order: Order) => number;
  refreshOrders: () => void;
}
