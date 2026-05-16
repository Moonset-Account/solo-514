<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import type { Character } from '../types/game';
  
  function getRelationshipColor(relationship: number): string {
    if (relationship >= 80) return '#4a7c59';
    if (relationship >= 60) return '#f4d03f';
    if (relationship >= 40) return '#e67e22';
    return '#c0392b';
  }
  
  function getRelationshipLabel(relationship: number): string {
    if (relationship >= 80) return '亲密无间';
    if (relationship >= 60) return '友好往来';
    if (relationship >= 40) return '普通交情';
    return '关系冷淡';
  }
</script>

<div class="character-panel">
  <h3>人物关系</h3>
  <div class="character-list">
    {#each $gameStore.characters as character}
      <div class="character-card">
        <div class="character-avatar">{character.avatar}</div>
        <div class="character-info">
          <div class="character-name">{character.name}</div>
          <div class="character-title">{character.title}</div>
          <div class="relationship-bar">
            <div 
              class="relationship-fill" 
              style="width: {character.relationship}%; background: {getRelationshipColor(character.relationship)}"
            ></div>
          </div>
          <div class="relationship-label">{getRelationshipLabel(character.relationship)}</div>
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  .character-panel {
    background: linear-gradient(135deg, #2c1810 0%, #3d2215 100%);
    border: 2px solid #8b5a2b;
    border-radius: 12px;
    padding: 20px;
  }
  
  h3 {
    color: #f4d03f;
    margin: 0 0 16px 0;
    font-size: 18px;
  }
  
  .character-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  
  .character-card {
    display: flex;
    gap: 12px;
    padding: 12px;
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    transition: all 0.3s;
  }
  
  .character-card:hover {
    background: rgba(0, 0, 0, 0.3);
    transform: translateX(4px);
  }
  
  .character-avatar {
    font-size: 36px;
    width: 48px;
    height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(139, 90, 43, 0.3);
    border-radius: 50%;
  }
  
  .character-info {
    flex: 1;
  }
  
  .character-name {
    color: #e8d5b7;
    font-weight: 600;
    font-size: 15px;
    margin-bottom: 2px;
  }
  
  .character-title {
    color: #a08060;
    font-size: 12px;
    margin-bottom: 8px;
  }
  
  .relationship-bar {
    height: 6px;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 3px;
    overflow: hidden;
    margin-bottom: 4px;
  }
  
  .relationship-fill {
    height: 100%;
    border-radius: 3px;
    transition: all 0.3s;
  }
  
  .relationship-label {
    font-size: 11px;
    color: #a08060;
    text-align: right;
  }
</style>
