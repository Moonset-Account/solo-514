<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  
  function buyParts() {
    gameStore.buyParts();
  }
</script>

<div class="resource-panel">
  <h3>资源</h3>
  <div class="resources">
    <div class="resource-item">
      <span class="icon">💰</span>
      <span class="label">金钱</span>
      <span class="value">{$gameStore.resources.money}</span>
    </div>
    <div class="resource-item">
      <span class="icon">⚙️</span>
      <span class="label">零件</span>
      <span class="value">{$gameStore.resources.parts}</span>
      <button class="buy-btn" on:click={buyParts} title="花费100金币购买2个零件">+</button>
    </div>
    <div class="resource-item">
      <span class="icon">⭐</span>
      <span class="label">声望</span>
      <div class="progress-bar">
        <div class="progress-fill" style="width: {$gameStore.resources.reputation}%"></div>
      </div>
      <span class="value-small">{$gameStore.resources.reputation}</span>
    </div>
  </div>
  
  <div class="phase-info">
    <div class="phase-display">
      <span class="phase-label">阶段</span>
      <span class="phase-value">{$gameStore.phase} / {$gameStore.maxPhase}</span>
    </div>
    <div class="time-display">
      <span class="time-label">剩余时间</span>
      <span class="time-value">{$gameStore.resources.time} 🕐</span>
    </div>
  </div>
</div>

<style>
  .resource-panel {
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
  
  .resources {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  
  .resource-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
  }
  
  .icon {
    font-size: 20px;
  }
  
  .label {
    color: #e8d5b7;
    font-size: 14px;
    flex: 1;
  }
  
  .value {
    color: #f4d03f;
    font-weight: 700;
    font-size: 18px;
  }
  
  .value-small {
    color: #f4d03f;
    font-weight: 600;
    font-size: 14px;
    min-width: 30px;
    text-align: right;
  }
  
  .buy-btn {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: none;
    background: #4a7c59;
    color: white;
    font-size: 16px;
    font-weight: bold;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
  }
  
  .buy-btn:hover {
    background: #5a9c69;
    transform: scale(1.1);
  }
  
  .progress-bar {
    flex: 1;
    height: 8px;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 4px;
    overflow: hidden;
  }
  
  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #f4d03f 0%, #ffd700 100%);
    border-radius: 4px;
    transition: width 0.3s;
  }
  
  .phase-info {
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid rgba(139, 90, 43, 0.5);
    display: flex;
    justify-content: space-between;
  }
  
  .phase-display, .time-display {
    text-align: center;
  }
  
  .phase-label, .time-label {
    display: block;
    color: #a08060;
    font-size: 12px;
    margin-bottom: 4px;
  }
  
  .phase-value, .time-value {
    color: #f4d03f;
    font-weight: 700;
    font-size: 16px;
  }
</style>
