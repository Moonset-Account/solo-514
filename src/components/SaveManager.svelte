<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import type { GameState } from '../types/game';

  export let onClose: () => void;
  let saves: Array<{ name: string; data: GameState; timestamp: number }> = [];
  let saveName = '';
  let message = '';
  let messageType = 'success';

  function loadSaves() {
    saves = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('clockmaker_save_')) {
        try {
          const item = localStorage.getItem(key);
          if (item) {
            const saveData = JSON.parse(item);
            saves.push({
              name: key.replace('clockmaker_save_', ''),
              data: saveData.state,
              timestamp: saveData.timestamp
            });
          }
        } catch (e) {
          console.error('Failed to load save:', e);
        }
      }
    }
    saves.sort((a, b) => b.timestamp - a.timestamp);
  }

  function createSave() {
    if (!saveName.trim()) {
      showMessage('请输入存档名称', 'error');
      return;
    }
    
    const state = $gameStore;
    const saveData = {
      state,
      timestamp: Date.now(),
      cycle: state.cycle
    };
    
    localStorage.setItem(`clockmaker_save_${saveName.trim()}`, JSON.stringify(saveData));
    showMessage('存档成功！', 'success');
    saveName = '';
    loadSaves();
  }

  function loadSave(name: string) {
    const item = localStorage.getItem(`clockmaker_save_${name}`);
    if (item) {
      const saveData = JSON.parse(item);
      gameStore.loadState(saveData.state);
      showMessage(`已加载存档: ${name}`, 'success');
      setTimeout(() => onClose(), 500);
    }
  }

  function deleteSave(name: string) {
    if (confirm(`确定要删除存档 "${name}" 吗？`)) {
      localStorage.removeItem(`clockmaker_save_${name}`);
      showMessage('存档已删除', 'success');
      loadSaves();
    }
  }

  function quickSave() {
    const state = $gameStore;
    const saveData = {
      state,
      timestamp: Date.now(),
      cycle: state.cycle
    };
    localStorage.setItem('clockmaker_save', JSON.stringify(saveData));
    showMessage('快速存档成功！', 'success');
  }

  function quickLoad() {
    const item = localStorage.getItem('clockmaker_save');
    if (item) {
      const saveData = JSON.parse(item);
      gameStore.loadState(saveData.state);
      showMessage('快速读档成功！', 'success');
      setTimeout(() => onClose(), 500);
    } else {
      showMessage('没有找到快速存档', 'error');
    }
  }

  function showMessage(msg: string, type: string) {
    message = msg;
    messageType = type;
    setTimeout(() => message = '', 2000);
  }

  function formatDate(timestamp: number): string {
    return new Date(timestamp).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  loadSaves();
</script>

<div class="overlay" on:click={onClose}>
  <div class="modal" on:click|stopPropagation>
    <div class="modal-header">
      <h2>💾 存档管理</h2>
      <button class="close-btn" on:click={onClose}>×</button>
    </div>

    {#if message}
      <div class="message {messageType}">
        {message}
      </div>
    {/if}

    <div class="quick-actions">
      <button class="quick-btn" on:click={quickSave}>
        ⚡ 快速存档
      </button>
      <button class="quick-btn" on:click={quickLoad}>
        📂 快速读档
      </button>
    </div>

    <div class="create-save">
      <h3>新建存档</h3>
      <div class="input-row">
        <input
          type="text"
          bind:value={saveName}
          placeholder="输入存档名称..."
          maxlength="20"
          on:keydown={(e) => e.key === 'Enter' && createSave()}
        />
        <button class="create-btn" on:click={createSave}>保存</button>
      </div>
    </div>

    <div class="saves-list">
      <h3>我的存档 ({saves.length})</h3>
      {#if saves.length === 0}
        <div class="empty-saves">
          <span class="empty-icon">📭</span>
          <p>还没有存档</p>
        </div>
      {:else}
        <div class="saves-grid">
          {#each saves as save}
            <div class="save-card">
              <div class="save-info">
                <span class="save-name">{save.name}</span>
                <span class="save-date">{formatDate(save.timestamp)}</span>
                <div class="save-stats">
                  <span>周目 {save.data.cycle}</span>
                  <span>阶段 {save.data.phase}</span>
                  <span>💰 {save.data.resources.money}</span>
                </div>
              </div>
              <div class="save-actions">
                <button class="action-btn load" on:click={() => loadSave(save.name)}>加载</button>
                <button class="action-btn delete" on:click={() => deleteSave(save.name)}>删除</button>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>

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
    background: linear-gradient(135deg, #2c1810 0%, #3d2215 100%);
    border: 3px solid #8b5a2b;
    border-radius: 16px;
    max-width: 600px;
    width: 100%;
    max-height: 80vh;
    overflow-y: auto;
  }

  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px 24px;
    border-bottom: 2px solid rgba(139, 90, 43, 0.5);
    position: sticky;
    top: 0;
    background: inherit;
    z-index: 10;
  }

  h2 {
    color: #f4d03f;
    margin: 0;
    font-size: 22px;
  }

  h3 {
    color: #e8d5b7;
    margin: 0 0 12px 0;
    font-size: 16px;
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

  .message {
    margin: 16px 24px 0;
    padding: 12px 16px;
    border-radius: 8px;
    text-align: center;
    font-weight: 600;
  }

  .message.success {
    background: rgba(39, 174, 96, 0.2);
    color: #2ecc71;
    border: 1px solid #27ae60;
  }

  .message.error {
    background: rgba(231, 76, 60, 0.2);
    color: #e74c3c;
    border: 1px solid #c0392b;
  }

  .quick-actions {
    display: flex;
    gap: 12px;
    padding: 20px 24px;
    border-bottom: 1px solid rgba(139, 90, 43, 0.3);
  }

  .quick-btn {
    flex: 1;
    padding: 12px 20px;
    background: linear-gradient(135deg, #4a2c1a 0%, #5c4033 100%);
    border: 2px solid #8b5a2b;
    border-radius: 10px;
    color: #e8d5b7;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
  }

  .quick-btn:hover {
    border-color: #f4d03f;
    transform: translateY(-2px);
  }

  .create-save {
    padding: 20px 24px;
    border-bottom: 1px solid rgba(139, 90, 43, 0.3);
  }

  .input-row {
    display: flex;
    gap: 10px;
  }

  input {
    flex: 1;
    padding: 12px 16px;
    background: rgba(0, 0, 0, 0.3);
    border: 2px solid #5c4033;
    border-radius: 8px;
    color: #e8d5b7;
    font-size: 14px;
    outline: none;
    transition: all 0.2s;
  }

  input:focus {
    border-color: #f4d03f;
  }

  input::placeholder {
    color: #8b7355;
  }

  .create-btn {
    padding: 12px 24px;
    background: linear-gradient(135deg, #f4d03f 0%, #c9a227 100%);
    border: none;
    border-radius: 8px;
    color: #2c1810;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
  }

  .create-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(244, 208, 63, 0.3);
  }

  .saves-list {
    padding: 20px 24px;
  }

  .empty-saves {
    text-align: center;
    padding: 40px 20px;
    color: #8b7355;
  }

  .empty-icon {
    font-size: 48px;
    display: block;
    margin-bottom: 12px;
  }

  .saves-grid {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .save-card {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px;
    background: rgba(0, 0, 0, 0.2);
    border: 2px solid #5c4033;
    border-radius: 10px;
    transition: all 0.2s;
  }

  .save-card:hover {
    border-color: #8b5a2b;
  }

  .save-info {
    flex: 1;
  }

  .save-name {
    display: block;
    color: #f4d03f;
    font-weight: 700;
    font-size: 16px;
    margin-bottom: 4px;
  }

  .save-date {
    display: block;
    color: #8b7355;
    font-size: 12px;
    margin-bottom: 8px;
  }

  .save-stats {
    display: flex;
    gap: 16px;
    color: #a08060;
    font-size: 13px;
  }

  .save-actions {
    display: flex;
    gap: 8px;
  }

  .action-btn {
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: all 0.2s;
  }

  .action-btn.load {
    background: rgba(46, 204, 113, 0.2);
    color: #2ecc71;
    border: 1px solid #27ae60;
  }

  .action-btn.load:hover {
    background: rgba(46, 204, 113, 0.3);
  }

  .action-btn.delete {
    background: rgba(231, 76, 60, 0.2);
    color: #e74c3c;
    border: 1px solid #c0392b;
  }

  .action-btn.delete:hover {
    background: rgba(231, 76, 60, 0.3);
  }
</style>
