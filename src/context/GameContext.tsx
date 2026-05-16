import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { SaveData, GameContextType, Resources, GameEvent, Order } from '../types/game';
import {
  INITIAL_INGREDIENTS,
  INITIAL_CHARACTERS,
  INITIAL_ORDERS,
  ADDITIONAL_ORDERS,
  GAME_EVENTS,
  ENDINGS,
  MAX_DAYS,
  PHASES_PER_DAY,
  STARTING_GOLD,
  STARTING_REPUTATION,
  STARTING_ENERGY,
  MAX_ENERGY,
  ENERGY_RECOVER_PER_PHASE
} from '../data/gameData';

const GameContext = createContext<GameContextType | undefined>(undefined);

const STORAGE_KEY = 'perfume_shop_saves';
const AUTOSAVE_KEY = 'perfume_shop_autosave';
const TUTORIAL_COMPLETE_KEY = 'perfume_shop_tutorial_complete';

const createInitialSaveData = (): SaveData => {
  const now = new Date().toISOString();
  return {
    id: `save_${Date.now()}`,
    name: '新游戏',
    createdAt: now,
    updatedAt: now,
    currentDay: 1,
    currentPhase: 0,
    resources: {
      gold: STARTING_GOLD,
      reputation: STARTING_REPUTATION,
      ingredients: JSON.parse(JSON.stringify(INITIAL_INGREDIENTS)),
      energy: STARTING_ENERGY,
      maxEnergy: MAX_ENERGY
    },
    characters: JSON.parse(JSON.stringify(INITIAL_CHARACTERS)),
    orders: JSON.parse(JSON.stringify(INITIAL_ORDERS)),
    events: JSON.parse(JSON.stringify(GAME_EVENTS)),
    stats: {
      totalOrdersCompleted: 0,
      totalOrdersFailed: 0,
      totalGoldEarned: 0,
      totalGoldSpent: 0,
      totalEventsTriggered: 0,
      highestReputation: STARTING_REPUTATION,
      lowestReputation: STARTING_REPUTATION,
      playthroughCount: 1,
      totalPlayTime: 0,
      totalIngredientsBought: 0,
      totalIngredientsSold: 0
    },
    currentEndingId: null,
    isPaused: false,
    tutorialCompleted: localStorage.getItem(TUTORIAL_COMPLETE_KEY) === 'true'
  };
};

