import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';

interface Particle extends PIXI.Graphics {
  vx: number;
  vy: number;
}

const PixiBackground = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const app = new PIXI.Application({
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundAlpha: 0,
      antialias: true,
    });

    appRef.current = app;
    containerRef.current.appendChild(app.view as unknown as Node);

    const particles: Particle[] = [];
    const particleCount = 30;

    for (let i = 0; i < particleCount; i++) {
      const particle = new PIXI.Graphics() as Particle;
      const size = Math.random() * 4 + 2;
      particle.beginFill(0x667eea, 0.3 + Math.random() * 0.3);
      particle.drawCircle(0, 0, size);
      particle.endFill();
      
      particle.x = Math.random() * window.innerWidth;
      particle.y = Math.random() * window.innerHeight;
      particle.alpha = 0.5 + Math.random() * 0.5;
      particle.vx = (Math.random() - 0.5) * 0.5;
      particle.vy = (Math.random() - 0.5) * 0.5;
      
      app.stage.addChild(particle);
      particles.push(particle);
    }

    app.ticker.add(() => {
      particles.forEach(particle => {
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (particle.x < 0 || particle.x > window.innerWidth) {
          particle.vx *= -1;
        }
        if (particle.y < 0 || particle.y > window.innerHeight) {
          particle.vy *= -1;
        }

        particle.alpha = 0.3 + Math.sin(Date.now() * 0.002 + particle.x) * 0.2;
      });
    });

    const handleResize = () => {
      app.renderer.resize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      app.destroy(true);
    };
  }, []);

  return <div ref={containerRef} className="pixi-canvas" />;
};

export default PixiBackground;
