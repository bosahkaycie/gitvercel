import React, { useEffect, useRef, useState, useCallback } from 'react';

export type HolidayGameMode = 'geosolutions' | 'metocean' | 'construction' | 'industrial';

interface GameMeta {
  id: HolidayGameMode;
  division: string;
  title: string;
  tagline: string;
  controls: string;
  serviceUrl: string;
  serviceCta: string;
  cardGradient: string;
  btnColor: string;
  borderColor: string;
  difficulty: string;
}

const GAMES: GameMeta[] = [
  {
    id: 'geosolutions',
    division: 'Geosolutions & Engineering',
    title: 'SUBSURFACE GIFT RADAR',
    tagline: 'Sweep the survey beam & tap glowing subsurface beacons before they vanish!',
    controls: 'CLICK / TAP golden beacons • Avoid red rocks',
    serviceUrl: '/services/geosolutions-engineering-services',
    serviceCta: 'Explore Geosolutions',
    cardGradient: 'from-[#0b3b2e] via-[#0e513e] to-[#082c23]',
    btnColor: 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700 text-slate-950',
    borderColor: 'border-emerald-400/60',
    difficulty: '★★☆',
  },
  {
    id: 'metocean',
    division: 'MetOcean & Marine',
    title: 'OFFSHORE SLEIGH DROP',
    tagline: 'Time your drop to land golden supply crates onto moving offshore rigs & vessels!',
    controls: 'CLICK / TAP or SPACEBAR to drop crates',
    serviceUrl: '/services/metocean-marine-solutions',
    serviceCta: 'Explore MetOcean',
    cardGradient: 'from-[#0d2f5e] via-[#134686] to-[#0a2346]',
    btnColor: 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950',
    borderColor: 'border-sky-400/60',
    difficulty: '★★★',
  },
  {
    id: 'construction',
    division: 'Integrated Construction',
    title: 'SLEIGH FLIGHT DELIVERY',
    tagline: 'Pilot the golden sleigh across snowy skies to collect assets & dodge storm clouds!',
    controls: 'MOVE MOUSE / TOUCH DRAG / ↑ ↓ ARROWS',
    serviceUrl: '/services/integrated-construction-services',
    serviceCta: 'Explore Construction',
    cardGradient: 'from-[#5c1d1d] via-[#832323] to-[#451313]',
    btnColor: 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950',
    borderColor: 'border-rose-400/60',
    difficulty: '★★☆',
  },
  {
    id: 'industrial',
    division: 'Industrial Solutions',
    title: 'PURE-FLOW FROST CATCH',
    tagline: 'Glide the sleigh to catch pure crystals & golden stars while dodging sludge!',
    controls: 'MOVE MOUSE / TOUCH DRAG / ← → ARROWS',
    serviceUrl: '/services/industrial-solutions',
    serviceCta: 'Explore Industrial',
    cardGradient: 'from-[#0d3b4c] via-[#11596e] to-[#082b38]',
    btnColor: 'bg-cyan-400 hover:bg-cyan-300 border-cyan-600 text-slate-950',
    borderColor: 'border-cyan-400/60',
    difficulty: '★☆☆',
  },
];

interface LeaderboardRow {
  id: number;
  player_name: string;
  company?: string | null;
  game_mode: HolidayGameMode;
  score: number;
  created_at: string;
}

interface HolidayArcadeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GAME_DURATION_SEC = 40;
const CANVAS_W = 760;
const CANVAS_H = 420;

function getLeaderboardApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'polarisigl.com' || host === 'www.polarisigl.com') {
      return '/api/holiday-game.php';
    }
  }
  return 'https://polarisigl.com/api/holiday-game.php';
}

function getHolidayRank(score: number): { title: string; stars: number } {
  if (score >= 1100) return { title: 'Chief Polar Commander', stars: 3 };
  if (score >= 650) return { title: 'Lead Offshore Navigator', stars: 2 };
  if (score >= 200) return { title: 'Arctic Field Specialist', stars: 1 };
  return { title: 'Holiday Explorer', stars: 1 };
}

/**
 * Lightweight Web Audio synthesizer for crisp arcade chime / hit / victory SFX.
 */
function playArcadeSfx(type: 'collect' | 'bullseye' | 'hit' | 'drop' | 'win', enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const tone = (freq: number, start: number, dur: number, wave: OscillatorType = 'triangle', gainVal = 0.08) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    if (type === 'collect') {
      tone(660, now, 0.09, 'triangle', 0.08);
      tone(880, now + 0.06, 0.12, 'triangle', 0.08);
    } else if (type === 'bullseye') {
      tone(784, now, 0.08, 'triangle', 0.09);
      tone(1046, now + 0.07, 0.09, 'triangle', 0.09);
      tone(1318, now + 0.14, 0.18, 'sine', 0.09);
    } else if (type === 'drop') {
      tone(420, now, 0.08, 'sine', 0.05);
    } else if (type === 'hit') {
      tone(170, now, 0.16, 'sawtooth', 0.06);
      tone(120, now + 0.09, 0.15, 'sawtooth', 0.05);
    } else if (type === 'win') {
      tone(523, now, 0.1, 'triangle', 0.08);
      tone(659, now + 0.1, 0.1, 'triangle', 0.08);
      tone(784, now + 0.2, 0.12, 'triangle', 0.09);
      tone(1046, now + 0.32, 0.3, 'triangle', 0.1);
    }
    setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {}
}

/**
 * Custom illustrated SVG artwork banner for each game cartridge.
 */
