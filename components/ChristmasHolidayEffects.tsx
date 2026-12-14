import React, { useEffect, useRef, useState, lazy, Suspense } from 'react';

const HolidayArcadeModal = lazy(() => import('./HolidayArcadeModal'));

interface ChristmasHolidayEffectsProps {
  greetingText?: string;
}

const DISMISS_SESSION_KEY = 'pigl_christmas_effects_dismissed';

interface Perch {
  id: string;
  leftPct: number;
  topPct: number;
}

// Safe perimeter perches that keep important page content and bottom-right buttons clear
const SAFE_PERCHES: Perch[] = [
  { id: 'lower-left', leftPct: 2, topPct: 82 },
  { id: 'upper-right', leftPct: 72, topPct: 14 },
  { id: 'upper-left', leftPct: 3, topPct: 15 },
  { id: 'mid-right', leftPct: 73, topPct: 58 },
  { id: 'lower-left-mid', leftPct: 12, topPct: 83 },
];

/**
 * Draws a crisp 6-pointed crystalline snowflake on the canvas.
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
    const b1 = -radius * 0.55;
    const branchLen = radius * 0.34;
    ctx.moveTo(0, b1);
    ctx.lineTo(-branchLen * 0.72, b1 - branchLen * 0.72);
    ctx.moveTo(0, b1);
    ctx.lineTo(branchLen * 0.72, b1 - branchLen * 0.72);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
}

interface GoldenReindeerProps {
  x: number;
  y: number;
  scale?: number;
  delaySec: number;
  isBackRow?: boolean;
  isFlying: boolean;
}

/**
 * Sculpted metallic-gold reindeer with independently articulated galloping legs,
 * proud arched neck, filigree scrollwork antlers, and warm specular highlights.
 */
