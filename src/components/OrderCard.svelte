<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import type { Order } from '../types/game';
  
  export let order: Order;
  
  function getDifficultyStars(difficulty: number): string {
    return '⭐'.repeat(difficulty);
  }
  
  function handleClick() {
    gameStore.selectOrder(order);
  }
</script>

<div class="order-card" on:click={handleClick}>
  <div class="order-header">
    <h4>{order.title}</h4>
    <span class="difficulty">{getDifficultyStars(order.difficulty)}</span>
  </div>
  <p class="order-description">{order.description}</p>
  <div class="order-details">
    <div class="detail-row">
      <span class="detail-label">奖励:</span>
      <span class="detail-value">💰{order.reward.money} ⭐{order.reward.reputation}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">消耗:</span>
      <span class="detail-value">🕐{order.cost.time} ⚙️{order.cost.parts}</span>
    </div>
  </div>
  <div class="order-footer">
    <span class="deadline">截止: 第{order.deadline}阶段</span>
    <button class="view-btn">查看详情 →</button>
  </div>
</div>

<style>
  .order-card {
    background: linear-gradient(135deg, #3d2215 0%, #4a2c1a 100%);
    border: 2px solid #8b5a2b;
    border-radius: 12px;
    padding: 16px;
    cursor: pointer;
    transition: all 0.3s;
  }
  
  .order-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
    border-color: #f4d03f;
  }
  
  .order-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }
  
  h4 {
    color: #f4d03f;
    margin: 0;
    font-size: 16px;
  }
  
  .difficulty {
    font-size: 12px;
    color: #ffd700;
  }
  
  .order-description {
    color: #c9b896;
    font-size: 13px;
    line-height: 1.5;
    margin-bottom: 12px;
  }
  
  .order-details {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    padding: 10px;
    margin-bottom: 12px;
  }
  
  .detail-row {
    display: flex;
    justify-content: space-between;
    margin-bottom: 4px;
  }
  
  .detail-row:last-child {
    margin-bottom: 0;
  }
  
  .detail-label {
    color: #a08060;
    font-size: 12px;
  }
  
  .detail-value {
    color: #e8d5b7;
    font-size: 12px;
    font-weight: 600;
  }
  
  .order-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  
  .deadline {
    color: #e67e22;
    font-size: 12px;
  }
  
  .view-btn {
    background: transparent;
    border: 1px solid #8b5a2b;
    color: #f4d03f;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
    transition: all 0.2s;
  }
  
  .view-btn:hover {
    background: rgba(139, 90, 43, 0.3);
  }
</style>
