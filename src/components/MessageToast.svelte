<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import { onDestroy } from 'svelte';
  
  let timeout: ReturnType<typeof setTimeout>;
  
  $: if ($gameStore.message) {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      gameStore.clearMessage();
    }, 2500);
  }
  
  onDestroy(() => {
    clearTimeout(timeout);
  });
</script>

{#if $gameStore.message}
  <div class="toast">
    <span class="toast-icon">✅</span>
    <span class="toast-text">{$gameStore.message}</span>
  </div>
{/if}

<style>
  .toast {
    position: fixed;
    bottom: 30px;
    left: 50%;
    transform: translateX(-50%);
    background: linear-gradient(135deg, #27ae60 0%, #2ecc71 100%);
    color: white;
    padding: 14px 28px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 10px;
    box-shadow: 0 4px 20px rgba(39, 174, 96, 0.4);
    z-index: 1000;
    animation: slideIn 0.3s ease-out;
  }
  
  @keyframes slideIn {
    from {
      opacity: 0;
      transform: translateX(-50%) translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
  }
  
  .toast-icon {
    font-size: 20px;
  }
  
  .toast-text {
    font-weight: 600;
    font-size: 15px;
  }
</style>
