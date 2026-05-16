<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import SaveManager from './SaveManager.svelte';

  let showSaveManager = false;
</script>

{#if $gameStore.isPaused}
  <div class="overlay">
    <div class="modal">
      <div class="pause-icon">⏸️</div>
      <h2>游戏暂停</h2>
      
      <div class="menu-buttons">
        <button class="menu-btn" on:click={() => gameStore.togglePause()}>
          <span class="btn-icon">▶️</span>
          继续游戏
        </button>
        <button class="menu-btn" on:click={() => showSaveManager = true}>
          <span class="btn-icon">📁</span>
          存档管理
        </button>
        <button class="menu-btn" on:click={() => { gameStore.saveGame(); gameStore.togglePause(); }}>
          <span class="btn-icon">💾</span>
          保存游戏
        </button>
        <button class="menu-btn danger" on:click={() => gameStore.startNewCycle()}>
          <span class="btn-icon">🔄</span>
          重新开始
        </button>
      </div>
    </div>
  </div>

  {#if showSaveManager}
    <SaveManager onClose={() => showSaveManager = false} />
  {/if}
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.85);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 500;
    padding: 20px;
  }
  
  .modal {
    background: linear-gradient(135deg, #2c1810 0%, #4a2c1a 100%);
    border: 3px solid #8b5a2b;
    border-radius: 16px;
    max-width: 400px;
    width: 100%;
    padding: 32px;
    text-align: center;
  }
  
  .pause-icon {
    font-size: 64px;
    margin-bottom: 16px;
  }
  
  h2 {
    color: #f4d03f;
    margin: 0 0 24px 0;
    font-size: 24px;
  }
  
  .menu-buttons {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  
  .menu-btn {
    background: linear-gradient(135deg, #4a2c1a 0%, #5c4033 100%);
    border: 2px solid #8b5a2b;
    border-radius: 10px;
    padding: 14px 24px;
    color: #e8d5b7;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
  
  .menu-btn:hover {
    border-color: #f4d03f;
    transform: translateX(4px);
    box-shadow: 0 4px 12px rgba(244, 208, 63, 0.2);
  }
  
  .menu-btn.danger:hover {
    border-color: #e74c3c;
    box-shadow: 0 4px 12px rgba(231, 76, 60, 0.2);
  }
  
  .btn-icon {
    font-size: 20px;
  }
</style>
