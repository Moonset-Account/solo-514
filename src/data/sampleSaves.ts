import type { GameState } from '../types/game';

import beginnerSaveData from '../../saves/新手存档_第3阶段.json';
import masterSaveData from '../../saves/大师存档_第7阶段.json';

export const sampleSave1: GameState = beginnerSaveData.state as GameState;
export const sampleSave2: GameState = masterSaveData.state as GameState;

export function injectSampleSaves() {
  const save1 = {
    state: sampleSave1,
    timestamp: Date.now() - 86400000,
    cycle: 1
  };
  const save2 = {
    state: sampleSave2,
    timestamp: Date.now() - 3600000,
    cycle: 2
  };
  
  localStorage.setItem('clockmaker_save_新手存档', JSON.stringify(save1));
  localStorage.setItem('clockmaker_save_大师存档', JSON.stringify(save2));
}