const getInitialSaveData = (): SaveData => {
  try {
    const autosave = localStorage.getItem(AUTOSAVE_KEY);
    if (autosave) {
      return JSON.parse(autosave);
    }
  } catch {
    // Invalid JSON, create new
  }
  const initial = createInitialSaveData();
  localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(initial));
  return initial;
};

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [saveData, setSaveData] = useState<SaveData>(getInitialSaveData);
  const [currentEvent, setCurrentEvent] = useState<GameEvent | null>(null);
  const [showModal, setShowModal] = useState<string | null>(null);

  const getAllSaves = useCallback((): SaveData[] => {
    try {
      const saves = localStorage.getItem(STORAGE_KEY);
      return saves ? JSON.parse(saves) : [];
    } catch {
      return [];
    }
  }, []);

  const saveToStorage = useCallback((data: SaveData) => {
    const saves = getAllSaves();
    const existingIndex = saves.findIndex(s => s.id === data.id);
    if (existingIndex >= 0) {
      saves[existingIndex] = data;
    } else {
      saves.push(data);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(data));
  }, [getAllSaves]);

  const startNewGame = useCallback(() => {
    const newSave = createInitialSaveData();
    setSaveData(newSave);
    setCurrentEvent(null);
    setShowModal(null);
    saveToStorage(newSave);
  }, [saveToStorage]);

  const loadGame = useCallback((saveId: string) => {
    const saves = getAllSaves();
    const save = saves.find(s => s.id === saveId);
    if (save) {
      setSaveData(save);
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(save));
      setCurrentEvent(null);
      setShowModal(null);
    }
  }, [getAllSaves]);

  const saveGame = useCallback((name?: string) => {
    if (!saveData) return;
    const updated = {
      ...saveData,
      name: name || saveData.name,
      updatedAt: new Date().toISOString()
    };
    setSaveData(updated);
    saveToStorage(updated);
  }, [saveData, saveToStorage]);

  const autoSave = useCallback(() => {
    if (saveData) {
      const updated = { ...saveData, updatedAt: new Date().toISOString() };
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(updated));
    }
  }, [saveData]);

  const deleteSave = useCallback((saveId: string) => {
    const saves = getAllSaves().filter(s => s.id !== saveId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
    if (saveData?.id === saveId) {
      localStorage.removeItem(AUTOSAVE_KEY);
    }
  }, [getAllSaves, saveData]);

  const pauseGame = useCallback(() => {
    if (saveData) {
      setSaveData({ ...saveData, isPaused: true });
    }
  }, [saveData]);

  const resumeGame = useCallback(() => {
    if (saveData) {
      setSaveData({ ...saveData, isPaused: false });
    }
  }, [saveData]);

  const updateResources = useCallback((changes: Partial<Resources>) => {
    if (!saveData) return;
    setSaveData(prev => {
      if (!prev) return prev;
      const newResources = { ...prev.resources };
      
      if (changes.gold !== undefined) {
        newResources.gold = Math.max(0, newResources.gold + changes.gold);
      }
      if (changes.reputation !== undefined) {
        newResources.reputation = Math.max(0, Math.min(200, newResources.reputation + changes.reputation));
      }
      if (changes.energy !== undefined) {
        newResources.energy = Math.max(0, Math.min(newResources.maxEnergy, newResources.energy + changes.energy));
      }
      if (changes.ingredients) {
        newResources.ingredients = changes.ingredients;
      }

      const newStats = { ...prev.stats };
      if (changes.gold) {
        if (changes.gold > 0) {
          newStats.totalGoldEarned += changes.gold;
        } else {
          newStats.totalGoldSpent += Math.abs(changes.gold);
        }
      }
      newStats.highestReputation = Math.max(newStats.highestReputation, newResources.reputation);
      newStats.lowestReputation = Math.min(newStats.lowestReputation, newResources.reputation);

      return { ...prev, resources: newResources, stats: newStats };
    });
  }, [saveData]);

  const updateAffection = useCallback((characterId: string, amount: number) => {
    if (!saveData) return;
    setSaveData(prev => {
      if (!prev) return prev;
      const newCharacters = prev.characters.map(char => {
        if (char.id === characterId) {
          const newAffection = Math.max(0, Math.min(100, char.affection + amount));
          const newLevel = Math.floor(newAffection / 25) + 1;
          return { ...char, affection: newAffection, relationshipLevel: newLevel };
        }
        return char;
      });
      return { ...prev, characters: newCharacters };
    });
  }, [saveData]);

  const buyIngredient = useCallback((ingredientId: string, quantity: number): boolean => {
    if (!saveData) return false;
    const ingredient = saveData.resources.ingredients.find(i => i.id === ingredientId);
    if (!ingredient) return false;

    const totalCost = ingredient.buyPrice * quantity;
    if (saveData.resources.gold < totalCost) return false;

    setSaveData(prev => {
      if (!prev) return prev;
      const newIngredients = prev.resources.ingredients.map(i => 
        i.id === ingredientId ? { ...i, quantity: i.quantity + quantity } : i
      );
      const newStats = {
        ...prev.stats,
        totalGoldSpent: prev.stats.totalGoldSpent + totalCost,
        totalIngredientsBought: prev.stats.totalIngredientsBought + quantity
      };
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: prev.resources.gold - totalCost,
          ingredients: newIngredients
        },
        stats: newStats
      };
    });
    return true;
  }, [saveData]);

  const sellIngredient = useCallback((ingredientId: string, quantity: number): boolean => {
    if (!saveData) return false;
    const ingredient = saveData.resources.ingredients.find(i => i.id === ingredientId);
    if (!ingredient || ingredient.quantity < quantity) return false;

    const totalGain = ingredient.sellPrice * quantity;

    setSaveData(prev => {
      if (!prev) return prev;
      const newIngredients = prev.resources.ingredients.map(i => 
        i.id === ingredientId ? { ...i, quantity: i.quantity - quantity } : i
      );
      const newStats = {
        ...prev.stats,
        totalGoldEarned: prev.stats.totalGoldEarned + totalGain,
        totalIngredientsSold: prev.stats.totalIngredientsSold + quantity
      };
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: prev.resources.gold + totalGain,
          ingredients: newIngredients
        },
        stats: newStats
      };
    });
    return true;
  }, [saveData]);

  const acceptOrder = useCallback((orderId: string) => {
    if (!saveData) return;
    setSaveData(prev => {
      if (!prev) return prev;
      const newOrders = prev.orders.map(order => 
        order.id === orderId ? { ...order, isAccepted: true, acceptedAtDay: prev.currentDay } : order
      );
      return { ...prev, orders: newOrders };
    });
  }, [saveData]);

  const getOrderDaysRemaining = useCallback((order: Order): number => {
    if (!saveData || !order.isAccepted) return order.deadlineDays;
    return Math.max(0, order.deadlineDays - (saveData.currentDay - order.acceptedAtDay));
  }, [saveData]);

  const canCompleteOrder = useCallback((orderId: string): { canComplete: boolean; reason: string } => {
    if (!saveData) return { canComplete: false, reason: '游戏未加载' };
    
    const order = saveData.orders.find(o => o.id === orderId);
    if (!order) return { canComplete: false, reason: '订单不存在' };
    if (!order.isAccepted) return { canComplete: false, reason: '请先接受订单' };
    if (order.isCompleted) return { canComplete: false, reason: '订单已完成' };
    if (order.isFailed) return { canComplete: false, reason: '订单已过期' };

    const daysRemaining = getOrderDaysRemaining(order);
    if (daysRemaining <= 0) {
      return { canComplete: false, reason: '订单已过期' };
    }

    for (let i = 0; i < order.requirements.ingredientIds.length; i++) {
      const ingredientId = order.requirements.ingredientIds[i];
      const requiredQuantity = order.requirements.ingredientQuantities[i];
      const ingredient = saveData.resources.ingredients.find(ing => ing.id === ingredientId);
      
      if (!ingredient || ingredient.quantity < requiredQuantity) {
        const ingredientName = INITIAL_INGREDIENTS.find(ing => ing.id === ingredientId)?.name || ingredientId;
        return { canComplete: false, reason: `${ingredientName}不足：需要${requiredQuantity}，当前${ingredient?.quantity || 0}` };
      }
    }

    if (saveData.resources.energy < order.requirements.energyCost) {
      return { canComplete: false, reason: `精力不足：需要${order.requirements.energyCost}，当前${saveData.resources.energy}` };
    }

    return { canComplete: true, reason: '' };
  }, [saveData, getOrderDaysRemaining]);

  const completeOrder = useCallback((orderId: string): boolean => {
    const { canComplete } = canCompleteOrder(orderId);
    if (!canComplete || !saveData) return false;

    const order = saveData.orders.find(o => o.id === orderId)!;
    
    setSaveData(prev => {
      if (!prev) return prev;
      
      const newIngredients = [...prev.resources.ingredients];
      for (let i = 0; i < order.requirements.ingredientIds.length; i++) {
        const ingredientId = order.requirements.ingredientIds[i];
        const requiredQuantity = order.requirements.ingredientQuantities[i];
        const idx = newIngredients.findIndex(ing => ing.id === ingredientId);
        if (idx >= 0) {
          newIngredients[idx] = { ...newIngredients[idx], quantity: newIngredients[idx].quantity - requiredQuantity };
        }
      }

      const newOrders = prev.orders.map(o => 
        o.id === orderId ? { ...o, isCompleted: true } : o
      );

      const newStats = {
        ...prev.stats,
        totalOrdersCompleted: prev.stats.totalOrdersCompleted + 1,
        totalGoldEarned: prev.stats.totalGoldEarned + order.reward.gold
      };

      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: prev.resources.gold + order.reward.gold,
          reputation: Math.min(200, prev.resources.reputation + order.reward.reputation),
          energy: prev.resources.energy - order.requirements.energyCost,
          ingredients: newIngredients
        },
        orders: newOrders,
        stats: newStats
      };
    });

    if (order.reward.affection) {
      updateAffection(order.reward.affection.characterId, order.reward.affection.amount);
    }

    return true;
  }, [canCompleteOrder, saveData, updateAffection]);

  const makeChoice = useCallback((eventId: string, choiceId: string) => {
    if (!saveData) return;
    const event = saveData.events.find(e => e.id === eventId);
    if (!event) return;

    const choice = event.choices.find(c => c.id === choiceId);
    if (!choice) return;

    if (choice.consequences.resources) {
      updateResources(choice.consequences.resources);
    }
    if (choice.consequences.affection) {
      updateAffection(
        choice.consequences.affection.characterId,
        choice.consequences.affection.amount
      );
    }

    setSaveData(prev => {
      if (!prev) return prev;
      const newEvents = prev.events.map(e => 
        e.id === eventId ? { ...e, isTriggered: true } : e
      );
      const newStats = {
        ...prev.stats,
        totalEventsTriggered: prev.stats.totalEventsTriggered + 1
      };
      return { ...prev, events: newEvents, stats: newStats };
    });

    setCurrentEvent(null);
  }, [saveData, updateResources, updateAffection]);

  const refreshOrders = useCallback(() => {
    if (!saveData) return;
    const unacceptedCount = saveData.orders.filter(o => !o.isAccepted && !o.isCompleted && !o.isFailed).length;
    if (unacceptedCount < 3) {
      setSaveData(prev => {
        if (!prev) return prev;
        const newOrders = [...prev.orders];
        for (const order of ADDITIONAL_ORDERS) {
          if (!newOrders.find(o => o.id === order.id)) {
            newOrders.push({ ...order, acceptedAtDay: prev.currentDay });
            break;
          }
        }
        return { ...prev, orders: newOrders };
      });
    }
  }, [saveData]);

  const checkEnding = useCallback((data: SaveData): string | null => {
    const totalPhases = (data.currentDay - 1) * PHASES_PER_DAY + data.currentPhase;
    const maxPhases = MAX_DAYS * PHASES_PER_DAY;
    
    if (totalPhases >= maxPhases || data.resources.reputation <= 0) {
      for (const ending of ENDINGS) {
        let meetsRequirements = true;
        
        if (ending.requirements.minReputation && data.resources.reputation < ending.requirements.minReputation) {
          meetsRequirements = false;
        }
        if (ending.requirements.minGold && data.resources.gold < ending.requirements.minGold) {
          meetsRequirements = false;
        }
        if (ending.requirements.completedOrders && data.stats.totalOrdersCompleted < ending.requirements.completedOrders) {
          meetsRequirements = false;
        }
        if (ending.requirements.relationshipWith) {
          const char = data.characters.find(c => c.id === ending.requirements.relationshipWith!.characterId);
          if (!char || char.affection < ending.requirements.relationshipWith.minAffection) {
            meetsRequirements = false;
          }
        }
        
        if (meetsRequirements) {
          return ending.id;
        }
      }
      return 'ending_7';
    }
    return null;
  }, []);

  const advancePhase = useCallback(() => {
    if (!saveData || saveData.isPaused) return;

    setSaveData(prev => {
      if (!prev) return prev;
      
      let newPhase = prev.currentPhase + 1;
      let newDay = prev.currentDay;
      
      if (newPhase >= PHASES_PER_DAY) {
        newPhase = 0;
        newDay += 1;
      }

      const newEnergy = Math.min(prev.resources.maxEnergy, prev.resources.energy + ENERGY_RECOVER_PER_PHASE);

      const newOrders = prev.orders.map(order => {
        if (order.isAccepted && !order.isCompleted && !order.isFailed) {
          const daysRemaining = order.deadlineDays - (newDay - order.acceptedAtDay);
          if (daysRemaining <= 0) {
            return { ...order, isFailed: true };
          }
        }
        return order;
      });

      const failedCount = newOrders.filter(o => o.isFailed && !prev.orders.find(po => po.id === o.id)?.isFailed).length;

      const newReputation = Math.max(0, prev.resources.reputation - failedCount * 15);

      const newStats = {
        ...prev.stats,
        totalOrdersFailed: prev.stats.totalOrdersFailed + failedCount
      };

      return {
        ...prev,
        currentDay: newDay,
        currentPhase: newPhase,
        resources: { ...prev.resources, energy: newEnergy, reputation: newReputation },
        orders: newOrders,
        stats: newStats
      };
    });

    setTimeout(() => {
      if (saveData) {
        const untriggeredEvents = saveData.events.filter(e => !e.isTriggered);
        const phaseEvents = untriggeredEvents.filter(e => e.phase <= saveData.currentPhase);
        const randomChance = Math.random();
        
        if (phaseEvents.length > 0 && randomChance > 0.45) {
          const randomEvent = phaseEvents[Math.floor(Math.random() * phaseEvents.length)];
          setCurrentEvent(randomEvent);
        }

        refreshOrders();

        const ending = checkEnding(saveData);
        if (ending) {
          setSaveData(prev => prev ? { ...prev, currentEndingId: ending } : prev);
          setShowModal('ending');
        }
      }
    }, 100);
  }, [saveData, checkEnding, refreshOrders]);

  const completeTutorial = useCallback(() => {
    localStorage.setItem(TUTORIAL_COMPLETE_KEY, 'true');
    setSaveData(prev => prev ? { ...prev, tutorialCompleted: true } : prev);
  }, []);

  useEffect(() => {
    if (saveData && !saveData.isPaused) {
      const interval = setInterval(autoSave, 30000);
      return () => clearInterval(interval);
    }
  }, [saveData, autoSave]);

  return (
    <GameContext.Provider
      value={{
        saveData,
        isLoading: false,
        startNewGame,
        loadGame,
        saveGame,
        autoSave,
        pauseGame,
        resumeGame,
        advancePhase,
        acceptOrder,
        completeOrder,
        canCompleteOrder,
        makeChoice,
        updateResources,
        updateAffection,
        buyIngredient,
        sellIngredient,
        getAllSaves,
        deleteSave,
        showTutorial: saveData ? !saveData.tutorialCompleted : false,
        setShowTutorial: (show: boolean) => {
          if (!show) {
            completeTutorial();
          }
        },
        completeTutorial,
        currentEvent,
        setCurrentEvent,
        showModal,
        setShowModal,
        getOrderDaysRemaining,
        refreshOrders
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useGame = () => {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
