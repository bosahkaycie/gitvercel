import React, { useEffect, useRef, useState } from 'react';

interface ChristmasHolidayEffectsProps {
  greetingText?: string;
}

const DISMISS_SESSION_KEY = 'pigl_christmas_effects_dismissed';

const ChristmasHolidayEffects: React.FC<ChristmasHolidayEffectsProps> = ({
  greetingText = "Season's Greetings from PIGL — Merry Christmas & a Prosperous New Year!",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [bannerHidden, setBannerHidden] = useState(false);

  useEffect(() => {
    if (dismissed || typeof window === 'undefined') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Responsive flake count so mobile stays ultra-smooth
    const flakeCount = width < 640 ? 34 : 62;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.8,
      speedY: 0.45 + Math.random() * 1.05,
      speedX: -0.25 + Math.random() * 0.5,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 0.25 + Math.random() * 0.45,
      opacity: 0.32 + Math.random() * 0.55,
      tint: Math.random() > 0.84 ? '253, 224, 71' : '255, 255, 255', // subtle warm gold sparkles + snow
    }));

    const render = () => {
      if (document.visibilityState === 'visible') {
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.driftPhase += 0.012;
          f.y += f.speedY;
          f.x += f.speedX + Math.sin(f.driftPhase) * f.driftAmp;

          if (f.y > height + 6) {
            f.y = -6;
            f.x = Math.random() * width;
          }
          if (f.x > width + 6) f.x = -6;
          if (f.x < -6) f.x = width + 6;

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${f.tint}, ${f.opacity})`;
          ctx.shadowColor = `rgba(${f.tint}, 0.55)`;
          ctx.shadowBlur = f.r > 2.6 ? 6 : 2;
          ctx.fill();
        }
      }
      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [dismissed]);

  if (dismissed) return null;

  const lights = Array.from({ length: 28 }, (_, i) => {
    const palette = ['#fbbf24', '#10b981', '#ef4444', '#fde68a', '#34d399'];
    return {
      color: palette[i % palette.length],
      delay: `${(i % 5) * 0.45}s`,
    };
  });

  const handleDismissAll = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    } catch {}
  };

  return (
    <>
      {/* Gentle 60fps Snowfall Canvas (never blocks clicks) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-[45] pointer-events-none select-none"
      />

      {/* Subtle Top Holiday Fairy-Lights Ribbon */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[55] pointer-events-none flex items-start justify-around px-2 overflow-hidden h-3"
      >
        {lights.map((l, idx) => (
          <span
            key={idx}
            className="w-1.5 h-1.5 rounded-full mt-0.5 animate-pulse"
            style={{
              backgroundColor: l.color,
              boxShadow: `0 0 8px 1.5px ${l.color}`,
              animationDuration: '2.2s',
              animationDelay: l.delay,
            }}
          />
        ))}
      </div>

      {/* Tasteful Dismissible Corporate Holiday Greeting Pill (Bottom-Left) */}
      {!bannerHidden && (
        <div className="fixed bottom-5 left-5 z-[48] max-w-xs sm:max-w-sm animate-fadeIn">
          <div className="bg-slate-950/92 backdrop-blur-md border border-emerald-500/40 text-white rounded-2xl shadow-2xl px-4 py-2.5 flex items-center gap-3">
            <span className="text-lg shrink-0 select-none" aria-hidden="true">
              🎄
            </span>
            <p className="text-[11px] sm:text-xs font-medium leading-snug text-slate-100">
              {greetingText}
            </p>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setBannerHidden(true)}
                title="Hide greeting"
                aria-label="Hide greeting"
                className="w-6 h-6 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center text-xs transition-colors cursor-pointer"
              >
                &times;
              </button>
              <button
                type="button"
                onClick={handleDismissAll}
                title="Turn off snow effect for this session"
                className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-emerald-300 hover:bg-emerald-950/80 transition-colors cursor-pointer"
              >
                Off
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChristmasHolidayEffects;
