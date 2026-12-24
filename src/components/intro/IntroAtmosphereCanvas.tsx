import { useEffect, useRef } from 'react';

interface IntroAtmosphereCanvasProps {
  active: boolean;
  intensity: number; // 0..1 ramped with intro acts
  reducedMotion: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  hue: 'blue' | 'purple' | 'silver';
}

const PARTICLE_COLORS = {
  blue: '96, 165, 250',
  purple: '192, 132, 252',
  silver: '226, 232, 240',
} as const;

/**
 * Lightweight 2D canvas rendering subtle volumetric mist ribbons and floating
 * illuminated dust motes for the ASCENT SHOP intro. Zero React state updates
 * per frame and safe teardown on unmount or reduced motion.
 */
export function IntroAtmosphereCanvas({
  active,
  intensity,
  reducedMotion,
}: IntroAtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = width < 640 ? 34 : 64;
    const spawn = (randomY = false): Particle => {
      const roll = Math.random();
      const hue: Particle['hue'] =
        roll < 0.42 ? 'blue' : roll < 0.8 ? 'purple' : 'silver';
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + Math.random() * 40,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -(0.18 + Math.random() * 0.45),
        radius: 0.9 + Math.random() * 2.1,
        alpha: 0.25 + Math.random() * 0.55,
        life: randomY ? Math.random() * 220 : 0,
        maxLife: 240 + Math.random() * 260,
        hue,
      };
    };

    const particles: Particle[] = Array.from({ length: count }, () => spawn(true));

    const drawFrame = (ts: number) => {
      ctx.clearRect(0, 0, width, height);
      const level = intensityRef.current;
      if (level <= 0.01) {
        if (!reducedMotion) rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      // Soft drifting atmospheric haze near the horizon floor
      const t = ts * 0.00022;
      const blueX = width * (0.24 + Math.sin(t * 1.3) * 0.06);
      const purpleX = width * (0.76 + Math.cos(t * 1.1) * 0.06);
      const fogY = height * 0.84;

      const blueFog = ctx.createRadialGradient(
        blueX,
        fogY,
        10,
        blueX,
        fogY,
        Math.max(width * 0.42, 260),
      );
      blueFog.addColorStop(0, `rgba(37, 99, 235, ${0.2 * level})`);
      blueFog.addColorStop(0.55, `rgba(30, 64, 175, ${0.07 * level})`);
      blueFog.addColorStop(1, 'rgba(3, 5, 15, 0)');
      ctx.fillStyle = blueFog;
      ctx.fillRect(0, 0, width, height);

      const purpleFog = ctx.createRadialGradient(
        purpleX,
        fogY,
        10,
        purpleX,
        fogY,
        Math.max(width * 0.42, 260),
      );
      purpleFog.addColorStop(0, `rgba(124, 58, 237, ${0.18 * level})`);
      purpleFog.addColorStop(0.55, `rgba(107, 33, 168, ${0.065 * level})`);
      purpleFog.addColorStop(1, 'rgba(3, 5, 15, 0)');
      ctx.fillStyle = purpleFog;
      ctx.fillRect(0, 0, width, height);

      // Floating glowing dust particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reducedMotion) {
          p.x += p.vx + Math.sin(t * 2 + i) * 0.06;
          p.y += p.vy;
          p.life += 1;
          if (p.y < -20 || p.life > p.maxLife || p.x < -20 || p.x > width + 20) {
            particles[i] = spawn(false);
            continue;
          }
        }
        const fadeIn = Math.min(1, p.life / 40);
        const fadeOut = Math.min(1, (p.maxLife - p.life) / 55);
        const a = p.alpha * fadeIn * fadeOut * level;
        const rgb = PARTICLE_COLORS[p.hue];

        ctx.beginPath();
        ctx.fillStyle = `rgba(${rgb}, ${a * 0.35})`;
        ctx.arc(p.x, p.y, p.radius * 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.fillStyle = `rgba(${rgb}, ${Math.min(1, a * 1.15)})`;
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
