export interface Character {
  id: string;
  name: string;
  title: string;
  description: string;
  relationship: number;
  maxRelationship: number;
  traits: string[];
  avatar: string;
}

export interface Order {
  id: string;
  clientId: string;
  title: string;
  description: string;
  difficulty: number;
  reward: {
    money: number;
    reputation: number;
  };
  cost: {
    time: number;
    parts: number;
  };
  deadline: number;
  requirements: string[];
  choices: OrderChoice[];
}

export interface RelationshipChange {
  characterId: string;
  change: number;
}

export interface OrderChoice {
  id: string;
  text: string;
  effect: {
    money?: number;
    reputation?: number;
    parts?: number;
    time?: number;
    relationship?: RelationshipChange | RelationshipChange[];
    event?: string;
  };
}

export interface Resource {
  money: number;
  parts: number;
  reputation: number;
  time: number;
  maxTime: number;
}

export interface GameEvent {
  id: string;
  title: string;
  description: string;
  phase: number;
  choices: EventChoice[];
  conditions?: EventCondition;
}

export interface EventChoice {
  id: string;
  text: string;
  effect: {
    money?: number;
    reputation?: number;
    parts?: number;
    time?: number;
    relationship?: RelationshipChange | RelationshipChange[];
    ending?: string;
  };
}

export interface EventCondition {
  minMoney?: number;
  minReputation?: number;
  minRelationship?: { characterId: string; value: number };
  phase?: number;
}

export interface Ending {
  id: string;
  title: string;
  description: string;
  conditions: EndingCondition;
  epilogue: string;
}

export interface EndingCondition {
  minMoney?: number;
  minReputation?: number;
  minRelationship?: { characterId: string; value: number };
  completedOrders?: number;
}

export interface GameState {
  phase: number;
  maxPhase: number;
  resources: Resource;
  characters: Character[];
  currentOrders: Order[];
  completedOrders: string[];
  events: GameEvent[];
  triggeredEvents: string[];
  currentEvent: GameEvent | null;
  isPaused: boolean;
  isTutorial: boolean;
  tutorialStep: number;
  cycle: number;
  ending: Ending | null;
  showEnding: boolean;
  showCycleResult: boolean;
  message: string | null;
  selectedOrder: Order | null;
  showOrderDetail: boolean;
}

export interface SaveData {
  state: GameState;
  timestamp: number;
  cycle: number;
}
