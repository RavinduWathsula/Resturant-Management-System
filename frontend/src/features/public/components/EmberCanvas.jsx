import { useEffect, useRef } from 'react';

/**
 * Lightweight 60fps warm golden spice & wood-fire ember particle canvas.
 * Auto-pauses when offscreen or when prefers-reduced-motion is enabled.
 */
export function EmberCanvas({ count = 34, className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let rafId = null;
    let visible = true;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const palette = [
      '217, 164, 65',  // Ceylon Gold
      '234, 88, 12',   // Warm Terracotta Ember
      '143, 16, 28',   // Deep Burgundy Glow
      '251, 191, 36',  // Amber Spark
    ];

    const makeParticle = (randomY = false) => ({
      x: Math.random() * (width || 1200),
      y: randomY ? Math.random() * (height || 700) : (height || 700) + Math.random() * 60,
      r: 1.2 + Math.random() * 2.8,
      vy: 0.25 + Math.random() * 0.65,
      vx: (Math.random() - 0.5) * 0.35,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.01 + Math.random() * 0.02,
      alpha: 0.2 + Math.random() * 0.5,
      color: palette[Math.floor(Math.random() * palette.length)],
    });

    const particles = Array.from({ length: count }, () => makeParticle(true));

    const draw = () => {
      if (!visible) {
        rafId = null;
        return;
      }
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.wobble += p.wobbleSpeed;
        p.y -= p.vy;
        p.x += p.vx + Math.sin(p.wobble) * 0.28;

        const fadeTop = Math.min(1, p.y / 140);
        const fadeBottom = Math.min(1, (height - p.y) / 90);
        const currentAlpha = Math.max(0, p.alpha * fadeTop * fadeBottom);

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
        grad.addColorStop(0, `rgba(${p.color}, ${currentAlpha})`);
        grad.addColorStop(0.5, `rgba(${p.color}, ${currentAlpha * 0.35})`);
        grad.addColorStop(1, `rgba(${p.color}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
        ctx.fill();

        if (p.y < -20 || p.x < -30 || p.x > width + 30) {
          Object.assign(p, makeParticle(false));
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !rafId) rafId = requestAnimationFrame(draw);
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(draw);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [count]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`public-ember-canvas ${className}`}
    />
  );
}
