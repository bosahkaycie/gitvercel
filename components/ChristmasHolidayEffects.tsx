import React, { useEffect, useRef, useState } from 'react';

interface ChristmasHolidayEffectsProps {
  greetingText?: string;
}

const DISMISS_SESSION_KEY = 'pigl_christmas_effects_dismissed';

// Safe perimeter perches that never block primary page content or bottom-right WhatsApp button
interface Perch {
  id: string;
  leftPct: number; // viewport % from left
  topPct: number;  // viewport % from top
}

const SAFE_PERCHES: Perch[] = [
  { id: 'lower-left', leftPct: 3, topPct: 84 },
  { id: 'upper-right', leftPct: 82, topPct: 16 },
  { id: 'upper-left', leftPct: 4, topPct: 17 },
  { id: 'mid-right', leftPct: 84, topPct: 60 },
  { id: 'lower-left-alt', leftPct: 16, topPct: 85 },
];

/**
 * Draws a crisp 6-pointed crystalline snowflake on canvas.
 */
function drawSnowflake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  opacity: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
  ctx.lineWidth = Math.max(0.8, radius * 0.16);
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    // Tiny crystal side branches
    const b1 = -radius * 0.55;
    const branchLen = radius * 0.32;
    ctx.moveTo(0, b1);
    ctx.lineTo(-branchLen * 0.7, b1 - branchLen * 0.7);
    ctx.moveTo(0, b1);
    ctx.lineTo(branchLen * 0.7, b1 - branchLen * 0.7);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
}

