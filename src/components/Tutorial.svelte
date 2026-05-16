<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import { TUTORIAL_STEPS } from '../data/gameData';
  
  let currentStep = 0;
  
  $: if ($gameStore.isTutorial) {
    currentStep = $gameStore.tutorialStep;
  }
  
  function next() {
    gameStore.nextTutorialStep();
  }
  
  function skip() {
    gameStore.skipTutorial();
  }
</script>

{#if $gameStore.isTutorial}
  <div class="tutorial-overlay">
    <div class="tutorial-modal">
      <div class="tutorial-icon">⏰</div>
      <h2>{TUTORIAL_STEPS[currentStep].title}</h2>
      <p>{TUTORIAL_STEPS[currentStep].content}</p>
      <div class="tutorial-progress">
        {#each TUTORIAL_STEPS as _, i}
          <span class="dot {i <= currentStep ? 'active' : ''}"></span>
        {/each}
      </div>
      <div class="tutorial-buttons">
        <button class="btn-secondary" on:click={skip}>跳过</button>
        <button class="btn-primary" on:click={next}>
          {currentStep === TUTORIAL_STEPS.length - 1 ? '开始游戏' : '下一步'}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .tutorial-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.85);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }
  
  .tutorial-modal {
    background: linear-gradient(135deg, #2c1810 0%, #4a2c1a 100%);
    border: 3px solid #8b5a2b;
    border-radius: 16px;
    padding: 40px;
    max-width: 500px;
    text-align: center;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
  }
  
  .tutorial-icon {
    font-size: 64px;
    margin-bottom: 20px;
  }
  
  h2 {
    color: #f4d03f;
    margin-bottom: 16px;
    font-size: 24px;
  }
  
  p {
    color: #e8d5b7;
    line-height: 1.8;
    margin-bottom: 24px;
    font-size: 16px;
  }
  
  .tutorial-progress {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-bottom: 24px;
  }
  
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #5c4033;
    transition: all 0.3s;
  }
  
  .dot.active {
    background: #f4d03f;
    transform: scale(1.2);
  }
  
  .tutorial-buttons {
    display: flex;
    gap: 12px;
    justify-content: center;
  }
  
  .btn-primary, .btn-secondary {
    padding: 12px 32px;
    border-radius: 8px;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s;
    border: none;
  }
  
  .btn-primary {
    background: linear-gradient(135deg, #f4d03f 0%, #c9a227 100%);
    color: #2c1810;
  }
  
  .btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(244, 208, 63, 0.4);
  }
  
  .btn-secondary {
    background: transparent;
    color: #e8d5b7;
    border: 2px solid #5c4033;
  }
  
  .btn-secondary:hover {
    background: rgba(92, 64, 51, 0.3);
  }
</style>
