import { writable, get } from 'svelte/store';
import type { GameState, OrderChoice, EventChoice, Ending } from '../types/game';
import { getInitialState, ENDINGS, ORDERS } from '../data/gameData';

const STORAGE_KEY = 'clockmaker-save';

function createGameStore() {
  const initialState = loadGame() || getInitialState();
  const { subscribe, set, update } = writable<GameState>(initialState);

  function saveGame() {
    const state = get(gameStore);
    const saveData = {
      state,
      timestamp: Date.now(),
      cycle: state.cycle
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  }

  function loadGame(): GameState | null {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const data = JSON.parse(saved);
        return data.state;
      }
    } catch (e) {
      console.error('Failed to load game:', e);
    }
    return null;
  }

  function hasSaveGame(): boolean {
    return localStorage.getItem(STORAGE_KEY) !== null;
  }

  function clearSave() {
    localStorage.removeItem(STORAGE_KEY);
  }

  function resetGame() {
    set(getInitialState());
  }

  function newCycle() {
    update(state => {
      const newState = getInitialState();
      newState.cycle = state.cycle + 1;
      newState.isTutorial = false;
      return newState;
    });
  }

  function togglePause() {
    update(state => ({ ...state, isPaused: !state.isPaused }));
  }

  function nextTutorialStep() {
    update(state => {
      if (state.tutorialStep < 4) {
        return { ...state, tutorialStep: state.tutorialStep + 1 };
      } else {
        return { ...state, isTutorial: false };
      }
    });
  }

  function skipTutorial() {
    update(state => ({ ...state, isTutorial: false }));
  }

  function applyChoiceEffect(effect: any, state: GameState): GameState {
    let newState = { ...state };
    let newResources = { ...state.resources };
    let newCharacters = state.characters.map(c => ({ ...c }));

    if (effect.money) newResources.money += effect.money;
    if (effect.parts) newResources.parts += effect.parts;
    if (effect.reputation) newResources.reputation = Math.max(0, Math.min(100, newResources.reputation + effect.reputation));
    if (effect.time) newResources.time = Math.max(0, newResources.time + effect.time);

    if (effect.relationship) {
      const relationships = Array.isArray(effect.relationship) ? effect.relationship : [effect.relationship];
      for (const rel of relationships) {
        const charIndex = newCharacters.findIndex(c => c.id === rel.characterId);
        if (charIndex !== -1) {
          newCharacters[charIndex].relationship = Math.max(0, Math.min(
            newCharacters[charIndex].maxRelationship,
            newCharacters[charIndex].relationship + rel.change
          ));
        }
      }
    }

    newState.resources = newResources;
    newState.characters = newCharacters;
    return newState;
  }

  function selectOrder(order: any) {
    update(state => ({ ...state, selectedOrder: order, showOrderDetail: true }));
  }

  function closeOrderDetail() {
    update(state => ({ ...state, selectedOrder: null, showOrderDetail: false }));
  }

  function completeOrder(orderId: string, choice: OrderChoice) {
    update(state => {
      let newState = applyChoiceEffect(choice.effect, state);
      
      if (!choice.effect.money) {
        const order = state.currentOrders.find(o => o.id === orderId);
        if (order) {
          newState.resources.money += order.reward.money;
          newState.resources.reputation = Math.min(100, newState.resources.reputation + order.reward.reputation);
        }
      }

      newState.completedOrders = [...state.completedOrders, orderId];
      newState.currentOrders = state.currentOrders.filter(o => o.id !== orderId);
      newState.selectedOrder = null;
      newState.showOrderDetail = false;
      newState.message = '订单已完成！';

      const remainingOrders = ORDERS.filter(
        o => !newState.completedOrders.includes(o.id) && 
             !newState.currentOrders.find(co => co.id === o.id)
      );
      if (remainingOrders.length > 0 && newState.currentOrders.length < 3) {
        newState.currentOrders = [...newState.currentOrders, remainingOrders[0]];
      }

      return newState;
    });
    autoSave();
  }

  function checkPhaseEvent(state: GameState): GameState {
    const phaseEvent = state.events.find(
      e => e.phase === state.phase && !state.triggeredEvents.includes(e.id)
    );

    if (phaseEvent) {
      return {
        ...state,
        currentEvent: phaseEvent,
        triggeredEvents: [...state.triggeredEvents, phaseEvent.id]
      };
    }
    return state;
  }

  function handleEventChoice(choice: EventChoice) {
    update(state => {
      let newState = applyChoiceEffect(choice.effect, state);
      newState.currentEvent = null;
      newState.message = '事件已处理！';
      return newState;
    });
    autoSave();
  }

  function advancePhase() {
    update(state => {
      let newState = { ...state };
      
      if (state.phase >= state.maxPhase) {
        const ending = determineEnding(state);
        return { ...newState, ending, showEnding: true };
      }

      newState.phase = state.phase + 1;
      newState = checkPhaseEvent(newState);
      
      return newState;
    });
    autoSave();
  }

  function determineEnding(state: GameState): Ending {
    for (const ending of ENDINGS) {
      if (checkEndingConditions(ending, state)) {
        return ending;
      }
    }
    return ENDINGS[ENDINGS.length - 1];
  }

  function checkEndingConditions(ending: Ending, state: GameState): boolean {
    const cond = ending.conditions;
    
    if (cond.minMoney !== undefined && state.resources.money < cond.minMoney) return false;
    if (cond.minReputation !== undefined && state.resources.reputation < cond.minReputation) return false;
    if (cond.completedOrders !== undefined && state.completedOrders.length < cond.completedOrders) return false;
    
    if (cond.minRelationship) {
      const char = state.characters.find(c => c.id === cond.minRelationship!.characterId);
      if (!char || char.relationship < cond.minRelationship.value) return false;
    }
    
    return true;
  }

  function showCycleResults() {
    update(state => ({ ...state, showEnding: false, showCycleResult: true }));
  }

  function startNewCycle() {
    update(state => {
      const newState = getInitialState();
      newState.cycle = state.cycle + 1;
      newState.isTutorial = false;
      return newState;
    });
    clearSave();
  }

  function clearMessage() {
    update(state => ({ ...state, message: null }));
  }

  function buyParts() {
    update(state => {
      if (state.resources.money >= 100) {
        return {
          ...state,
          resources: {
            ...state.resources,
            money: state.resources.money - 100,
            parts: state.resources.parts + 2
          },
          message: '购买了2个零件！'
        };
      }
      return { ...state, message: '金钱不足！' };
    });
  }

  function autoSave() {
    setTimeout(() => saveGame(), 100);
  }

  function loadState(state: GameState) {
    set(state);
  }

  return {
    subscribe,
    saveGame,
    loadGame,
    hasSaveGame,
    clearSave,
    resetGame,
    newCycle,
    togglePause,
    nextTutorialStep,
    skipTutorial,
    selectOrder,
    closeOrderDetail,
    completeOrder,
    handleEventChoice,
    loadState,
    advancePhase,
    showCycleResults,
    startNewCycle,
    clearMessage,
    buyParts
  };
}

export const gameStore = createGameStore();