const GameCartridgeArt: React.FC<{ mode: HolidayGameMode }> = ({ mode }) => {
  if (mode === 'geosolutions') {
    return (
      <svg viewBox="0 0 280 86" className="w-full h-20 block" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="artGeoSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#052e23" />
            <stop offset="100%" stopColor="#0f513d" />
          </linearGradient>
        </defs>
        <rect width="280" height="86" fill="url(#artGeoSky)" />
        {/* Snowy hills */}
        <path d="M0 54 Q70 40 140 52 T280 48 L280 86 L0 86 Z" fill="#06221b" />
        <path d="M0 54 Q70 40 140 52 T280 48" stroke="#6ee7b7" strokeWidth="2" fill="none" />
        {/* Emerald radar beam */}
        <polygon points="140,18 88,86 192,86" fill="#34d399" opacity="0.22" />
        {/* Subsurface glowing stars */}
        <circle cx="118" cy="68" r="6" fill="#fde047" opacity="0.9" />
        <circle cx="164" cy="72" r="5" fill="#34d399" opacity="0.9" />
        <circle cx="220" cy="66" r="4" fill="#f87171" opacity="0.85" />
        {/* Golden sleigh silhouette */}
        <path d="M124 22 Q138 28 152 20 L158 14" stroke="#fde047" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <circle cx="162" cy="14" r="3" fill="#fbbf24" />
        <circle cx="42" cy="18" r="1.5" fill="#fff" opacity="0.8" />
        <circle cx="230" cy="22" r="2" fill="#fde047" opacity="0.8" />
      </svg>
    );
  }
  if (mode === 'metocean') {
    return (
      <svg viewBox="0 0 280 86" className="w-full h-20 block" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="artSeaSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0a1f44" />
            <stop offset="100%" stopColor="#164e8c" />
          </linearGradient>
        </defs>
        <rect width="280" height="86" fill="url(#artSeaSky)" />
        {/* Moon */}
        <circle cx="242" cy="22" r="11" fill="#fef08a" opacity="0.9" />
        {/* Waves */}
        <path d="M0 64 Q35 58 70 64 T140 64 T210 64 T280 64 L280 86 L0 86 Z" fill="#0c4a6e" />
        <path d="M0 64 Q35 58 70 64 T140 64 T210 64 T280 64" stroke="#38bdf8" strokeWidth="2" fill="none" />
        {/* Offshore Rig */}
        <rect x="112" y="48" width="56" height="16" rx="2" fill="#1e293b" stroke="#34d399" strokeWidth="1.5" />
        <line x1="122" y1="64" x2="122" y2="82" stroke="#94a3b8" strokeWidth="2.5" />
        <line x1="158" y1="64" x2="158" y2="82" stroke="#94a3b8" strokeWidth="2.5" />
        {/* Falling golden crate */}
        <rect x="133" y="28" width="13" height="13" rx="2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" />
        <line x1="139.5" y1="28" x2="139.5" y2="41" stroke="#10b981" strokeWidth="2" />
        {/* Sleigh */}
        <path d="M108 16 Q126 22 142 14" stroke="#fde047" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (mode === 'construction') {
    return (
      <svg viewBox="0 0 280 86" className="w-full h-20 block" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="artConSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b0d14" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>
        </defs>
        <rect width="280" height="86" fill="url(#artConSky)" />
        {/* Snowy pine trees & pipeline towers */}
        <polygon points="30,86 42,52 54,86" fill="#065f46" />
        <polygon points="56,86 66,58 76,86" fill="#047857" />
        <rect x="195" y="54" width="12" height="32" fill="#1e293b" />
        <rect x="214" y="44" width="14" height="42" fill="#0f172a" />
        <line x1="0" y1="80" x2="280" y2="80" stroke="#fbbf24" strokeWidth="3" opacity="0.6" />
        {/* Golden flying sleigh + sparkle trail */}
        <circle cx="54" cy="34" r="2" fill="#fde047" />
        <circle cx="68" cy="32" r="2.5" fill="#fef08a" />
        <path d="M80 34 Q98 40 116 32 L126 26" stroke="#fde047" strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* Collectible gifts & storm */}
        <rect x="164" y="24" width="15" height="15" rx="3" fill="#10b981" stroke="#fef08a" strokeWidth="1.5" />
        <circle cx="232" cy="28" r="10" fill="#94a3b8" opacity="0.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 86" className="w-full h-20 block" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="artIndSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#082f49" />
          <stop offset="100%" stopColor="#0e7490" />
        </linearGradient>
      </defs>
      <rect width="280" height="86" fill="url(#artIndSky)" />
      {/* Falling water crystals & stars */}
      <circle cx="72" cy="24" r="7" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
      <circle cx="144" cy="34" r="8" fill="#fde047" stroke="#fffbeb" strokeWidth="1.5" />
      <circle cx="212" cy="22" r="7" fill="#34d399" stroke="#ecfdf5" strokeWidth="1.5" />
      {/* Catch sleigh at bottom */}
      <path d="M114 70 Q140 78 166 70" stroke="#fde047" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <rect x="122" y="58" width="36" height="11" rx="4" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" />
    </svg>
  );
};

/**
 * Draws a sleek mini golden sleigh + reindeer silhouette on the gameplay canvas.
 */
function drawCanvasSleigh(ctx: CanvasRenderingContext2D, x: number, y: number, facingRight = true) {
  ctx.save();
  ctx.translate(x, y);
  if (!facingRight) ctx.scale(-1, 1);

  ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
  ctx.shadowBlur = 14;

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-26, 12);
  ctx.quadraticCurveTo(0, 17, 16, 10);
  ctx.stroke();

  const grad = ctx.createLinearGradient(-24, -10, 16, 12);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.5, '#F59E0B');
  grad.addColorStop(1, '#B45309');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-24, -6);
  ctx.quadraticCurveTo(-22, 10, -8, 10);
  ctx.lineTo(10, 10);
  ctx.quadraticCurveTo(16, 8, 14, -2);
  ctx.quadraticCurveTo(4, 2, -6, 0);
  ctx.quadraticCurveTo(-16, -2, -24, -6);
  ctx.fill();

  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.lineTo(30, -2);
  ctx.stroke();

  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.ellipse(34, 1, 9, 4.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(43, -6, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(42, -9);
  ctx.lineTo(40, -15);
  ctx.moveTo(44, -9);
  ctx.lineTo(47, -14);
  ctx.stroke();

  ctx.restore();
}

const HolidayArcadeModal: React.FC<HolidayArcadeModalProps> = ({ isOpen, onClose }) => {
  const [screen, setScreen] = useState<'hub' | 'playing' | 'result'>('hub');
  const [activeMode, setActiveMode] = useState<HolidayGameMode>('metocean');
  const [liveScore, setLiveScore] = useState(0);
  const [liveTimeLeft, setLiveTimeLeft] = useState(GAME_DURATION_SEC);
  const [liveStreak, setLiveStreak] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const soundRef = useRef(true);

  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [totalPlays, setTotalPlays] = useState(0);
  const [lbFilter, setLbFilter] = useState<'all' | HolidayGameMode>('all');
  const [playerName, setPlayerName] = useState('');
  const [playerCompany, setPlayerCompany] = useState('');
  const [submittingScore, setSubmittingScore] = useState(false);
  const [scoreSubmitted, setScoreSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  const loadLeaderboard = useCallback(async (mode: 'all' | HolidayGameMode = 'all') => {
    try {
      const r = await fetch(`${getLeaderboardApiUrl()}?mode=${encodeURIComponent(mode)}&_t=${Date.now()}`);
      const j = await r.json();
      if (r.ok && j?.success) {
        setLeaderboard(Array.isArray(j.leaderboard) ? j.leaderboard : []);
        setTotalPlays(Number(j.totalPlays || 0));
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (isOpen) loadLeaderboard(lbFilter);
  }, [isOpen, lbFilter, loadLeaderboard]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const startGame = (mode: HolidayGameMode) => {
    playArcadeSfx('collect', soundRef.current);
    setActiveMode(mode);
    setLiveScore(0);
    setLiveStreak(0);
    setLiveTimeLeft(GAME_DURATION_SEC);
    setScoreSubmitted(false);
    setSubmitError(null);
    setScreen('playing');
  };

  // =========================================================================
  // 60FPS ARCADE GAMEPLAY ENGINE WITH PARTICLE BURSTS & MICRO SCREEN SHAKE
  // =========================================================================
  useEffect(() => {
    if (!isOpen || screen !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let score = 0;
    let streak = 0;
    let ended = false;
    let shakeFrames = 0;
    const startTime = performance.now();

    const pointer = { x: CANVAS_W / 2, y: CANVAS_H / 2 };
    const keys: Record<string, boolean> = {};

    const snow = Array.from({ length: 48 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      r: 1.2 + Math.random() * 2.2,
      vy: 0.6 + Math.random() * 1.2,
    }));

    const popups: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    const particles: Array<{ x: number; y: number; vx: number; vy: number; r: number; color: string; life: number }> = [];

    const addPopup = (x: number, y: number, text: string, color: string) => {
      popups.push({ x, y, text, color, life: 42 });
    };
    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 1.5 + Math.random() * 3.4;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2 + Math.random() * 2.5,
          color,
          life: 24 + Math.random() * 12,
        });
      }
    };

    // Mode states
    const radarTargets: Array<{ x: number; y: number; r: number; kind: 'gold' | 'emerald' | 'hazard'; life: number; maxLife: number }> = [];
    let radarSpawnTimer = 0;

    const sleighDrop = { x: 80, y: 68, vx: 3.3 };
    const crates: Array<{ x: number; y: number; vy: number }> = [];
    const vessels: Array<{ x: number; y: number; w: number; vx: number; kind: 'rig' | 'vessel'; points: number }> = [
      { x: 140, y: 345, w: 98, vx: 1.6, kind: 'rig', points: 100 },
      { x: 460, y: 360, w: 80, vx: -2.2, kind: 'vessel', points: 140 },
    ];
    let dropCooldown = 0;

    const flightSleigh = { x: 110, y: CANVAS_H / 2, targetY: CANVAS_H / 2 };
    const flightItems: Array<{ x: number; y: number; r: number; vx: number; kind: 'asset' | 'gift' | 'storm' }> = [];
    let flightSpawnTimer = 0;

    const catchSleigh = { x: CANVAS_W / 2, targetX: CANVAS_W / 2, y: CANVAS_H - 46 };
    const droplets: Array<{ x: number; y: number; r: number; vy: number; kind: 'pure' | 'gold' | 'sludge' }> = [];
    let dropSpawnTimer = 0;

    const toCanvasCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * CANVAS_W,
        y: ((clientY - rect.top) / rect.height) * CANVAS_H,
      };
    };

    const triggerDrop = () => {
      if (activeMode !== 'metocean' || dropCooldown > 0) return;
      crates.push({ x: sleighDrop.x, y: sleighDrop.y + 16, vy: 5.5 });
      playArcadeSfx('drop', soundRef.current);
      dropCooldown = 16;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pos = toCanvasCoords(e.clientX, e.clientY);
      pointer.x = pos.x;
      pointer.y = pos.y;
      flightSleigh.targetY = Math.max(46, Math.min(CANVAS_H - 52, pos.y));
      catchSleigh.targetX = Math.max(54, Math.min(CANVAS_W - 54, pos.x));
    };

    const handlePointerDown = (e: PointerEvent) => {
      const pos = toCanvasCoords(e.clientX, e.clientY);
      pointer.x = pos.x;
      pointer.y = pos.y;

      if (activeMode === 'metocean') {
        triggerDrop();
      } else if (activeMode === 'geosolutions') {
        for (let i = radarTargets.length - 1; i >= 0; i--) {
          const t = radarTargets[i];
          if (Math.hypot(pos.x - t.x, pos.y - t.y) <= t.r + 14) {
            if (t.kind === 'hazard') {
              score = Math.max(0, score - 60);
              streak = 0;
              shakeFrames = 8;
              playArcadeSfx('hit', soundRef.current);
              spawnBurst(t.x, t.y, '#F87171', 12);
              addPopup(t.x, t.y, '-60 ROCK!', '#F87171');
            } else {
              streak++;
              const pts = (t.kind === 'gold' ? 120 : 80) + Math.min(60, streak * 10);
              score += pts;
              playArcadeSfx(t.kind === 'gold' ? 'bullseye' : 'collect', soundRef.current);
              spawnBurst(t.x, t.y, t.kind === 'gold' ? '#FDE047' : '#34D399', 14);
              addPopup(t.x, t.y, `+${pts}`, '#FDE047');
            }
            radarTargets.splice(i, 1);
            setLiveScore(score);
            setLiveStreak(streak);
            break;
          }
        }
      } else if (activeMode === 'construction') {
        flightSleigh.targetY = Math.max(46, Math.min(CANVAS_H - 52, pos.y));
      } else if (activeMode === 'industrial') {
        catchSleigh.targetX = Math.max(54, Math.min(CANVAS_W - 54, pos.x));
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      keys[e.key] = true;
      if (e.key === ' ' && activeMode === 'metocean') {
        e.preventDefault();
        triggerDrop();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keys[e.key] = false;
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let lastTimerSecond = GAME_DURATION_SEC;

    const loop = (now: number) => {
      if (ended) return;

      const elapsedSec = (now - startTime) / 1000;
      const remaining = Math.max(0, Math.ceil(GAME_DURATION_SEC - elapsedSec));
      if (remaining !== lastTimerSecond) {
        lastTimerSecond = remaining;
        setLiveTimeLeft(remaining);
      }

      if (elapsedSec >= GAME_DURATION_SEC) {
        ended = true;
        playArcadeSfx('win', soundRef.current);
        setFinalScore(score);
        setScreen('result');
        return;
      }

      ctx.save();
      if (shakeFrames > 0) {
        shakeFrames--;
        ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bg.addColorStop(0, '#09142b');
      bg.addColorStop(0.6, '#132a4f');
      bg.addColorStop(1, '#0c4a3e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (const s of snow) {
        s.y += s.vy;
        if (s.y > CANVAS_H) {
          s.y = -4;
          s.x = Math.random() * CANVAS_W;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // MODE 1: GEOSOLUTIONS
      if (activeMode === 'geosolutions') {
        ctx.fillStyle = 'rgba(6, 30, 26, 0.9)';
        ctx.fillRect(0, 125, CANVAS_W, CANVAS_H - 125);
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 125);
        ctx.lineTo(CANVAS_W, 125);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
        ctx.lineWidth = 1;
        for (let gx = 40; gx < CANVAS_W; gx += 60) {
          ctx.beginPath();
          ctx.moveTo(gx, 125);
          ctx.lineTo(gx, CANVAS_H);
          ctx.stroke();
        }
        for (let gy = 175; gy < CANVAS_H; gy += 55) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(CANVAS_W, gy);
          ctx.stroke();
        }

        const sx = Math.max(60, Math.min(CANVAS_W - 60, pointer.x));
        const coneGrad = ctx.createLinearGradient(sx, 78, sx, CANVAS_H);
        coneGrad.addColorStop(0, 'rgba(52, 211, 153, 0.34)');
        coneGrad.addColorStop(1, 'rgba(52, 211, 153, 0.03)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(sx, 78);
        ctx.lineTo(sx - 95, CANVAS_H);
        ctx.lineTo(sx + 95, CANVAS_H);
        ctx.closePath();
        ctx.fill();

        drawCanvasSleigh(ctx, sx, 68, true);

        radarSpawnTimer++;
        if (radarSpawnTimer >= 32 && radarTargets.length < 7) {
          radarSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.24 ? 'hazard' : roll < 0.65 ? 'emerald' : 'gold';
          radarTargets.push({
            x: 60 + Math.random() * (CANVAS_W - 120),
            y: 158 + Math.random() * (CANVAS_H - 195),
            r: kind === 'gold' ? 21 : 23,
            kind,
            life: 0,
            maxLife: kind === 'gold' ? 115 : 145,
          });
        }

        for (let i = radarTargets.length - 1; i >= 0; i--) {
          const t = radarTargets[i];
          t.life++;
          if (t.life >= t.maxLife) {
            radarTargets.splice(i, 1);
            continue;
          }
          const pulse = 1 + Math.sin(t.life * 0.16) * 0.12;
          const fade = Math.min(1, (t.maxLife - t.life) / 25);
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.r * pulse, 0, Math.PI * 2);
          ctx.fillStyle =
            t.kind === 'hazard'
              ? 'rgba(239, 68, 68, 0.32)'
              : t.kind === 'gold'
              ? 'rgba(250, 204, 21, 0.34)'
              : 'rgba(16, 185, 129, 0.34)';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle =
            t.kind === 'hazard' ? '#F87171' : t.kind === 'gold' ? '#FDE047' : '#34D399';
          ctx.stroke();

          ctx.font = 'bold 17px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(t.kind === 'hazard' ? '🪨' : t.kind === 'gold' ? '⭐' : '📡', t.x, t.y);
          ctx.restore();
        }
      }

      // MODE 2: METOCEAN
      if (activeMode === 'metocean') {
        if (dropCooldown > 0) dropCooldown--;

        ctx.fillStyle = '#0369a1';
        ctx.fillRect(0, 355, CANVAS_W, CANVAS_H - 355);
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let wx = 0; wx <= CANVAS_W; wx += 20) {
          const wy = 355 + Math.sin(wx * 0.04 + now * 0.004) * 4.5;
          if (wx === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        sleighDrop.x += sleighDrop.vx;
        if (sleighDrop.x > CANVAS_W - 64) {
          sleighDrop.x = CANVAS_W - 64;
          sleighDrop.vx = -Math.abs(sleighDrop.vx);
        } else if (sleighDrop.x < 64) {
          sleighDrop.x = 64;
          sleighDrop.vx = Math.abs(sleighDrop.vx);
        }
        drawCanvasSleigh(ctx, sleighDrop.x, sleighDrop.y, sleighDrop.vx > 0);

        ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(sleighDrop.x, sleighDrop.y + 16);
        ctx.lineTo(sleighDrop.x, 355);
        ctx.stroke();
        ctx.setLineDash([]);

        for (const v of vessels) {
          v.x += v.vx;
          if (v.x > CANVAS_W - v.w / 2 - 12 || v.x < v.w / 2 + 12) v.vx *= -1;
          ctx.save();
          ctx.fillStyle = v.kind === 'rig' ? '#1e293b' : '#0f766e';
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 2.2;
          ctx.fillRect(v.x - v.w / 2, v.y - 16, v.w, 22);
          ctx.strokeRect(v.x - v.w / 2, v.y - 16, v.w, 22);
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(v.x, v.y - 22, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 10px monospace';
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText(v.kind === 'rig' ? 'OFFSHORE RIG' : 'SURVEY VESSEL', v.x, v.y - 2);
          ctx.restore();
        }

        for (let i = crates.length - 1; i >= 0; i--) {
          const c = crates[i];
          c.y += c.vy;

          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2;
          ctx.fillRect(c.x - 10, c.y - 10, 20, 20);
          ctx.strokeRect(c.x - 10, c.y - 10, 20, 20);
          ctx.fillStyle = '#10B981';
          ctx.fillRect(c.x - 2, c.y - 10, 4, 20);
          ctx.fillRect(c.x - 10, c.y - 2, 20, 4);

          let hit = false;
          for (const v of vessels) {
            if (Math.abs(c.x - v.x) <= v.w / 2 + 10 && Math.abs(c.y - (v.y - 10)) <= 20) {
              hit = true;
              streak++;
              const bullseye = Math.abs(c.x - v.x) < 18;
              const pts = v.points + (bullseye ? 50 : 0) + Math.min(80, streak * 15);
              score += pts;
              playArcadeSfx(bullseye ? 'bullseye' : 'collect', soundRef.current);
              spawnBurst(c.x, c.y, '#FDE047', bullseye ? 18 : 12);
              addPopup(c.x, c.y - 12, bullseye ? `BULLSEYE +${pts}` : `+${pts}`, '#FDE047');
              setLiveScore(score);
              setLiveStreak(streak);
              break;
            }
          }

          if (hit) {
            crates.splice(i, 1);
          } else if (c.y > 362) {
            streak = 0;
            setLiveStreak(0);
            spawnBurst(c.x, 355, '#38BDF8', 8);
            addPopup(c.x, 345, 'SPLASH!', '#7DD3FC');
            crates.splice(i, 1);
          }
        }
      }

      // MODE 3: CONSTRUCTION
      if (activeMode === 'construction') {
        if (keys['ArrowUp'] || keys['w']) flightSleigh.targetY = Math.max(46, flightSleigh.targetY - 7);
        if (keys['ArrowDown'] || keys['s']) flightSleigh.targetY = Math.min(CANVAS_H - 52, flightSleigh.targetY + 7);
        flightSleigh.y += (flightSleigh.targetY - flightSleigh.y) * 0.16;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(0, CANVAS_H - 28, CANVAS_W, 28);
        drawCanvasSleigh(ctx, flightSleigh.x, flightSleigh.y, true);

        flightSpawnTimer++;
        if (flightSpawnTimer >= 26) {
          flightSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.3 ? 'storm' : roll < 0.72 ? 'asset' : 'gift';
          flightItems.push({
            x: CANVAS_W + 24,
            y: 44 + Math.random() * (CANVAS_H - 96),
            r: kind === 'storm' ? 22 : 19,
            vx: -(3.5 + Math.random() * 2.1),
            kind,
          });
        }

        for (let i = flightItems.length - 1; i >= 0; i--) {
          const it = flightItems[i];
          it.x += it.vx;
          if (it.x < -30) {
            flightItems.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
          ctx.fillStyle =
            it.kind === 'storm'
              ? 'rgba(239, 68, 68, 0.32)'
              : it.kind === 'gift'
              ? 'rgba(250, 204, 21, 0.34)'
              : 'rgba(16, 185, 129, 0.34)';
          ctx.fill();
          ctx.strokeStyle = it.kind === 'storm' ? '#F87171' : it.kind === 'gift' ? '#FDE047' : '#34D399';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.font = '17px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.kind === 'storm' ? '⛈️' : it.kind === 'gift' ? '🎁' : '🏗️', it.x, it.y);
          ctx.restore();

          if (Math.hypot(it.x - flightSleigh.x, it.y - flightSleigh.y) < it.r + 24) {
            if (it.kind === 'storm') {
              score = Math.max(0, score - 75);
              streak = 0;
              shakeFrames = 9;
              playArcadeSfx('hit', soundRef.current);
              spawnBurst(it.x, it.y, '#F87171', 14);
              addPopup(it.x, it.y, '-75 STORM!', '#F87171');
            } else {
              streak++;
              const pts = (it.kind === 'gift' ? 120 : 85) + Math.min(60, streak * 10);
              score += pts;
              playArcadeSfx(it.kind === 'gift' ? 'bullseye' : 'collect', soundRef.current);
              spawnBurst(it.x, it.y, it.kind === 'gift' ? '#FDE047' : '#34D399', 14);
              addPopup(it.x, it.y, `+${pts}`, '#FDE047');
            }
            flightItems.splice(i, 1);
            setLiveScore(score);
            setLiveStreak(streak);
          }
        }
      }

      // MODE 4: INDUSTRIAL
      if (activeMode === 'industrial') {
        if (keys['ArrowLeft'] || keys['a']) catchSleigh.targetX = Math.max(54, catchSleigh.targetX - 9);
        if (keys['ArrowRight'] || keys['d']) catchSleigh.targetX = Math.min(CANVAS_W - 54, catchSleigh.targetX + 9);
        const dx = catchSleigh.targetX - catchSleigh.x;
        catchSleigh.x += dx * 0.18;

        drawCanvasSleigh(ctx, catchSleigh.x, catchSleigh.y, dx >= -0.5);

        dropSpawnTimer++;
        if (dropSpawnTimer >= 23) {
          dropSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.28 ? 'sludge' : roll < 0.72 ? 'pure' : 'gold';
          droplets.push({
            x: 36 + Math.random() * (CANVAS_W - 72),
            y: -18,
            r: 19,
            vy: 3.0 + Math.random() * 2.1,
            kind,
          });
        }

        for (let i = droplets.length - 1; i >= 0; i--) {
          const d = droplets[i];
          d.y += d.vy;
          if (d.y > CANVAS_H + 24) {
            droplets.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fillStyle =
            d.kind === 'sludge'
              ? 'rgba(239, 68, 68, 0.32)'
              : d.kind === 'gold'
              ? 'rgba(250, 204, 21, 0.34)'
              : 'rgba(56, 189, 248, 0.34)';
          ctx.fill();
          ctx.strokeStyle = d.kind === 'sludge' ? '#F87171' : d.kind === 'gold' ? '#FDE047' : '#38BDF8';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.font = '17px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(d.kind === 'sludge' ? '🛢️' : d.kind === 'gold' ? '✨' : '💧', d.x, d.y);
          ctx.restore();

          if (Math.abs(d.x - catchSleigh.x) < 42 && Math.abs(d.y - catchSleigh.y) < 26) {
            if (d.kind === 'sludge') {
              score = Math.max(0, score - 70);
              streak = 0;
              shakeFrames = 8;
              playArcadeSfx('hit', soundRef.current);
              spawnBurst(d.x, d.y, '#F87171', 12);
              addPopup(d.x, d.y - 10, '-70 SLUDGE!', '#F87171');
            } else {
              streak++;
              const pts = (d.kind === 'gold' ? 125 : 80) + Math.min(60, streak * 10);
              score += pts;
              playArcadeSfx(d.kind === 'gold' ? 'bullseye' : 'collect', soundRef.current);
              spawnBurst(d.x, d.y, d.kind === 'gold' ? '#FDE047' : '#38BDF8', 14);
              addPopup(d.x, d.y - 10, `+${pts}`, '#FDE047');
            }
            droplets.splice(i, 1);
            setLiveScore(score);
            setLiveStreak(streak);
          }
        }
      }

      // Draw particle bursts
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life--;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, pt.life / 20);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 1.25;
        p.life--;
        if (p.life <= 0) {
          popups.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life / 18);
        ctx.font = '900 15px sans-serif';
        ctx.fillStyle = p.color;
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      ctx.restore();
      animId = window.requestAnimationFrame(loop);
    };

    animId = window.requestAnimationFrame(loop);

    return () => {
      ended = true;
      window.cancelAnimationFrame(animId);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isOpen, screen, activeMode]);

  if (!isOpen) return null;

  const activeMeta = GAMES.find((g) => g.id === activeMode) || GAMES[0];
  const rankInfo = getHolidayRank(finalScore);
  const timerPct = Math.max(0, Math.min(100, (liveTimeLeft / GAME_DURATION_SEC) * 100));

  const handleSubmitLeaderboard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim() || finalScore <= 0) return;
    setSubmittingScore(true);
    setSubmitError(null);
    try {
      const r = await fetch(getLeaderboardApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_name: playerName.trim(),
          company: playerCompany.trim(),
          game_mode: activeMode,
          score: finalScore,
        }),
      });
      const j = await r.json();
      if (!r.ok || !j?.success) {
        setSubmitError(j?.error || 'Could not save score.');
      } else {
        setScoreSubmitted(true);
        loadLeaderboard(lbFilter);
      }
    } catch {
      setSubmitError('Network error saving score.');
    } finally {
      setSubmittingScore(false);
    }
  };

  const shareMessage = `🎄 I scored ${finalScore} pts playing "${activeMeta.title}" on the PIGL Holiday Arcade! Beat my score at https://polarisigl.com/`;

  const handleCopyShare = () => {
    navigator.clipboard.writeText(shareMessage);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  const marqueeBulbs = Array.from({ length: 18 }, (_, i) => i);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-[#040a18]/88 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
    >
      {/* Tactile Winter Arcade Cabinet Shell */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl rounded-[28px] p-[4px] bg-gradient-to-b from-amber-300 via-amber-500 to-amber-800 shadow-[0_25px_80px_rgba(0,0,0,0.85),0_0_50px_rgba(245,158,11,0.28)] my-auto"
      >
        <div className="relative rounded-[24px] overflow-hidden bg-gradient-to-b from-[#0f2247] via-[#0c1a38] to-[#081226] text-white">
          {/* Glowing Arcade Marquee Bulbs Strip */}
          <div className="h-3.5 bg-[#1b0c12] border-b border-amber-500/40 flex items-center justify-around px-3">
            {marqueeBulbs.map((i) => {
              const color = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#34d399' : '#f87171';
              return (
                <span
                  key={i}
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{
                    backgroundColor: color,
                    boxShadow: `0 0 8px 1px ${color}`,
                    animationDelay: `${(i % 4) * 0.25}s`,
                  }}
                />
              );
            })}
          </div>

          {/* Festive Arcade Marquee Header */}
          <div className="relative px-5 sm:px-6 py-4 bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#065f46] border-b-4 border-amber-400/70 flex flex-wrap items-center justify-between gap-3">
            {/* Subtle snow drift accent along bottom of header */}
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-600 border-2 border-amber-100 shadow-lg flex items-center justify-center text-2xl shrink-0">
                🎮
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-200 drop-shadow-xs">
                  PIGL NORTH POLE EDITION
                </div>
                <h2
                  className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase"
                  style={{ textShadow: '0 3px 0 rgba(15, 23, 42, 0.7)' }}
                >
                  Holiday Mission Arcade
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                title={soundOn ? 'Mute game sound effects' : 'Enable game sound effects'}
                className="px-3 py-1.5 rounded-xl bg-slate-950/60 hover:bg-slate-950 border-2 border-amber-300/40 text-xs font-extrabold text-amber-200 cursor-pointer transition-transform active:scale-95"
              >
                {soundOn ? '🔊 SFX ON' : '🔇 SFX OFF'}
              </button>

              {screen !== 'hub' && (
                <button
                  type="button"
                  onClick={() => setScreen('hub')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 active:border-b-0 active:translate-y-0.5 text-slate-950 text-xs font-black uppercase cursor-pointer transition-all"
                >
                  Missions
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-xl bg-slate-950/70 hover:bg-rose-700 border-2 border-white/25 text-white text-xs font-black uppercase cursor-pointer transition-colors"
              >
                ✕ Exit
              </button>
            </div>
          </div>

          {/* =============================================================== */}
          {/* SCREEN 1: GAME CARTRIDGE SELECT HUB + HALL OF FAME              */}
          {/* =============================================================== */}
          {screen === 'hub' && (
            <div className="p-5 sm:p-6 space-y-5">
              {/* 4 Illustrated Game Cartridges */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {GAMES.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => startGame(g.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        startGame(g.id);
                      }
                    }}
                    className={`rounded-2xl overflow-hidden border-2 ${g.borderColor} bg-gradient-to-br ${g.cardGradient} shadow-[0_10px_25px_rgba(0,0,0,0.45)] hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(251,191,36,0.22)] transition-all cursor-pointer flex flex-col group`}
                  >
                    {/* Illustrated SVG Game Scene Banner */}
                    <div className="relative border-b-2 border-white/15 overflow-hidden">
                      <GameCartridgeArt mode={g.id} />
                      <span className="absolute top-2 left-2.5 px-2 py-0.5 rounded-md bg-slate-950/80 border border-white/20 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                        {g.division}
                      </span>
                      <span className="absolute top-2 right-2.5 px-2 py-0.5 rounded-md bg-slate-950/80 border border-amber-400/40 text-[10px] font-black text-amber-300">
                        {g.difficulty}
                      </span>
                    </div>

                    {/* Cartridge Body */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <h3
                          className="text-base font-black tracking-wide text-white group-hover:text-amber-200 transition-colors"
                          style={{ textShadow: '0 2px 0 rgba(0,0,0,0.5)' }}
                        >
                          {g.title}
                        </h3>
                        <p className="text-xs text-slate-200/85 mt-1 leading-relaxed">{g.tagline}</p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[10.5px] font-bold text-amber-100/75 truncate">
                          {g.controls.split('•')[0]}
                        </span>
                        <span
                          className={`px-4 py-1.5 rounded-xl border-b-4 text-xs font-black uppercase tracking-wider shrink-0 shadow-md transition-transform group-active:translate-y-0.5 ${g.btnColor}`}
                        >
                          ▶ Play
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* North Pole Hall of Fame Leaderboard */}
              <div className="p-4 rounded-2xl bg-[#071124]/90 border-2 border-amber-400/35 shadow-inner space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🏆</span>
                    <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300">
                      North Pole Hall of Fame
                    </h3>
                    {totalPlays > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-[10.5px] font-bold text-amber-200">
                        {totalPlays} missions played
                      </span>
                    )}
                  </div>
                  <select
                    value={lbFilter}
                    onChange={(e) => setLbFilter(e.target.value as any)}
                    className="px-3 py-1 rounded-xl bg-slate-900 border-2 border-slate-700 text-xs font-bold text-amber-200 cursor-pointer"
                  >
                    <option value="all">All Missions</option>
                    {GAMES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>

                {leaderboard.length === 0 ? (
                  <p className="text-xs text-slate-300/80 py-1.5">
                    No high scores yet — pick any cartridge above and claim the #1 Trophy!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {leaderboard.slice(0, 6).map((row, idx) => {
                      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                      return (
                        <div
                          key={row.id}
                          className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-black text-amber-300 text-sm">{medal}</span>
                            <div className="truncate">
                              <span className="font-extrabold text-white">{row.player_name}</span>
                              {row.company && <span className="text-slate-400"> &middot; {row.company}</span>}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 font-mono font-black text-emerald-300 shrink-0">
                            {row.score}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* SCREEN 2: LIVE ARCADE HUD + 60FPS GAME SCREEN                   */}
          {/* =============================================================== */}
          {screen === 'playing' && (
            <div className="p-4 sm:p-5 space-y-3">
              {/* Tactile Arcade Scoreboard HUD */}
              <div className="grid grid-cols-12 gap-2.5 items-center bg-[#071124] p-3 rounded-2xl border-2 border-amber-400/35">
                <div className="col-span-5 sm:col-span-4 min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400 truncate">
                    {activeMeta.division}
                  </div>
                  <div className="text-xs sm:text-sm font-black text-white truncate">{activeMeta.title}</div>
                </div>

                {/* Score & Streak Pods */}
                <div className="col-span-7 sm:col-span-4 flex items-center justify-end sm:justify-center gap-2">
                  <div className="px-3 py-1 rounded-xl bg-slate-900 border-2 border-amber-400/50 text-center min-w-[78px]">
                    <div className="text-[9px] font-black uppercase tracking-widest text-amber-300">SCORE</div>
                    <div className="font-mono text-base sm:text-lg font-black text-white leading-tight">{liveScore}</div>
                  </div>
                  {liveStreak > 1 && (
                    <div className="px-2.5 py-1 rounded-xl bg-emerald-950 border-2 border-emerald-400/60 text-center">
                      <div className="text-[9px] font-black uppercase tracking-widest text-emerald-300">COMBO</div>
                      <div className="font-mono text-base sm:text-lg font-black text-amber-300 leading-tight">
                        {liveStreak}x
                      </div>
                    </div>
                  )}
                </div>

                {/* Countdown Energy Bar */}
                <div className="col-span-12 sm:col-span-4 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase">
                    <span className="text-slate-300">TIME LEFT</span>
                    <span className={liveTimeLeft <= 8 ? 'text-rose-400 animate-pulse' : 'text-amber-300'}>
                      {liveTimeLeft}s
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-900 border border-slate-700 overflow-hidden p-0.5">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        liveTimeLeft <= 8
                          ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                          : 'bg-gradient-to-r from-emerald-500 to-amber-400'
                      }`}
                      style={{ width: `${timerPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Beveled Arcade Monitor Screen */}
              <div className="relative rounded-2xl overflow-hidden border-4 border-slate-800 shadow-[inset_0_0_24px_rgba(0,0,0,0.8)] bg-slate-950 touch-none select-none">
                <canvas
                  ref={canvasRef}
                  width={CANVAS_W}
                  height={CANVAS_H}
                  className="w-full h-auto block cursor-crosshair"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
                <span className="font-bold text-amber-200/90">{activeMeta.controls}</span>
                <button
                  type="button"
                  onClick={() => startGame(activeMode)}
                  className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-300 font-black uppercase text-[11px] cursor-pointer"
                >
                  ↻ Restart
                </button>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* SCREEN 3: VICTORY PODIUM + LEADERBOARD + SOCIAL SHARE           */}
          {/* =============================================================== */}
          {screen === 'result' && (
            <div className="p-6 space-y-5 text-center">
              {/* 3-Star Victory Banner */}
              <div className="space-y-2">
                <div className="flex items-center justify-center gap-2 text-3xl sm:text-4xl">
                  {[1, 2, 3].map((s) => (
                    <span
                      key={s}
                      className={s <= rankInfo.stars ? 'text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.8)]' : 'text-slate-700'}
                    >
                      ★
                    </span>
                  ))}
                </div>
                <div className="text-xs font-black uppercase tracking-widest text-emerald-400">
                  {activeMeta.title} — COMPLETE!
                </div>
                <div
                  className="text-5xl sm:text-6xl font-black text-amber-300 font-mono"
                  style={{ textShadow: '0 4px 0 rgba(120, 53, 15, 0.8)' }}
                >
                  {finalScore}
                </div>
                <div className="inline-block px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-black uppercase tracking-wider">
                  🏅 {rankInfo.title}
                </div>
              </div>

              {/* Optional Leaderboard Submission */}
              {finalScore > 0 && !scoreSubmitted ? (
                <form
                  onSubmit={handleSubmitLeaderboard}
                  className="max-w-md mx-auto p-4 rounded-2xl bg-[#071124] border-2 border-amber-400/40 space-y-2.5 text-left"
                >
                  <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                    🏆 Claim Your Spot on the Hall of Fame
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Your Name *"
                      className="px-3 py-2 rounded-xl bg-slate-900 border-2 border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                    />
                    <input
                      type="text"
                      value={playerCompany}
                      onChange={(e) => setPlayerCompany(e.target.value)}
                      placeholder="Company (Optional)"
                      className="px-3 py-2 rounded-xl bg-slate-900 border-2 border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  {submitError && <div className="text-[11px] text-rose-400 font-bold">{submitError}</div>}
                  <button
                    type="submit"
                    disabled={submittingScore}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 active:translate-y-0.5 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  >
                    {submittingScore ? 'Saving...' : 'Post High Score'}
                  </button>
                </form>
              ) : scoreSubmitted ? (
                <div className="max-w-md mx-auto px-4 py-2.5 rounded-xl bg-emerald-500/20 border-2 border-emerald-400/50 text-emerald-200 text-xs font-black">
                  🎉 Score posted to the North Pole Hall of Fame!
                </div>
              ) : null}

              {/* Social Challenge Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white text-xs font-black uppercase"
                >
                  WhatsApp Challenge
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://polarisigl.com/')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 border-b-4 border-sky-800 text-white text-xs font-black uppercase"
                >
                  Share on LinkedIn
                </a>
                <button
                  type="button"
                  onClick={handleCopyShare}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border-b-4 border-slate-950 text-amber-200 text-xs font-black uppercase cursor-pointer"
                >
                  {copiedShare ? '✓ Copied!' : 'Copy Score'}
                </button>
              </div>

              {/* Chunky 3D Arcade Action Buttons */}
              <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startGame(activeMode)}
                  className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 active:border-b-0 active:translate-y-0.5 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer"
                >
                  ▶ Play Again
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('hub')}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 border-b-4 border-rose-800 active:border-b-0 active:translate-y-0.5 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                >
                  Choose Another Game
                </button>
                <a
                  href={activeMeta.serviceUrl}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border-2 border-emerald-400/50 text-emerald-300 text-xs font-black uppercase"
                >
                  {activeMeta.serviceCta} &rarr;
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HolidayArcadeModal;
