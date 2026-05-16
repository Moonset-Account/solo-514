<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import type { EventChoice } from '../types/game';
  
  function selectChoice(choice: EventChoice) {
    gameStore.handleEventChoice(choice);
  }
  
  function formatEffect(effect: any): string {
    let parts: string[] = [];
    if (effect.money) parts.push(`金钱 ${effect.money > 0 ? '+' : ''}${effect.money}`);
    if (effect.parts) parts.push(`零件 ${effect.parts > 0 ? '+' : ''}${effect.parts}`);
    if (effect.reputation) parts.push(`声望 ${effect.reputation > 0 ? '+' : ''}${effect.reputation}`);
    if (effect.time) parts.push(`时间 ${effect.time}`);
    if (effect.relationship) parts.push(`关系变化`);
    return parts.join('，');
  }
</script>

{#if $gameStore.currentEvent}
  <div class="overlay">
    <div class="modal">
      <div class="event-icon">📜</div>
      <h2>{$gameStore.currentEvent.title}</h2>
      <p class="event-description">{$gameStore.currentEvent.description}</p>
      
      <div class="choices-section">
        <h3>做出你的选择</h3>
        <div class="choices-list">
          {#each $gameStore.currentEvent.choices as choice}
            <button class="choice-btn" on:click={() => selectChoice(choice)}>
              <span class="choice-text">{choice.text}</span>
              {#if formatEffect(choice.effect)}
                <span class="choice-effect">({formatEffect(choice.effect)})</span>
              {/if}
            </button>
          {/each}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.85);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 200;
    padding: 20px;
  }
  
  .modal {
    background: linear-gradient(135deg, #2c1810 0%, #4a2c1a 100%);
    border: 3px solid #8b5a2b;
    border-radius: 16px;
    max-width: 500px;
    width: 100%;
    padding: 32px;
    text-align: center;
    animation: modalIn 0.3s ease-out;
  }
  
  @keyframes modalIn {
    from {
      opacity: 0;
      transform: scale(0.9);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  
  .event-icon {
    font-size: 64px;
    margin-bottom: 16px;
  }
  
  h2 {
    color: #f4d03f;
    margin: 0 0 16px 0;
    font-size: 24px;
  }
  
  .event-description {
    color: #c9b896;
    line-height: 1.7;
    margin-bottom: 24px;
    font-size: 15px;
  }
  
  .choices-section h3 {
    color: #e8d5b7;
    margin: 0 0 16px 0;
    font-size: 18px;
  }
  
  .choices-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  
  .choice-btn {
    background: linear-gradient(135deg, #4a2c1a 0%, #5c4033 100%);
    border: 2px solid #8b5a2b;
    border-radius: 10px;
    padding: 14px 20px;
    text-align: left;
    cursor: pointer;
    transition: all 0.3s;
    width: 100%;
  }
  
  .choice-btn:hover {
    border-color: #f4d03f;
    transform: translateX(4px);
    box-shadow: 0 4px 12px rgba(244, 208, 63, 0.2);
  }
  
  .choice-text {
    display: block;
    color: #e8d5b7;
    font-weight: 600;
    font-size: 15px;
    margin-bottom: 4px;
  }
  
  .choice-effect {
    display: block;
    color: #a08060;
    font-size: 12px;
  }
</style>
