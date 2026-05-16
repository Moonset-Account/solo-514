<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import type { OrderChoice } from '../types/game';
  
  $: order = $gameStore.selectedOrder;
  $: show = $gameStore.showOrderDetail && order;
  
  function close() {
    gameStore.closeOrderDetail();
  }
  
  function selectChoice(choice: OrderChoice) {
    gameStore.completeOrder(order!.id, choice);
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

{#if show}
  <div class="overlay" on:click={close}>
    <div class="modal" on:click|stopPropagation>
      <div class="modal-header">
        <h2>{order!.title}</h2>
        <button class="close-btn" on:click={close}>×</button>
      </div>
      
      <div class="modal-body">
        <p class="description">{order!.description}</p>
        
        <div class="stats-grid">
          <div class="stat-card">
            <span class="stat-icon">💰</span>
            <span class="stat-label">金钱奖励</span>
            <span class="stat-value">+{order!.reward.money}</span>
          </div>
          <div class="stat-card">
            <span class="stat-icon">⭐</span>
            <span class="stat-label">声望奖励</span>
            <span class="stat-value">+{order!.reward.reputation}</span>
          </div>
          <div class="stat-card">
            <span class="stat-icon">🕐</span>
            <span class="stat-label">时间消耗</span>
            <span class="stat-value">-{order!.cost.time}</span>
          </div>
          <div class="stat-card">
            <span class="stat-icon">⚙️</span>
            <span class="stat-label">零件消耗</span>
            <span class="stat-value">-{order!.cost.parts}</span>
          </div>
        </div>
        
        <div class="choices-section">
          <h3>选择处理方式</h3>
          <div class="choices-list">
            {#each order!.choices as choice}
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
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.8);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
    padding: 20px;
  }
  
  .modal {
    background: linear-gradient(135deg, #2c1810 0%, #3d2215 100%);
    border: 3px solid #8b5a2b;
    border-radius: 16px;
    max-width: 600px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
  }
  
  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px 24px;
    border-bottom: 2px solid rgba(139, 90, 43, 0.5);
  }
  
  h2 {
    color: #f4d03f;
    margin: 0;
    font-size: 22px;
  }
  
  .close-btn {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: none;
    background: rgba(139, 90, 43, 0.3);
    color: #e8d5b7;
    font-size: 24px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
  }
  
  .close-btn:hover {
    background: rgba(192, 57, 43, 0.5);
  }
  
  .modal-body {
    padding: 24px;
  }
  
  .description {
    color: #c9b896;
    line-height: 1.6;
    margin-bottom: 24px;
  }
  
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    margin-bottom: 24px;
  }
  
  .stat-card {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    padding: 12px;
    text-align: center;
  }
  
  .stat-icon {
    font-size: 24px;
    display: block;
    margin-bottom: 4px;
  }
  
  .stat-label {
    display: block;
    color: #a08060;
    font-size: 12px;
    margin-bottom: 4px;
  }
  
  .stat-value {
    display: block;
    color: #f4d03f;
    font-weight: 700;
    font-size: 16px;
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