const ChristmasHolidayEffects: React.FC<ChristmasHolidayEffectsProps> = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Sleigh interactive flight state (starts at lower-left)
  const [perchIndex, setPerchIndex] = useState<number>(0);
  const [facingLeft, setFacingLeft] = useState<boolean>(false);
  const [isFlying, setIsFlying] = useState<boolean>(false);
  const [sparkleKey, setSparkleKey] = useState<number>(0);
  const flyTimerRef = useRef<number | null>(null);

  // 1. Crystalline Snowfall Canvas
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

    const flakeCount = width < 640 ? 28 : 48;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 3.2 + Math.random() * 5.2,
      speedY: 0.45 + Math.random() * 0.9,
      speedX: -0.2 + Math.random() * 0.4,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 0.25 + Math.random() * 0.45,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (-0.012 + Math.random() * 0.024),
      opacity: 0.32 + Math.random() * 0.5,
    }));

    const render = () => {
      if (document.visibilityState === 'visible') {
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.driftPhase += 0.011;
          f.rotation += f.rotSpeed;
          f.y += f.speedY;
          f.x += f.speedX + Math.sin(f.driftPhase) * f.driftAmp;

          if (f.y > height + 12) {
            f.y = -12;
            f.x = Math.random() * width;
          }
          if (f.x > width + 12) f.x = -12;
          if (f.x < -12) f.x = width + 12;

          drawSnowflake(ctx, f.x, f.y, f.r, f.rotation, f.opacity);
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

  useEffect(() => {
    return () => {
      if (flyTimerRef.current) window.clearTimeout(flyTimerRef.current);
    };
  }, []);

  if (dismissed) return null;

  const currentPerch = SAFE_PERCHES[perchIndex];

  const handleSleighClick = () => {
    const nextIdx = (perchIndex + 1) % SAFE_PERCHES.length;
    const nextPerch = SAFE_PERCHES[nextIdx];
    // Face the direction of horizontal travel
    setFacingLeft(nextPerch.leftPct < currentPerch.leftPct);
    setIsFlying(true);
    setSparkleKey((k) => k + 1);
    setPerchIndex(nextIdx);

    if (flyTimerRef.current) window.clearTimeout(flyTimerRef.current);
    flyTimerRef.current = window.setTimeout(() => {
      setIsFlying(false);
    }, 1350);
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    } catch {}
  };

  return (
    <>
      {/* Inline keyframes for gentle idle roaming & flight arc */}
      <style>{`
        @keyframes piglSleighRoam {
          0%, 100% { transform: translate(0px, 0px) rotate(-1.5deg); }
          25% { transform: translate(8px, -6px) rotate(1deg); }
          50% { transform: translate(14px, -2px) rotate(-1deg); }
          75% { transform: translate(6px, -8px) rotate(1.5deg); }
        }
        @keyframes piglDeerPrance {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-2.5px) rotate(-2deg); }
        }
        @keyframes piglSparkleBurst {
          0% { opacity: 1; transform: scale(0.5) translate(0, 0); }
          100% { opacity: 0; transform: scale(1.4) translate(-18px, 6px); }
        }
        .pigl-sleigh-idle {
          animation: piglSleighRoam 5.6s ease-in-out infinite;
        }
        .pigl-deer-prance {
          animation: piglDeerPrance 0.9s ease-in-out infinite;
          transform-origin: center;
        }
        .pigl-sparkle-burst {
          animation: piglSparkleBurst 0.95s ease-out forwards;
        }
      `}</style>

      {/* Crystalline Falling Snowflakes Canvas (100% click-through) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-[45] pointer-events-none select-none"
      />

      {/* Interactive Flying Golden Reindeer & Sleigh */}
      <div
        style={{
          left: `${currentPerch.leftPct}%`,
          top: `${currentPerch.topPct}%`,
          transition: 'left 1.3s cubic-bezier(0.22, 1, 0.36, 1), top 1.3s cubic-bezier(0.34, 1.3, 0.64, 1)',
        }}
        className="fixed z-[48] pointer-events-none select-none"
      >
        <div className={isFlying ? '' : 'pigl-sleigh-idle'}>
          <div
            onClick={handleSleighClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSleighClick();
              }
            }}
            aria-label="Interactive golden reindeer sleigh — click to fly"
            title="Click to fly the golden sleigh!"
            className="group relative pointer-events-auto cursor-pointer focus:outline-none"
          >
            {/* Subtle dismiss button on hover */}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Hide holiday effects"
              title="Hide holiday effects"
              className="absolute -top-2 -right-1 z-10 w-5 h-5 rounded-full bg-slate-950/75 text-amber-200 hover:bg-slate-900 hover:text-white text-[11px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              &times;
            </button>

            {/* Golden Sparkle Burst on Click */}
            {sparkleKey > 0 && (
              <div
                key={sparkleKey}
                aria-hidden="true"
                className="pigl-sparkle-burst pointer-events-none absolute -left-3 top-2 flex gap-1 text-amber-300 text-xs"
              >
                <span>✦</span>
                <span className="text-[10px] mt-2">✧</span>
                <span>✦</span>
              </div>
            )}

            {/* Golden Reindeer Pulling Golden Sleigh SVG */}
            <div
              style={{
                transform: `${facingLeft ? 'scaleX(-1)' : 'scaleX(1)'} ${
                  isFlying ? 'rotate(-10deg) scale(1.08)' : 'rotate(0deg) scale(1)'
                }`,
                transition: 'transform 0.4s ease-out',
                filter: 'drop-shadow(0 4px 12px rgba(245, 158, 11, 0.45))',
              }}
              className="w-[104px] h-[52px] sm:w-[126px] sm:h-[62px]"
            >
              <svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                <defs>
                  <linearGradient id="piglGoldMain" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FEF08A" />
                    <stop offset="45%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#B45309" />
                  </linearGradient>
                  <linearGradient id="piglGoldLight" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFFBEB" />
                    <stop offset="60%" stopColor="#FBBF24" />
                    <stop offset="100%" stopColor="#D97706" />
                  </linearGradient>
                </defs>

                {/* Trailing magic stardust */}
                <circle cx="14" cy="72" r="2.2" fill="#FEF08A" opacity="0.85" />
                <circle cx="24" cy="64" r="1.6" fill="#FDE047" opacity="0.7" />
                <circle cx="8" cy="62" r="1.3" fill="#FBBF24" opacity="0.6" />

                {/* Golden Sleigh Runner */}
                <path
                  d="M24 88 C32 95, 86 95, 96 86 C100 82, 102 76, 98 72"
                  stroke="url(#piglGoldLight)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Runner struts */}
                <line x1="42" y1="80" x2="42" y2="91" stroke="url(#piglGoldMain)" strokeWidth="2.8" strokeLinecap="round" />
                <line x1="76" y1="80" x2="76" y2="90" stroke="url(#piglGoldMain)" strokeWidth="2.8" strokeLinecap="round" />

                {/* Ornate Golden Sleigh Body */}
                <path
                  d="M26 52 C24 68, 30 82, 46 82 L82 82 C92 82, 97 73, 94 64 C90 68, 82 68, 76 62 L58 62 C48 62, 42 54, 38 46 C33 44, 27 47, 26 52 Z"
                  fill="url(#piglGoldMain)"
                  stroke="#FEF08A"
                  strokeWidth="1.4"
                />
                {/* Gift / Star Accent in Sleigh */}
                <rect x="44" y="47" width="12" height="12" rx="2" fill="#10B981" stroke="#FEF08A" strokeWidth="1.2" />
                <line x1="50" y1="47" x2="50" y2="59" stroke="#FEF08A" strokeWidth="1.4" />
                <rect x="58" y="51" width="10" height="9" rx="1.5" fill="#DC2626" stroke="#FEF08A" strokeWidth="1.1" />

                {/* Golden Reins connecting Sleigh to Reindeer */}
                <path
                  d="M88 64 Q112 58 134 52"
                  stroke="#FDE68A"
                  strokeWidth="1.6"
                  strokeDasharray="3 2"
                  fill="none"
                />
                <path
                  d="M90 70 Q114 67 136 60"
                  stroke="#FBBF24"
                  strokeWidth="1.4"
                  fill="none"
                />

                {/* Prancing Golden Reindeer */}
                <g className="pigl-deer-prance">
                  {/* Reindeer Torso */}
                  <path
                    d="M128 58 C134 50, 154 48, 166 54 C172 57, 174 64, 166 67 C155 70, 138 70, 129 66 C125 64, 125 60, 128 58 Z"
                    fill="url(#piglGoldMain)"
                    stroke="#FEF08A"
                    strokeWidth="1.2"
                  />
                  {/* Tail */}
                  <path d="M126 59 L120 55" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />

                  {/* Neck & Head */}
                  <path
                    d="M160 54 C166 44, 172 36, 178 34 L189 36 C192 37, 192 41, 188 43 L178 46 C174 52, 170 58, 164 60 Z"
                    fill="url(#piglGoldLight)"
                    stroke="#FEF08A"
                    strokeWidth="1.1"
                  />

                  {/* Glowing Nose Spark */}
                  <circle cx="190" cy="38" r="2.6" fill="#FDE047" />

                  {/* Golden Antlers */}
                  <path
                    d="M177 35 L173 20 M174 26 L168 23 M175 24 L180 18 M180 34 L184 21 M182 26 L189 23"
                    stroke="#FEF08A"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  {/* Front Leaping Legs */}
                  <path
                    d="M164 64 L176 74 L184 70"
                    stroke="url(#piglGoldLight)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                  <path
                    d="M160 66 L168 80 L175 82"
                    stroke="url(#piglGoldMain)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />

                  {/* Back Running Legs */}
                  <path
                    d="M135 65 L125 78 L119 76"
                    stroke="url(#piglGoldLight)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                  <path
                    d="M140 66 L134 82 L129 84"
                    stroke="url(#piglGoldMain)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </g>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ChristmasHolidayEffects;
