<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  
  function getEndingIcon(endingId: string): string {
    switch (endingId) {
      case 'ending_master': return '🏆';
      case 'ending_wealth': return '💎';
      case 'ending_love': return '💕';
      case 'ending_collector': return '👑';
      case 'ending_failure': return '💔';
      default: return '🎭';
    }
  }
</script>

{#if $gameStore.showEnding && $gameStore.ending}
  <div class="overlay">
    <div class="modal">
      <div class="ending-icon">{getEndingIcon($gameStore.ending.id)}</div>
      <h2 class="ending-title">{$gameStore.ending.title}</h2>
      <p class="ending-description">{$gameStore.ending.description}</p>
      
      <div class="epilogue">
        <h3>尾声</h3>
        <p>{$gameStore.ending.epilogue}</p>
      </div>
      
      <div class="final-stats">
        <h3>最终成绩</h3>
        <div class="stats-grid">
          <div class="stat">
            <span class="stat-icon">💰</span>
            <span class="stat-label">最终金钱</span>
            <span class="stat-value">{$gameStore.resources.money}</span>
          </div>
          <div class="stat">
            <span class="stat-icon">⭐</span>
            <span class="stat-label">最终声望</span>
            <span class="stat-value">{$gameStore.resources.reputation}</span>
          </div>
          <div class="stat">
            <span class="stat-icon">📋</span>
            <span class="stat-label">完成订单</span>
            <span class="stat-value">{$gameStore.completedOrders.length}</span>
          </div>
          <div class="stat">
            <span class="stat-icon">🔄</span>
            <span class="stat-label">周目数</span>
            <span class="stat-value">{$gameStore.cycle}</span>
          </div>
        </div>
      </div>
      
      <div class="action-buttons">
        <button class="btn-primary" on:click={() => gameStore.showCycleResults()}>
          📊 查看周目结算
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 300;
    padding: 20px;
  }
  
  .modal {
    background: linear-gradient(135deg, #2c1810 0%, #4a2c1a 100%);
    border: 3px solid #8b5a2b;
    border-radius: 20px;
    max-width: 600px;
    width: 100%;
    padding: 40px;
    text-align: center;
    animation: endingIn 0.5s ease-out;
  }
  
  @keyframes endingIn {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  
  .ending-icon {
    font-size: 80px;
    margin-bottom: 20px;
    animation: bounce 1s ease-in-out infinite;
  }
  
  @keyframes bounce {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-10px); }
  }
  
  .ending-title {
    color: #f4d03f;
    margin: 0 0 12px 0;
    font-size: 28px;
    text-shadow: 0 2px 8px rgba(244, 208, 63, 0.4);
  }
  
  .ending-description {
    color: #c9b896;
    font-size: 16px;
    margin-bottom: 24px;
  }
  
  .epilogue {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 12px;
    padding: 20px;
    margin-bottom: 24px;
    text-align: left;
  }
  
  .epilogue h3 {
    color: #f4d03f;
    margin: 0 0 12px 0;
    font-size: 18px;
  }
  
  .epilogue p {
    color: #e8d5b7;
    line-height: 1.7;
    margin: 0;
    font-style: italic;
  }
  
  .final-stats {
    margin-bottom: 28px;
  }
  
  .final-stats h3 {
    color: #e8d5b7;
    margin: 0 0 16px 0;
    font-size: 18px;
  }
  
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }
  
  .stat {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 10px;
    padding: 16px;
  }
  
  .stat-icon {
    font-size: 28px;
    display: block;
    margin-bottom: 8px;
  }
  
  .stat-label {
    display: block;
    color: #a08060;
    font-size: 13px;
    margin-bottom: 4px;
  }
  
  .stat-value {
    display: block;
    color: #f4d03f;
    font-weight: 700;
    font-size: 20px;
  }
  
  .action-buttons {
    display: flex;
    justify-content: center;
  }
  
  .btn-primary {
    background: linear-gradient(135deg, #f4d03f 0%, #c9a227 100%);
    color: #2c1810;
    border: none;
    padding: 14px 40px;
    border-radius: 10px;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.3s;
  }
  
  .btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(244, 208, 63, 0.4);
  }
</style>
