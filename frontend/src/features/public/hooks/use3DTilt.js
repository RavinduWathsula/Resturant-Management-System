import { useEffect, useRef } from 'react';

/**
 * 60fps GPU-friendly 3D perspective tilt hook using CSS custom properties.
 * Updates --tilt-rx, --tilt-ry, --glare-x, --glare-y without triggering React re-renders.
 */
export function use3DTilt({ maxTilt = 9, smoothness = 0.12 } = {}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    let rafId = null;
    let targetRx = 0;
    let targetRy = 0;
    let currentRx = 0;
    let currentRy = 0;
    let targetGx = 50;
    let targetGy = 30;
    let currentGx = 50;
    let currentGy = 30;
    let active = false;

    const animate = () => {
      currentRx += (targetRx - currentRx) * smoothness;
      currentRy += (targetRy - currentRy) * smoothness;
      currentGx += (targetGx - currentGx) * smoothness;
      currentGy += (targetGy - currentGy) * smoothness;

      el.style.setProperty('--tilt-rx', `${currentRx.toFixed(3)}deg`);
      el.style.setProperty('--tilt-ry', `${currentRy.toFixed(3)}deg`);
      el.style.setProperty('--glare-x', `${currentGx.toFixed(1)}%`);
      el.style.setProperty('--glare-y', `${currentGy.toFixed(1)}%`);

      const settled =
        !active &&
        Math.abs(currentRx) < 0.02 &&
        Math.abs(currentRy) < 0.02;

      if (!settled) {
        rafId = requestAnimationFrame(animate);
      } else {
        el.style.setProperty('--tilt-rx', '0deg');
        el.style.setProperty('--tilt-ry', '0deg');
        rafId = null;
      }
    };

    const startLoop = () => {
      if (!rafId) rafId = requestAnimationFrame(animate);
    };

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const clampedX = Math.max(0, Math.min(1, px));
      const clampedY = Math.max(0, Math.min(1, py));

      active = true;
      targetRy = (clampedX - 0.5) * maxTilt * 2;
      targetRx = (0.5 - clampedY) * maxTilt * 2;
      targetGx = clampedX * 100;
      targetGy = clampedY * 100;
      el.setAttribute('data-tilt-active', 'true');
      startLoop();
    };

    const onPointerLeave = () => {
      active = false;
      targetRx = 0;
      targetRy = 0;
      targetGx = 50;
      targetGy = 30;
      el.removeAttribute('data-tilt-active');
      startLoop();
    };

    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerleave', onPointerLeave);

    return () => {
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [maxTilt, smoothness]);

  return ref;
}
