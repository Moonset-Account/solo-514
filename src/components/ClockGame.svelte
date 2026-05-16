<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import kaboom from 'kaboom';

  let gameContainer: HTMLDivElement;
  let k: any;

  onMount(() => {
    k = kaboom({
      width: 400,
      height: 200,
      background: [26, 15, 10],
      root: gameContainer,
      global: false,
      scale: 1,
      debug: false,
    });

    const {
      add,
      sprite,
      pos,
      rotate,
      anchor,
      color,
      text,
      rect,
      outline,
      circle,
      area,
      hover,
      cursor,
      opacity,
    } = k;

    add([
      rect(380, 180, { radius: 12 }),
      pos(200, 100),
      anchor('center'),
      color(44, 24, 16),
      outline(3, [139, 90, 43]),
    ]);

    add([
      circle(60),
      pos(120, 100),
      anchor('center'),
      color(60, 35, 20),
      outline(2, [244, 208, 63]),
    ]);

    add([
      text('⏰', { size: 32 }),
      pos(320, 70),
      anchor('center'),
    ]);

    add([
      text('古董钟表铺', { size: 18, font: 'sans-serif' }),
      pos(320, 110),
      anchor('center'),
      color(244, 208, 63),
    ]);

    const hourHand = add([
      rect(4, 35, { radius: 2 }),
      pos(120, 100),
      anchor('center'),
      color(244, 208, 63),
      rotate(0),
    ]);

    const minuteHand = add([
      rect(3, 50, { radius: 2 }),
      pos(120, 100),
      anchor('center'),
      color(230, 180, 50),
      rotate(0),
    ]);

    const secondHand = add([
      rect(2, 55, { radius: 1 }),
      pos(120, 100),
      anchor('center'),
      color(200, 100, 100),
      rotate(0),
    ]);

    add([
      circle(6),
      pos(120, 100),
      anchor('center'),
      color(180, 120, 60),
    ]);

    for (let i = 0; i < 12; i++) {
      const angle = (i * 30 - 90) * (Math.PI / 180);
      const x = 120 + Math.cos(angle) * 50;
      const y = 100 + Math.sin(angle) * 50;
      add([
        circle(i % 3 === 0 ? 4 : 2),
        pos(x, y),
        anchor('center'),
        color(200, 170, 120),
      ]);
    }

    let hourAngle = 0;
    let minuteAngle = 0;
    let secondAngle = 0;

    k.loop(1, () => {
      secondAngle += 6;
      minuteAngle += 0.1;
      hourAngle += 0.008333;
      secondHand.angle = secondAngle;
      minuteHand.angle = minuteAngle;
      hourHand.angle = hourAngle;
    });

    const gear1 = add([
      text('⚙️', { size: 28 }),
      pos(260, 140),
      anchor('center'),
      rotate(0),
      area(),
      cursor('pointer'),
    ]);

    const gear2 = add([
      text('⚙️', { size: 22 }),
      pos(300, 145),
      anchor('center'),
      rotate(0),
      area(),
      cursor('pointer'),
    ]);

    k.loop(0.05, () => {
      gear1.angle += 2;
      gear2.angle -= 2;
    });

    gear1.onClick(() => {
      gear1.scaleTo(1.3);
      k.wait(0.2, () => gear1.scaleTo(1));
    });

    gear2.onClick(() => {
      gear2.scaleTo(1.3);
      k.wait(0.2, () => gear2.scaleTo(1));
    });

    for (let i = 0; i < 8; i++) {
      const star = add([
        text('✨', { size: 10 }),
        pos(
          20 + Math.random() * 360,
          10 + Math.random() * 180
        ),
        anchor('center'),
        opacity(0.3 + Math.random() * 0.4),
      ]);

      k.loop(1 + Math.random() * 2, () => {
        star.opacity = 0.2 + Math.random() * 0.5;
      });
    }
  });

  onDestroy(() => {
    if (k) {
      k.destroy();
    }
  });
</script>

<div class="clock-game-wrapper">
  <div class="game-container" bind:this={gameContainer}></div>
</div>

<style>
  .clock-game-wrapper {
    width: 100%;
    display: flex;
    justify-content: center;
    padding: 16px 0;
  }

  .game-container {
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
  }

  .game-container canvas {
    display: block;
  }
</style>
