import { memo, useEffect, useRef } from 'react';
import { ThemeMode } from '../types/docs';

interface Particle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  isSignal: boolean;
  orbitRatio: number;
  phase: number;
}

export const KineticHeroCanvas = memo(function KineticHeroCanvas({
  theme,
}: {
  theme: ThemeMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let pointerX = 0;
    let pointerY = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    let time = 0;

    const rings = [110, 175, 245, 320, 405];
    let particles: Particle[] = [];

    const buildParticles = (count: number) => {
      particles = [];
      for (let i = 0; i < count; i++) {
        const ringIdx = i % rings.length;
        particles.push({
          angle: (i / count) * Math.PI * 2 + ringIdx * 0.52,
          radius: rings[ringIdx] + ((i * 17) % 22) - 11,
          speed: (0.0012 + (i % 5) * 0.0003) * (ringIdx % 2 === 0 ? 1 : -1),
          size: i % 6 === 0 ? 3.5 : 2.1,
          isSignal: i % 5 === 0,
          orbitRatio: 0.72 + (ringIdx % 3) * 0.08,
          phase: i * 0.4,
        });
      }
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = parent.clientWidth;
      height = parent.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const targetCount = width < 640 ? 22 : width < 1024 ? 32 : 40;
      if (particles.length !== targetCount) {
        buildParticles(targetCount);
      }
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !isVisible) return;
      const rect = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 24;
      pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 16;
    };

    const isDark = theme === 'dark';
    const ringColor = isDark ? 'rgba(148, 168, 198, 0.085)' : 'rgba(27, 34, 36, 0.075)';
    const lineColor = isDark ? 'rgba(148, 168, 198, 0.11)' : 'rgba(27, 34, 36, 0.085)';
    const nodeColor = isDark ? 'rgba(208, 220, 236, 0.45)' : 'rgba(27, 34, 36, 0.40)';
    const signalColor = isDark ? '#47c99f' : '#0f766e';
    const signalSoft = isDark ? 'rgba(71, 201, 159, 0.18)' : 'rgba(15, 118, 110, 0.14)';
    const cosTilt = Math.cos(-0.2);
    const sinTilt = Math.sin(-0.2);

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      const isMobile = width < 768;
      const cx = width * (isMobile ? 0.5 : 0.74) + pointerX * 0.55;
      const cy = height * (isMobile ? 0.62 : 0.48) + pointerY * 0.55;
      const scale = Math.min(1.12, Math.max(0.56, width / (isMobile ? 860 : 1280)));

      for (let r = 0; r < rings.length; r++) {
        ctx.beginPath();
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = r === 2 ? 1.2 : 0.9;
        ctx.ellipse(
          cx,
          cy,
          rings[r] * scale,
          rings[r] * scale * 0.74,
          -0.2 + r * 0.025,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      const len = particles.length;
      const coords = new Array<{ x: number; y: number; isSignal: boolean; size: number }>(len);
      for (let i = 0; i < len; i++) {
        const p = particles[i];
        if (!prefersReduced) p.angle += p.speed;
        const rx = p.radius * scale;
        const ry = rx * p.orbitRatio;
        const lx = Math.cos(p.angle) * rx;
        const ly = Math.sin(p.angle) * ry;
        coords[i] = {
          x: cx + lx * cosTilt - ly * sinTilt,
          y: cy + lx * sinTilt + ly * cosTilt + Math.sin(time + p.phase) * 2,
          isSignal: p.isSignal,
          size: p.size,
        };
      }

      // Squared-distance threshold avoids per-pair Math.hypot overhead
      const maxDistSq = (108 * scale) ** 2;
      ctx.lineWidth = 0.8;
      for (let i = 0; i < len; i++) {
        const a = coords[i];
        for (let j = i + 1; j < len; j++) {
          const b = coords[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          if (dx * dx + dy * dy < maxDistSq) {
            ctx.beginPath();
            ctx.strokeStyle = a.isSignal && b.isSignal ? signalSoft : lineColor;
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      ctx.beginPath();
      ctx.fillStyle = signalSoft;
      ctx.arc(cx, cy, 22 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = signalColor;
      ctx.arc(cx, cy, 5.4 * scale, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < len; i++) {
        const c = coords[i];
        if (c.isSignal) {
          ctx.beginPath();
          ctx.fillStyle = signalSoft;
          ctx.arc(c.x, c.y, c.size * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.fillStyle = c.isSignal ? signalColor : nodeColor;
        ctx.arc(c.x, c.y, c.size, 0, Math.PI * 2);
        ctx.fill();
      }

      time += 0.014;
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = () => {
      draw();
      if (!prefersReduced && isVisible && isTabActive) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (!prefersReduced && isVisible && isTabActive && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleVisibility = () => {
      isTabActive = !document.hidden;
      if (isTabActive) startLoop();
      else stopLoop();
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              isVisible = entry.isIntersecting;
              if (isVisible) startLoop();
              else stopLoop();
            },
            { threshold: 0.02 }
          )
        : null;

    resize();
    draw();
    if (!prefersReduced) startLoop();

    observer?.observe(canvas);
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      stopLoop();
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full md:[mask-image:linear-gradient(to_right,transparent_6%,#0002_38%,#000_68%)] md:[-webkit-mask-image:linear-gradient(to_right,transparent_6%,#0002_38%,#000_68%)]"
    />
  );
});
