<script lang="ts">
  import { gameStore } from '../stores/gameStore';

  function formatRelationshipLevel(value: number): string {
    if (value >= 80) return '亲密无间';
    if (value >= 60) return '友好往来';
    if (value >= 40) return '普通交情';
    return '关系冷淡';
  }

  function getRelationshipColor(value: number): string {
    if (value >= 80) return '#27ae60';
    if (value >= 60) return '#f4d03f';
    if (value >= 40) return '#e67e22';
    return '#c0392b';
  }
</script>

{#if $gameStore.showCycleResult}
  <div class="overlay">
    <div class="summary-modal">
      <div class="summary-header">
        <div class="badge">第 {$gameStore.cycle} 周目</div>
        <h2>📊 周目结算</h2>
      </div>

      <div class="summary-section">
        <h3>🎯 达成结局</h3>
        <div class="ending-card">
          <span class="ending-icon">
            {#if $gameStore.ending?.id === 'ending_master'}🏆
            {:else if $gameStore.ending?.id === 'ending_wealth'}💎
            {:else if $gameStore.ending?.id === 'ending_love'}💕
            {:else if $gameStore.ending?.id === 'ending_collector'}👑
            {:else if $gameStore.ending?.id === 'ending_failure'}💔
            {:else}🎭
            {/if}
          </span>
          <div class="ending-info">
            <span class="ending-title">{$gameStore.ending?.title}</span>
            <p class="ending-desc">{$gameStore.ending?.description}</p>
          </div>
        </div>
      </div>

      <div class="summary-section">
        <h3>💰 最终资源</h3>
        <div class="resource-grid">
          <div class="resource-item">
            <span class="resource-icon">💰</span>
            <span class="resource-label">金钱</span>
            <span class="resource-value">{$gameStore.resources.money}</span>
          </div>
          <div class="resource-item">
            <span class="resource-icon">⚙️</span>
            <span class="resource-label">零件</span>
            <span class="resource-value">{$gameStore.resources.parts}</span>
          </div>
          <div class="resource-item">
            <span class="resource-icon">⭐</span>
            <span class="resource-label">声望</span>
            <span class="resource-value">{$gameStore.resources.reputation}</span>
          </div>
          <div class="resource-item">
            <span class="resource-icon">📋</span>
            <span class="resource-label">完成订单</span>
            <span class="resource-value">{$gameStore.completedOrders.length}</span>
          </div>
        </div>
      </div>

      <div class="summary-section">
        <h3>👥 角色关系</h3>
        <div class="character-list">
          {#each $gameStore.characters as char}
            <div class="character-item">
              <span class="char-avatar">{char.avatar}</span>
              <div class="char-info">
                <span class="char-name">{char.name}</span>
                <span class="char-level" style="color: {getRelationshipColor(char.relationship)}">
                  {formatRelationshipLevel(char.relationship)}
                </span>
              </div>
              <div class="char-bar">
                <div 
                  class="char-bar-fill" 
                  style="width: {char.relationship}%; background: {getRelationshipColor(char.relationship)}"
                ></div>
              </div>
            </div>
          {/each}
        </div>
      </div>

      <div class="summary-actions">
        <button class="action-btn secondary" on:click={() => gameStore.resetGame()}>
          🏠 返回主界面
        </button>
        <button class="action-btn primary" on:click={() => gameStore.startNewCycle()}>
          ➡️ 开始第 {$gameStore.cycle + 1} 周目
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
    z-index: 400;
    padding: 20px;
    overflow-y: auto;
  }

  .summary-modal {
    background: linear-gradient(135deg, #2c1810 0%, #3d2215 100%);
    border: 3px solid #8b5a2b;
    border-radius: 20px;
    max-width: 600px;
    width: 100%;
    padding: 32px;
    animation: slideIn 0.5s ease-out;
  }

  @keyframes slideIn {
    from {
      opacity: 0;
      transform: translateY(30px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .summary-header {
    text-align: center;
    margin-bottom: 28px;
  }

  .badge {
    display: inline-block;
    background: linear-gradient(135deg, #8b5a2b 0%, #a0522d 100%);
    color: #fff;
    padding: 6px 16px;
    border-radius: 20px;
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 12px;
  }

  .summary-header h2 {
    color: #f4d03f;
    margin: 0;
    font-size: 28px;
  }

  .summary-section {
    margin-bottom: 24px;
  }

  .summary-section h3 {
    color: #e8d5b7;
    margin: 0 0 14px 0;
    font-size: 18px;
    padding-bottom: 10px;
    border-bottom: 2px solid rgba(139, 90, 43, 0.3);
  }

  .ending-card {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px;
    background: rgba(244, 208, 63, 0.1);
    border: 2px solid rgba(244, 208, 63, 0.3);
    border-radius: 12px;
  }

  .ending-icon {
    font-size: 48px;
  }

  .ending-info {
    flex: 1;
  }

  .ending-title {
    display: block;
    color: #f4d03f;
    font-weight: 700;
    font-size: 18px;
    margin-bottom: 4px;
  }

  .ending-desc {
    color: #c9b896;
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
  }

  .resource-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }

  .resource-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 16px;
    background: rgba(0, 0, 0, 0.2);
    border-radius: 12px;
    border: 1px solid rgba(139, 90, 43, 0.3);
  }

  .resource-icon {
    font-size: 28px;
    margin-bottom: 8px;
  }

  .resource-label {
    color: #a08060;
    font-size: 13px;
    margin-bottom: 4px;
  }

  .resource-value {
    color: #f4d03f;
    font-weight: 700;
    font-size: 20px;
  }

  .character-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .character-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    background: rgba(0, 0, 0, 0.2);
    border-radius: 10px;
  }

  .char-avatar {
    font-size: 28px;
  }

  .char-info {
    flex: 1;
  }

  .char-name {
    display: block;
    color: #e8d5b7;
    font-weight: 600;
    font-size: 15px;
    margin-bottom: 2px;
  }

  .char-level {
    font-size: 12px;
    font-weight: 600;
  }

  .char-bar {
    width: 100px;
    height: 8px;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 4px;
    overflow: hidden;
  }

  .char-bar-fill {
    height: 100%;
    border-radius: 4px;
    transition: width 0.3s;
  }

  .summary-actions {
    display: flex;
    gap: 12px;
    margin-top: 8px;
  }

  .action-btn {
    flex: 1;
    padding: 14px 20px;
    border-radius: 10px;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: all 0.3s;
  }

  .action-btn.primary {
    background: linear-gradient(135deg, #f4d03f 0%, #c9a227 100%);
    color: #2c1810;
  }

  .action-btn.primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(244, 208, 63, 0.4);
  }

  .action-btn.secondary {
    background: rgba(139, 90, 43, 0.3);
    color: #e8d5b7;
    border: 2px solid #8b5a2b;
  }

  .action-btn.secondary:hover {
    background: rgba(139, 90, 43, 0.5);
  }
</style>