const GoldenReindeer: React.FC<GoldenReindeerProps> = ({
  x,
  y,
  scale = 1,
  delaySec,
  isBackRow = false,
  isFlying,
}) => {
  const bodyFill = isBackRow ? 'url(#piglBronzeGold)' : 'url(#piglRichGold)';
  const legStroke = isBackRow ? 'url(#piglBronzeGold)' : 'url(#piglBrightGold)';
  const antlerStroke = isBackRow ? '#F59E0B' : '#FEF08A';
  const duration = isFlying ? '0.46s' : '1.15s';

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      opacity={isBackRow ? 0.86 : 1}
    >
      <g
        className="pigl-deer-body"
        style={{
          animationDuration: duration,
          animationDelay: `${delaySec}s`,
        }}
      >
        {/* Far Hind Leg */}
        <g
          className="pigl-leg-hind-far"
          style={{
            transformOrigin: '16px 46px',
            animationDuration: duration,
            animationDelay: `${delaySec + 0.18}s`,
          }}
        >
          <path
            d="M16 45 C12 54, 8 60, 4 68 L1 71"
            stroke="#92400E"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>

        {/* Far Front Leg */}
        <g
          className="pigl-leg-front-far"
          style={{
            transformOrigin: '48px 46px',
            animationDuration: duration,
            animationDelay: `${delaySec + 0.15}s`,
          }}
        >
          <path
            d="M48 45 C55 51, 61 55, 65 62 L62 66"
            stroke="#92400E"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>

        {/* Sculpted Muscular Torso & Chest */}
        <path
          d="M12 42 C10 35, 18 31, 28 33 C37 35, 45 33, 52 36 C57 38, 59 44, 54 49 C47 52, 34 51, 24 50 C17 50, 13 48, 12 42 Z"
          fill={bodyFill}
          stroke="#FEF3C7"
          strokeOpacity={isBackRow ? 0.45 : 0.75}
          strokeWidth="0.9"
        />

        {/* Metallic Specular Highlight along back & flank */}
        <path
          d="M18 36 C28 37, 40 37, 50 39"
          stroke="#FFFBEB"
          strokeOpacity={isBackRow ? 0.3 : 0.65}
          strokeWidth="1.4"
          strokeLinecap="round"
          fill="none"
        />

        {/* Tail */}
        <path
          d="M12 40 C8 38, 6 35, 5 33"
          stroke={antlerStroke}
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />

        {/* Ornate Harness Collar & Bell */}
        <path
          d="M49 36 C53 40, 54 45, 51 49"
          stroke="#FEF08A"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="53" cy="46" r="2.1" fill="#FDE047" stroke="#92400E" strokeWidth="0.6" />

        {/* Near Hind Leg (Sculpted Haunch + Hoof) */}
        <g
          className="pigl-leg-hind-near"
          style={{
            transformOrigin: '19px 46px',
            animationDuration: duration,
            animationDelay: `${delaySec}s`,
          }}
        >
          <path
            d="M19 44 C15 53, 13 60, 9 69 L6 72"
            stroke={legStroke}
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="6" cy="72" r="1.4" fill="#78350F" />
        </g>

        {/* Near Front Leg (Graceful Curved Prancing Foreleg like Reference Sculpture) */}
        <g
          className="pigl-leg-front-near"
          style={{
            transformOrigin: '51px 45px',
            animationDuration: duration,
            animationDelay: `${delaySec}s`,
          }}
        >
          <path
            d="M51 44 C60 47, 67 51, 69 55 C65 59, 59 62, 54 66"
            stroke={legStroke}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="54" cy="66" r="1.4" fill="#78350F" />
        </g>

        {/* Graceful Arched Neck, Head & Filigree Scrollwork Antlers */}
        <g
          className="pigl-deer-head"
          style={{
            transformOrigin: '52px 39px',
            animationDuration: duration,
            animationDelay: `${delaySec}s`,
          }}
        >
          {/* Neck & Sculpted Head */}
          <path
            d="M47 39 C51 30, 54 21, 58 17 C60 15, 65 16, 70 18 C73 19, 73 22, 69 23 L62 25 C59 31, 57 38, 53 43 Z"
            fill={bodyFill}
            stroke="#FEF3C7"
            strokeOpacity={isBackRow ? 0.4 : 0.7}
            strokeWidth="0.85"
          />
          {/* Ear */}
          <path
            d="M58 18 C55 15, 53 14, 52 16 C53 18, 56 19, 58 19 Z"
            fill="#FBBF24"
          />
          {/* Subtle Eye */}
          <circle cx="63.5" cy="19.5" r="0.9" fill="#451A03" />

          {/* Ornate Curled Filigree Antlers (matching reference sculpture) */}
          <path
            d="M58 17 C55 10, 49 6, 46 8 C43 10, 46 14, 49 12 M55 12 C52 6, 54 2, 58 3 C61 4, 60 8, 57 8 M60 16 C61 9, 66 5, 69 7 C71 9, 68 12, 66 10 M62 11 C65 6, 70 3, 73 5"
            stroke={antlerStroke}
            strokeWidth="1.35"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      </g>
    </g>
  );
};

