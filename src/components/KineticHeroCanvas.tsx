import { useEffect, useRef } from 'react';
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

export function KineticHeroCanvas({ theme }: { theme: ThemeMode }) {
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
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    let pointerX = 0;
    let pointerY = 0;

    const particles: Particle[] = [];
    const rings = [110, 175, 245, 320, 405];
    const count = 44;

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

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = parent.clientWidth;
      height = parent.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const handleMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 26;
      pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 18;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handleMove, { passive: true });

    let time = 0;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const isDark = theme === 'dark';

      const cx = width * (width < 768 ? 0.58 : 0.74) + pointerX * 0.55;
      const cy = height * 0.48 + pointerY * 0.55;
      const scale = Math.min(1.12, Math.max(0.55, width / 1280));

      const ringColor = isDark ? 'rgba(148, 168, 198, 0.085)' : 'rgba(27, 34, 36, 0.075)';
      const lineColor = isDark ? 'rgba(148, 168, 198, 0.11)' : 'rgba(27, 34, 36, 0.085)';
      const nodeColor = isDark ? 'rgba(208, 220, 236, 0.45)' : 'rgba(27, 34, 36, 0.40)';
      const signalColor = isDark ? '#47c99f' : '#0f766e';
      const signalSoft = isDark ? 'rgba(71, 201, 159, 0.18)' : 'rgba(15, 118, 110, 0.14)';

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

      const coords: { x: number; y: number; isSignal: boolean; size: number }[] = [];
      for (const p of particles) {
        if (!prefersReduced) {
          p.angle += p.speed;
        }
        const rx = p.radius * scale;
        const ry = rx * p.orbitRatio;
        const tilt = -0.2;
        const lx = Math.cos(p.angle) * rx;
        const ly = Math.sin(p.angle) * ry;
        const x = cx + lx * Math.cos(tilt) - ly * Math.sin(tilt);
        const y = cy + lx * Math.sin(tilt) + ly * Math.cos(tilt) + Math.sin(time + p.phase) * 2;
        coords.push({ x, y, isSignal: p.isSignal, size: p.size });
      }

      ctx.lineWidth = 0.8;
      for (let i = 0; i < coords.length; i++) {
        for (let j = i + 1; j < coords.length; j++) {
          const dx = coords[i].x - coords[j].x;
          const dy = coords[i].y - coords[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < 108 * scale) {
            ctx.beginPath();
            ctx.strokeStyle =
              coords[i].isSignal && coords[j].isSignal ? signalSoft : lineColor;
            ctx.moveTo(coords[i].x, coords[i].y);
            ctx.lineTo(coords[j].x, coords[j].y);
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

      for (const c of coords) {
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
      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handleMove);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
      style={{
        maskImage: 'linear-gradient(to right, transparent 6%, #0002 38%, #000 68%)',
        WebkitMaskImage: 'linear-gradient(to right, transparent 6%, #0002 38%, #000 68%)',
      }}
    />
  );
}
