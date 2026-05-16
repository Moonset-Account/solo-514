<script lang="ts">
  import { gameStore } from './stores/gameStore';
  import Tutorial from './components/Tutorial.svelte';
  import ResourcePanel from './components/ResourcePanel.svelte';
  import CharacterPanel from './components/CharacterPanel.svelte';
  import OrderCard from './components/OrderCard.svelte';
  import OrderDetail from './components/OrderDetail.svelte';
  import EventModal from './components/EventModal.svelte';
  import EndingScreen from './components/EndingScreen.svelte';
  import CycleSummary from './components/CycleSummary.svelte';
  import PauseMenu from './components/PauseMenu.svelte';
  import MessageToast from './components/MessageToast.svelte';
  import ClockGame from './components/ClockGame.svelte';
  import { injectSampleSaves } from './data/sampleSaves';
  
  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && !$gameStore.isTutorial) {
      gameStore.togglePause();
    }
  }
</script>

<svelte:window on:keydown={handleKeydown} />

<div class="game-container">
  <header class="game-header">
    <div class="header-left">
      <span class="game-title">⏰ 古董钟表铺</span>
      <span class="cycle-badge">第 {$gameStore.cycle} 周目</span>
    </div>
    <div class="header-right">
      <button class="pause-btn" on:click={() => gameStore.togglePause()} title="按 ESC 暂停">
        ⏸️ 暂停
      </button>
    </div>
  </header>

  <main class="game-main">
    <aside class="left-panel">
      <ResourcePanel />
      <CharacterPanel />
    </aside>

    <section class="center-panel">
      <ClockGame />
      <div class="orders-header">
        <h2>📋 当前订单</h2>
        <span class="order-count">{$gameStore.currentOrders.length} 个待处理</span>
      </div>
      
      <div class="orders-grid">
        {#each $gameStore.currentOrders as order (order.id)}
          <OrderCard {order} />
        {/each}
        
        {#if $gameStore.currentOrders.length === 0}
          <div class="empty-orders">
            <span class="empty-icon">📭</span>
            <p>暂无新订单</p>
            <p class="hint">推进时间以接收新订单</p>
          </div>
        {/if}
      </div>
      
      <div class="action-bar">
        <button class="advance-btn" on:click={() => gameStore.advancePhase()}>
          ⏭️ 推进到下一阶段
        </button>
        <span class="phase-indicator">
          阶段 {$gameStore.phase} / {$gameStore.maxPhase}
        </span>
      </div>
    </section>

    <aside class="right-panel">
      <div class="info-card">
        <h3>💡 游戏提示</h3>
        <ul class="tips-list">
          <li>合理分配时间和零件资源</li>
          <li>与重要角色保持良好关系</li>
          <li>每个阶段可能触发特殊事件</li>
          <li>不同选择会导向不同结局</li>
          <li>按 ESC 键可以暂停游戏</li>
        </ul>
      </div>
      
      <div class="progress-card">
        <h3>📊 本周目进度</h3>
        <div class="progress-item">
          <span class="progress-label">已完成订单</span>
          <span class="progress-value">{$gameStore.completedOrders.length}</span>
        </div>
        <div class="progress-bar-full">
          <div 
            class="progress-fill" 
            style="width: {($gameStore.phase / $gameStore.maxPhase) * 100}%"
          ></div>
        </div>
      </div>
      
      <div class="info-card">
        <h3>🎮 开发者工具</h3>
        <button class="tool-btn" on:click={injectSampleSaves}>
          📁 注入示例存档
        </button>
      </div>
    </aside>
  </main>
</div>

<Tutorial />
<OrderDetail />
<EventModal />
<EndingScreen />
<CycleSummary />
<PauseMenu />
<MessageToast />

<style>
  .game-container {
    min-height: 100vh;
    background: linear-gradient(135deg, #1a0f0a 0%, #2c1810 50%, #1a0f0a 100%);
  }
  
  .game-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 32px;
    background: rgba(44, 24, 16, 0.9);
    border-bottom: 2px solid #8b5a2b;
    position: sticky;
    top: 0;
    z-index: 50;
  }
  
  .header-left {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  
  .game-title {
    color: #f4d03f;
    font-size: 22px;
    font-weight: 700;
  }
  
  .cycle-badge {
    background: linear-gradient(135deg, #8b5a2b 0%, #a0522d 100%);
    color: #fff;
    padding: 6px 14px;
    border-radius: 20px;
    font-size: 13px;
    font-weight: 600;
  }
  
  .pause-btn {
    background: rgba(139, 90, 43, 0.3);
    border: 1px solid #8b5a2b;
    color: #e8d5b7;
    padding: 10px 20px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s;
  }
  
  .pause-btn:hover {
    background: rgba(139, 90, 43, 0.5);
    border-color: #f4d03f;
  }
  
  .game-main {
    display: grid;
    grid-template-columns: 280px 1fr 280px;
    gap: 24px;
    padding: 24px;
    max-width: 1600px;
    margin: 0 auto;
    min-height: calc(100vh - 80px);
  }
  
  .left-panel, .right-panel {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  
  .center-panel {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  
  .orders-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    background: linear-gradient(135deg, #2c1810 0%, #3d2215 100%);
    border: 2px solid #8b5a2b;
    border-radius: 12px;
  }
  
  .orders-header h2 {
    color: #f4d03f;
    margin: 0;
    font-size: 20px;
  }
  
  .order-count {
    color: #a08060;
    font-size: 14px;
  }
  
  .orders-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 16px;
  }
  
  .empty-orders {
    grid-column: 1 / -1;
    text-align: center;
    padding: 60px 20px;
    background: rgba(44, 24, 16, 0.5);
    border: 2px dashed #5c4033;
    border-radius: 12px;
  }
  
  .empty-icon {
    font-size: 48px;
    display: block;
    margin-bottom: 12px;
  }
  
  .empty-orders p {
    color: #a08060;
    margin: 4px 0;
  }
  
  .hint {
    font-size: 13px;
    color: #6b5344;
  }
  
  .action-bar {
    margin-top: auto;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 20px;
    padding: 20px;
    background: linear-gradient(135deg, #2c1810 0%, #3d2215 100%);
    border: 2px solid #8b5a2b;
    border-radius: 12px;
  }
  
  .advance-btn {
    background: linear-gradient(135deg, #f4d03f 0%, #c9a227 100%);
    color: #2c1810;
    border: none;
    padding: 14px 32px;
    border-radius: 10px;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.3s;
  }
  
  .advance-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(244, 208, 63, 0.4);
  }
  
  .phase-indicator {
    color: #e8d5b7;
    font-size: 14px;
    font-weight: 600;
  }
  
  .info-card, .progress-card {
    background: linear-gradient(135deg, #2c1810 0%, #3d2215 100%);
    border: 2px solid #8b5a2b;
    border-radius: 12px;
    padding: 20px;
  }
  
  .info-card h3, .progress-card h3 {
    color: #f4d03f;
    margin: 0 0 16px 0;
    font-size: 18px;
  }
  
  .tips-list {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  
  .tips-list li {
    color: #c9b896;
    font-size: 13px;
    padding: 8px 0;
    border-bottom: 1px solid rgba(92, 64, 51, 0.5);
    line-height: 1.5;
  }
  
  .tips-list li:last-child {
    border-bottom: none;
  }
  
  .progress-item {
    display: flex;
    justify-content: space-between;
    margin-bottom: 12px;
  }
  
  .progress-label {
    color: #a08060;
    font-size: 14px;
  }
  
  .progress-value {
    color: #f4d03f;
    font-weight: 700;
    font-size: 16px;
  }
  
  .progress-bar-full {
    height: 10px;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 5px;
    overflow: hidden;
  }
  
  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #f4d03f 0%, #ffd700 100%);
    border-radius: 5px;
    transition: width 0.5s ease-out;
  }
  
  .tool-btn {
    width: 100%;
    background: linear-gradient(135deg, #5c4033 0%, #4a2c1a 100%);
    border: 2px solid #8b5a2b;
    border-radius: 8px;
    padding: 12px 16px;
    color: #e8d5b7;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s;
  }
  
  .tool-btn:hover {
    border-color: #f4d03f;
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(244, 208, 63, 0.2);
  }
</style>