const ChristmasHolidayEffects: React.FC<ChristmasHolidayEffectsProps> = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sleighBoxRef = useRef<HTMLDivElement | null>(null);
  const isFlyingRef = useRef<boolean>(false);

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Sleigh interactive flight state (starts in lower-left)
  const [perchIndex, setPerchIndex] = useState<number>(0);
  const [facingLeft, setFacingLeft] = useState<boolean>(false);
  const [isFlying, setIsFlying] = useState<boolean>(false);
  const [isArcadeOpen, setIsArcadeOpen] = useState<boolean>(false);
  const flyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isFlyingRef.current = isFlying;
  }, [isFlying]);

  // Combined 60fps Canvas: Crystalline Snowflakes + Live Golden Stardust Trail from Sleigh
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

    // Snowflakes
    const flakeCount = width < 640 ? 28 : 46;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 3.2 + Math.random() * 5.0,
      speedY: 0.45 + Math.random() * 0.85,
      speedX: -0.2 + Math.random() * 0.4,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 0.25 + Math.random() * 0.45,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: -0.012 + Math.random() * 0.024,
      opacity: 0.3 + Math.random() * 0.5,
    }));

    // Live golden stardust particles spawned from the sleigh
    const stardust: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      life: number;
      maxLife: number;
    }> = [];

    let frameTick = 0;

    const render = () => {
      if (document.visibilityState === 'visible') {
        frameTick++;
        ctx.clearRect(0, 0, width, height);

        // 1. Draw Snowflakes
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

        // 2. Spawn Golden Stardust from Sleigh Position
        const sleighEl = sleighBoxRef.current;
        if (sleighEl) {
          const spawnRate = isFlyingRef.current ? 1 : 9; // dense shimmering trail while flying, gentle magic while idle
          if (frameTick % spawnRate === 0) {
            const rect = sleighEl.getBoundingClientRect();
            const count = isFlyingRef.current ? 3 : 1;
            for (let c = 0; c < count; c++) {
              stardust.push({
                x: rect.left + rect.width * (0.15 + Math.random() * 0.55),
                y: rect.top + rect.height * (0.55 + Math.random() * 0.35),
                vx: -0.6 + Math.random() * 1.2,
                vy: 0.25 + Math.random() * 0.75,
                r: 1.2 + Math.random() * 2.1,
                life: 0,
                maxLife: 34 + Math.random() * 26,
              });
            }
          }
        }

        // 3. Draw & Age Golden Stardust
        for (let i = stardust.length - 1; i >= 0; i--) {
          const p = stardust[i];
          p.life++;
          p.x += p.vx;
          p.y += p.vy;
          if (p.life >= p.maxLife) {
            stardust.splice(i, 1);
            continue;
          }
          const alpha = (1 - p.life / p.maxLife) * 0.9;
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
          ctx.shadowColor = `rgba(245, 158, 11, ${alpha})`;
          ctx.shadowBlur = 7;
          ctx.fill();
          ctx.restore();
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
    setFacingLeft(nextPerch.leftPct < currentPerch.leftPct);
    setIsFlying(true);
    setPerchIndex(nextIdx);

    if (flyTimerRef.current) window.clearTimeout(flyTimerRef.current);
    flyTimerRef.current = window.setTimeout(() => {
      setIsFlying(false);
    }, 1550);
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
      <style>{`
        @keyframes piglSleighRoam {
          0%, 100% { transform: translate(0px, 0px) rotate(-1deg); }
          25% { transform: translate(10px, -6px) rotate(1deg); }
          50% { transform: translate(18px, -2px) rotate(-0.8deg); }
          75% { transform: translate(8px, -8px) rotate(1.2deg); }
        }
        @keyframes piglDeerBodyGallop {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          45% { transform: translateY(-4px) rotate(-3deg); }
          75% { transform: translateY(1px) rotate(1.5deg); }
        }
        @keyframes piglFrontNearStride {
          0%, 100% { transform: rotate(-18deg); }
          50% { transform: rotate(22deg); }
        }
        @keyframes piglFrontFarStride {
          0%, 100% { transform: rotate(16deg); }
          50% { transform: rotate(-20deg); }
        }
        @keyframes piglHindNearStride {
          0%, 100% { transform: rotate(20deg); }
          50% { transform: rotate(-18deg); }
        }
        @keyframes piglHindFarStride {
          0%, 100% { transform: rotate(-16deg); }
          50% { transform: rotate(18deg); }
        }
        @keyframes piglHeadNod {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-5deg); }
        }
        @keyframes piglCandleGlow {
          0%, 100% { opacity: 0.72; }
          50% { opacity: 1; }
        }
        .pigl-sleigh-idle {
          animation: piglSleighRoam 6.2s ease-in-out infinite;
        }
        .pigl-deer-body {
          animation-name: piglDeerBodyGallop;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .pigl-leg-front-near {
          animation-name: piglFrontNearStride;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .pigl-leg-front-far {
          animation-name: piglFrontFarStride;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .pigl-leg-hind-near {
          animation-name: piglHindNearStride;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .pigl-leg-hind-far {
          animation-name: piglHindFarStride;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .pigl-deer-head {
          animation-name: piglHeadNod;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .pigl-candle-glow {
          animation: piglCandleGlow 2.2s ease-in-out infinite;
        }
      `}</style>

      {/* Crystalline Falling Snowflakes + Live Golden Stardust Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-[45] pointer-events-none select-none"
      />

      {/* Interactive Articulated 4-Reindeer Golden Filigree Sleigh */}
      <div
        style={{
          left: `${currentPerch.leftPct}%`,
          top: `${currentPerch.topPct}%`,
          transition: 'left 1.5s cubic-bezier(0.22, 1, 0.36, 1), top 1.5s cubic-bezier(0.34, 1.25, 0.64, 1)',
        }}
        className="fixed z-[48] pointer-events-none select-none"
      >
        <div className={isFlying ? '' : 'pigl-sleigh-idle'}>
          <div
            ref={sleighBoxRef}
            onClick={handleSleighClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSleighClick();
              }
            }}
            aria-label="Interactive team of four golden reindeer pulling a gilded sleigh — click to fly"
            title="Click to fly the golden reindeer sleigh!"
            className="group relative pointer-events-auto cursor-pointer focus:outline-none"
          >
            {/* Subtle dismiss button on hover */}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Hide holiday effects"
              title="Hide holiday effects"
              className="absolute -top-2 right-0 z-10 w-5 h-5 rounded-full bg-slate-950/75 text-amber-200 hover:bg-slate-900 hover:text-white text-[11px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              &times;
            </button>

            <div
              style={{
                transform: `${facingLeft ? 'scaleX(-1)' : 'scaleX(1)'} ${
                  isFlying ? 'rotate(-9deg) scale(1.06)' : 'rotate(0deg) scale(1)'
                }`,
                transition: 'transform 0.45s ease-out',
                filter: 'drop-shadow(0 6px 16px rgba(217, 119, 6, 0.45))',
              }}
              className="w-[225px] h-[74px] sm:w-[300px] sm:h-[98px]"
            >
              <svg viewBox="0 0 430 140" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                <defs>
                  {/* Rich Sculpted Antique Gold Gradient */}
                  <linearGradient id="piglRichGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFBEB" />
                    <stop offset="22%" stopColor="#FDE047" />
                    <stop offset="55%" stopColor="#D97706" />
                    <stop offset="85%" stopColor="#92400E" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>

                  {/* Burnished Bronze-Gold for Back-Row Reindeer (3D Depth) */}
                  <linearGradient id="piglBronzeGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FDE68A" />
                    <stop offset="45%" stopColor="#B45309" />
                    <stop offset="100%" stopColor="#78350F" />
                  </linearGradient>

                  {/* Bright Specular Gold for Filigree & Runners */}
                  <linearGradient id="piglBrightGold" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FEF9C3" />
                    <stop offset="50%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#FEF08A" />
                  </linearGradient>

                  {/* Warm Candlelight Glow inside Sleigh */}
                  <radialGradient id="piglWarmGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.9" />
                    <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* ========================================================= */}
                {/* ORNATE BAROQUE GOLDEN FILIGREE SLEIGH                     */}
                {/* ========================================================= */}
                <g>
                  {/* Warm Lantern / Candlelight Halo inside Sleigh */}
                  <ellipse cx="78" cy="70" rx="28" ry="18" fill="url(#piglWarmGlow)" className="pigl-candle-glow" />

                  {/* Decorative Golden Candle / Gift Glow inside Sleigh */}
                  <rect x="64" y="64" width="10" height="20" rx="2" fill="#FEF3C7" stroke="#D97706" strokeWidth="1" />
                  <rect x="75" y="67" width="9" height="17" rx="2" fill="#FDE68A" stroke="#B45309" strokeWidth="1" />
                  <circle cx="69" cy="61" r="2.2" fill="#FFFBEB" className="pigl-candle-glow" />
                  <circle cx="79.5" cy="64" r="2" fill="#FFFBEB" className="pigl-candle-glow" />

                  {/* Ornate Sweeping Sleigh Body (matching reference silhouette) */}
                  <path
                    d="M30 48 C34 52, 40 62, 43 76 C46 92, 56 102, 76 102 L112 102 C125 102, 134 90, 132 76 C131 66, 128 56, 122 50 C123 64, 117 78, 102 78 L72 78 C58 78, 50 68, 44 54 C40 46, 33 44, 30 48 Z"
                    fill="url(#piglRichGold)"
                    stroke="#FEF3C7"
                    strokeWidth="1.4"
                  />

                  {/* Sculpted Filigree Scrollwork on Sleigh Side */}
                  <path
                    d="M52 86 C60 80, 72 82, 78 90 C84 96, 98 96, 108 88 C115 82, 120 84, 122 88"
                    stroke="#FEF08A"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M64 93 C70 88, 80 88, 86 93 M96 92 C102 87, 110 87, 114 91"
                    stroke="#FFFBEB"
                    strokeOpacity="0.7"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    fill="none"
                  />

                  {/* Delicate Wirework Scrollwork Beneath Sleigh (like reference base) */}
                  <path
                    d="M36 112 C44 100, 56 100, 62 110 C68 100, 82 100, 90 110 C98 100, 114 100, 122 110"
                    stroke="url(#piglBrightGold)"
                    strokeWidth="1.6"
                    fill="none"
                  />
                  <circle cx="52" cy="108" r="4" stroke="#FDE68A" strokeWidth="1.2" fill="none" />
                  <circle cx="80" cy="108" r="4.5" stroke="#FDE68A" strokeWidth="1.2" fill="none" />
                  <circle cx="108" cy="108" r="4" stroke="#FDE68A" strokeWidth="1.2" fill="none" />

                  {/* Sweeping Curled Golden Runner */}
                  <path
                    d="M18 112 C28 122, 126 122, 140 109 C146 103, 146 94, 138 92 C134 91, 132 95, 135 98"
                    stroke="url(#piglBrightGold)"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                {/* ========================================================= */}
                {/* GOLDEN REINS LINKING SLEIGH TO ALL 4 REINDEER             */}
                {/* ========================================================= */}
                <g opacity="0.88">
                  {/* Reins to Back-Row Pair */}
                  <path d="M126 74 Q165 66 208 66" stroke="#F59E0B" strokeWidth="1.1" fill="none" />
                  <path d="M126 74 Q225 58 318 62" stroke="#F59E0B" strokeWidth="1" fill="none" />
                  {/* Reins to Front-Row Pair */}
                  <path d="M128 77 Q175 74 226 78" stroke="#FEF08A" strokeWidth="1.35" fill="none" />
                  <path d="M128 77 Q235 68 340 74" stroke="#FEF08A" strokeWidth="1.25" fill="none" />
                </g>

                {/* ========================================================= */}
                {/* BACK-ROW PAIR OF GOLDEN REINDEER (2 of 4 — Depth Layer)   */}
                {/* ========================================================= */}
                {/* Wheel-Back Reindeer (#1) */}
                <GoldenReindeer x={160} y={24} scale={0.95} delaySec={0.28} isBackRow isFlying={isFlying} />
                {/* Lead-Back Reindeer (#2) */}
                <GoldenReindeer x={274} y={20} scale={0.95} delaySec={0.14} isBackRow isFlying={isFlying} />

                {/* ========================================================= */}
                {/* FRONT-ROW PAIR OF GOLDEN REINDEER (2 of 4 — Hero Layer)   */}
                {/* ========================================================= */}
                {/* Wheel-Front Reindeer (#3) */}
                <GoldenReindeer x={182} y={40} scale={1.06} delaySec={0.08} isFlying={isFlying} />
                {/* Lead-Front Reindeer (#4) */}
                <GoldenReindeer x={302} y={36} scale={1.08} delaySec={0} isFlying={isFlying} />
              </svg>
            </div>
            {/* Compact Holiday Arcade Launcher Pill */}
            <div className="flex justify-center mt-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsArcadeOpen(true);
                }}
                className="px-3 py-1 rounded-full bg-slate-950/90 hover:bg-slate-900 border border-amber-400/55 text-amber-200 hover:text-amber-100 text-[10.5px] font-bold tracking-wide shadow-lg backdrop-blur-xs transition-all hover:scale-105 cursor-pointer flex items-center gap-1.5"
              >
                <span>✨</span>
                <span>Play Holiday Games</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Lazy-Loaded 4-Division PIGL Holiday Mission Arcade */}
      {isArcadeOpen && (
        <Suspense fallback={null}>
          <HolidayArcadeModal isOpen={isArcadeOpen} onClose={() => setIsArcadeOpen(false)} />
        </Suspense>
      )}
    </>
  );
};

export default ChristmasHolidayEffects;
