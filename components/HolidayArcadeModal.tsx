import React, { useEffect, useRef, useState, useCallback } from 'react';

export type HolidayGameMode = 'geosolutions' | 'metocean' | 'construction' | 'industrial';

interface GameMeta {
  id: HolidayGameMode;
  division: string;
  title: string;
  tagline: string;
  controls: string;
  accent: string;
  serviceUrl: string;
  serviceCta: string;
  badge: string;
}

const GAMES: GameMeta[] = [
  {
    id: 'geosolutions',
    division: 'Geosolutions & Engineering',
    title: 'Subsurface Gift Radar',
    tagline: 'Scan snowy terrain with your survey beam and tap glowing subsurface beacons before they fade.',
    controls: 'Click / Tap glowing golden beacons • Avoid red rock hazards',
    accent: 'from-emerald-600 to-teal-700',
    serviceUrl: '/services/geosolutions-engineering-services',
    serviceCta: 'Explore Geosolutions & Survey',
    badge: '📡 Survey & Radar',
  },
  {
    id: 'metocean',
    division: 'MetOcean & Marine Solutions',
    title: 'Offshore Sleigh Drop',
    tagline: 'Drop golden supply crates from the flying sleigh onto moving offshore platforms & survey vessels.',
    controls: 'Click / Tap or press Spacebar to release crate',
    accent: 'from-sky-600 to-indigo-700',
    serviceUrl: '/services/metocean-marine-solutions',
    serviceCta: 'Explore MetOcean & Marine',
    badge: '⚓ Offshore Precision',
  },
  {
    id: 'construction',
    division: 'Integrated Construction Services',
    title: 'Sleigh Flight: Asset Delivery',
    tagline: 'Steer the golden sleigh through snowy skies to collect pipeline & civil assets and dodge storms.',
    controls: 'Move Mouse / Touch Drag / Up & Down Arrows to steer',
    accent: 'from-amber-600 to-orange-700',
    serviceUrl: '/services/integrated-construction-services',
    serviceCta: 'Explore Integrated Construction',
    badge: '🏗️ Flight & Delivery',
  },
  {
    id: 'industrial',
    division: 'Industrial Solutions',
    title: 'Pure-Flow Frost Catch',
    tagline: 'Glide the sleigh to catch pure water crystals & emerald filters while dodging sludge blocks.',
    controls: 'Move Mouse / Touch Drag / Left & Right Arrows to catch',
    accent: 'from-cyan-600 to-emerald-700',
    serviceUrl: '/services/industrial-solutions',
    serviceCta: 'Explore Industrial Solutions',
    badge: '💧 Water & Integrity',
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

function getHolidayRank(score: number): string {
  if (score >= 1200) return 'Chief Polar Engineering Director';
  if (score >= 800) return 'Lead Offshore Navigator';
  if (score >= 450) return 'Senior Field Specialist';
  return 'Holiday Survey Explorer';
}

/**
 * Draws a sleek mini golden sleigh + reindeer silhouette on the game canvas.
 */
function drawCanvasSleigh(ctx: CanvasRenderingContext2D, x: number, y: number, facingRight = true) {
  ctx.save();
  ctx.translate(x, y);
  if (!facingRight) ctx.scale(-1, 1);

  // Subtle warm glow
  ctx.shadowColor = 'rgba(251, 191, 36, 0.7)';
  ctx.shadowBlur = 12;

  // Runner
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-26, 12);
  ctx.quadraticCurveTo(0, 17, 16, 10);
  ctx.stroke();

  // Sleigh body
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

  // Reins
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.lineTo(30, -2);
  ctx.stroke();

  // Mini Golden Reindeer
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.ellipse(34, 1, 9, 4.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // Head & antlers
  ctx.beginPath();
  ctx.arc(43, -6, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.4;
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

  // Leaderboard state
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

  const loadLeaderboard = useCallback(async (mode: 'all' | HolidayGameMode = 'all') => {
    try {
      const r = await fetch(`${getLeaderboardApiUrl()}?mode=${encodeURIComponent(mode)}&_t=${Date.now()}`);
      const j = await r.json();
      if (r.ok && j?.success) {
        setLeaderboard(Array.isArray(j.leaderboard) ? j.leaderboard : []);
        setTotalPlays(Number(j.totalPlays || 0));
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadLeaderboard(lbFilter);
    }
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
    setActiveMode(mode);
    setLiveScore(0);
    setLiveStreak(0);
    setLiveTimeLeft(GAME_DURATION_SEC);
    setScoreSubmitted(false);
    setSubmitError(null);
    setScreen('playing');
  };

  // =========================================================================
  // 60FPS MULTI-GAME CANVAS ENGINE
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
    const startTime = performance.now();

    // Pointer & keyboard state
    const pointer = { x: CANVAS_W / 2, y: CANVAS_H / 2 };
    const keys: Record<string, boolean> = {};

    // Background snow
    const snow = Array.from({ length: 42 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      r: 1 + Math.random() * 2,
      vy: 0.5 + Math.random() * 1.1,
    }));

    // Floating score popups
    const popups: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    const addPopup = (x: number, y: number, text: string, color: string) => {
      popups.push({ x, y, text, color, life: 42 });
    };

    // Mode-specific state
    // 1. Geosolutions (Subsurface Gift Radar)
    const radarTargets: Array<{ x: number; y: number; r: number; kind: 'gold' | 'emerald' | 'hazard'; life: number; maxLife: number }> = [];
    let radarSpawnTimer = 0;

    // 2. MetOcean (Offshore Sleigh Drop)
    const sleighDrop = { x: 80, y: 68, vx: 3.1 };
    const crates: Array<{ x: number; y: number; vy: number }> = [];
    const vessels: Array<{ x: number; y: number; w: number; vx: number; kind: 'rig' | 'vessel'; points: number }> = [
      { x: 140, y: 345, w: 96, vx: 1.5, kind: 'rig', points: 100 },
      { x: 460, y: 360, w: 78, vx: -2.1, kind: 'vessel', points: 140 },
    ];
    let dropCooldown = 0;

    // 3. Construction (Sleigh Flight: Asset Delivery)
    const flightSleigh = { x: 110, y: CANVAS_H / 2, targetY: CANVAS_H / 2 };
    const flightItems: Array<{ x: number; y: number; r: number; vx: number; kind: 'asset' | 'gift' | 'storm' }> = [];
    let flightSpawnTimer = 0;

    // 4. Industrial (Pure-Flow Frost Catch)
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
      crates.push({ x: sleighDrop.x, y: sleighDrop.y + 16, vy: 5.4 });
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
        // Check hit on radar targets
        for (let i = radarTargets.length - 1; i >= 0; i--) {
          const t = radarTargets[i];
          const dist = Math.hypot(pos.x - t.x, pos.y - t.y);
          if (dist <= t.r + 14) {
            if (t.kind === 'hazard') {
              score = Math.max(0, score - 60);
              streak = 0;
              addPopup(t.x, t.y, '-60 Rock!', '#F87171');
            } else {
              streak++;
              const pts = (t.kind === 'gold' ? 120 : 80) + Math.min(60, streak * 10);
              score += pts;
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
        setFinalScore(score);
        setScreen('result');
        return;
      }

      // Sky background
      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bg.addColorStop(0, '#020617');
      bg.addColorStop(0.65, '#0f172a');
      bg.addColorStop(1, '#064e3b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Gentle falling snow
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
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

      // ---------------------------------------------------------------------
      // MODE 1: GEOSOLUTIONS — SUBSURFACE GIFT RADAR
      // ---------------------------------------------------------------------
      if (activeMode === 'geosolutions') {
        // Snowy ground horizon
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(0, 125, CANVAS_W, CANVAS_H - 125);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 125);
        ctx.lineTo(CANVAS_W, 125);
        ctx.stroke();

        // Subtle subsurface grid
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.1)';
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

        // Hovering survey sleigh + emerald radar cone following pointer X
        const sx = Math.max(60, Math.min(CANVAS_W - 60, pointer.x));
        const coneGrad = ctx.createLinearGradient(sx, 78, sx, CANVAS_H);
        coneGrad.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
        coneGrad.addColorStop(1, 'rgba(16, 185, 129, 0.02)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(sx, 78);
        ctx.lineTo(sx - 95, CANVAS_H);
        ctx.lineTo(sx + 95, CANVAS_H);
        ctx.closePath();
        ctx.fill();

        drawCanvasSleigh(ctx, sx, 68, true);

        radarSpawnTimer++;
        if (radarSpawnTimer >= 34 && radarTargets.length < 7) {
          radarSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.24 ? 'hazard' : roll < 0.65 ? 'emerald' : 'gold';
          radarTargets.push({
            x: 60 + Math.random() * (CANVAS_W - 120),
            y: 158 + Math.random() * (CANVAS_H - 195),
            r: kind === 'gold' ? 20 : 22,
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
              ? 'rgba(239, 68, 68, 0.25)'
              : t.kind === 'gold'
              ? 'rgba(250, 204, 21, 0.28)'
              : 'rgba(16, 185, 129, 0.28)';
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle =
            t.kind === 'hazard' ? '#F87171' : t.kind === 'gold' ? '#FDE047' : '#34D399';
          ctx.stroke();

          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(t.kind === 'hazard' ? '🪨' : t.kind === 'gold' ? '⭐' : '📡', t.x, t.y);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // MODE 2: METOCEAN — OFFSHORE SLEIGH DROP
      // ---------------------------------------------------------------------
      if (activeMode === 'metocean') {
        if (dropCooldown > 0) dropCooldown--;

        // Ocean waves
        ctx.fillStyle = '#0c4a6e';
        ctx.fillRect(0, 355, CANVAS_W, CANVAS_H - 355);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let wx = 0; wx <= CANVAS_W; wx += 20) {
          const wy = 355 + Math.sin(wx * 0.04 + now * 0.004) * 4;
          if (wx === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        // Sleigh patrol across sky
        sleighDrop.x += sleighDrop.vx;
        if (sleighDrop.x > CANVAS_W - 64) {
          sleighDrop.x = CANVAS_W - 64;
          sleighDrop.vx = -Math.abs(sleighDrop.vx);
        } else if (sleighDrop.x < 64) {
          sleighDrop.x = 64;
          sleighDrop.vx = Math.abs(sleighDrop.vx);
        }
        drawCanvasSleigh(ctx, sleighDrop.x, sleighDrop.y, sleighDrop.vx > 0);

        // Aim guide line
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.16)';
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(sleighDrop.x, sleighDrop.y + 16);
        ctx.lineTo(sleighDrop.x, 355);
        ctx.stroke();
        ctx.setLineDash([]);

        // Move & draw offshore rigs / survey vessels
        for (const v of vessels) {
          v.x += v.vx;
          if (v.x > CANVAS_W - v.w / 2 - 12 || v.x < v.w / 2 + 12) {
            v.vx *= -1;
          }
          ctx.save();
          ctx.fillStyle = v.kind === 'rig' ? '#1e293b' : '#0f766e';
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 2;
          ctx.fillRect(v.x - v.w / 2, v.y - 16, v.w, 22);
          ctx.strokeRect(v.x - v.w / 2, v.y - 16, v.w, 22);
          // Platform beacon light
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(v.x, v.y - 22, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 10px monospace';
          ctx.fillStyle = '#E2E8F0';
          ctx.textAlign = 'center';
          ctx.fillText(v.kind === 'rig' ? 'OFFSHORE RIG' : 'SURVEY VESSEL', v.x, v.y - 2);
          ctx.restore();
        }

        // Update falling gift crates
        for (let i = crates.length - 1; i >= 0; i--) {
          const c = crates[i];
          c.y += c.vy;

          // Draw crate
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.8;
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
            addPopup(c.x, 345, 'Splash!', '#38BDF8');
            crates.splice(i, 1);
          }
        }
      }

      // ---------------------------------------------------------------------
      // MODE 3: CONSTRUCTION — SLEIGH FLIGHT: ASSET DELIVERY
      // ---------------------------------------------------------------------
      if (activeMode === 'construction') {
        if (keys['ArrowUp'] || keys['w']) flightSleigh.targetY = Math.max(46, flightSleigh.targetY - 7);
        if (keys['ArrowDown'] || keys['s']) flightSleigh.targetY = Math.min(CANVAS_H - 52, flightSleigh.targetY + 7);
        flightSleigh.y += (flightSleigh.targetY - flightSleigh.y) * 0.16;

        // Snowy skyline silhouette
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(0, CANVAS_H - 28, CANVAS_W, 28);

        drawCanvasSleigh(ctx, flightSleigh.x, flightSleigh.y, true);

        flightSpawnTimer++;
        if (flightSpawnTimer >= 28) {
          flightSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.3 ? 'storm' : roll < 0.72 ? 'asset' : 'gift';
          flightItems.push({
            x: CANVAS_W + 24,
            y: 44 + Math.random() * (CANVAS_H - 96),
            r: kind === 'storm' ? 22 : 18,
            vx: -(3.4 + Math.random() * 2.1),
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
              ? 'rgba(239, 68, 68, 0.26)'
              : it.kind === 'gift'
              ? 'rgba(250, 204, 21, 0.28)'
              : 'rgba(16, 185, 129, 0.28)';
          ctx.fill();
          ctx.strokeStyle = it.kind === 'storm' ? '#F87171' : it.kind === 'gift' ? '#FDE047' : '#34D399';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.font = '16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.kind === 'storm' ? '⛈️' : it.kind === 'gift' ? '🎁' : '🏗️', it.x, it.y);
          ctx.restore();

          if (Math.hypot(it.x - flightSleigh.x, it.y - flightSleigh.y) < it.r + 24) {
            if (it.kind === 'storm') {
              score = Math.max(0, score - 75);
              streak = 0;
              addPopup(it.x, it.y, '-75 Storm!', '#F87171');
            } else {
              streak++;
              const pts = (it.kind === 'gift' ? 120 : 85) + Math.min(60, streak * 10);
              score += pts;
              addPopup(it.x, it.y, `+${pts}`, '#FDE047');
            }
            flightItems.splice(i, 1);
            setLiveScore(score);
            setLiveStreak(streak);
          }
        }
      }

      // ---------------------------------------------------------------------
      // MODE 4: INDUSTRIAL — PURE-FLOW FROST CATCH
      // ---------------------------------------------------------------------
      if (activeMode === 'industrial') {
        if (keys['ArrowLeft'] || keys['a']) catchSleigh.targetX = Math.max(54, catchSleigh.targetX - 9);
        if (keys['ArrowRight'] || keys['d']) catchSleigh.targetX = Math.min(CANVAS_W - 54, catchSleigh.targetX + 9);
        const dx = catchSleigh.targetX - catchSleigh.x;
        catchSleigh.x += dx * 0.18;

        drawCanvasSleigh(ctx, catchSleigh.x, catchSleigh.y, dx >= -0.5);

        dropSpawnTimer++;
        if (dropSpawnTimer >= 24) {
          dropSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.28 ? 'sludge' : roll < 0.72 ? 'pure' : 'gold';
          droplets.push({
            x: 36 + Math.random() * (CANVAS_W - 72),
            y: -18,
            r: 18,
            vy: 2.9 + Math.random() * 2.1,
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
              ? 'rgba(239, 68, 68, 0.28)'
              : d.kind === 'gold'
              ? 'rgba(250, 204, 21, 0.28)'
              : 'rgba(56, 189, 248, 0.28)';
          ctx.fill();
          ctx.strokeStyle = d.kind === 'sludge' ? '#F87171' : d.kind === 'gold' ? '#FDE047' : '#38BDF8';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.font = '16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(d.kind === 'sludge' ? '🛢️' : d.kind === 'gold' ? '✨' : '💧', d.x, d.y);
          ctx.restore();

          if (Math.abs(d.x - catchSleigh.x) < 42 && Math.abs(d.y - catchSleigh.y) < 26) {
            if (d.kind === 'sludge') {
              score = Math.max(0, score - 70);
              streak = 0;
              addPopup(d.x, d.y - 10, '-70 Impurity!', '#F87171');
            } else {
              streak++;
              const pts = (d.kind === 'gold' ? 125 : 80) + Math.min(60, streak * 10);
              score += pts;
              addPopup(d.x, d.y - 10, `+${pts}`, '#FDE047');
            }
            droplets.splice(i, 1);
            setLiveScore(score);
            setLiveStreak(streak);
          }
        }
      }

      // Draw popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 1.1;
        p.life--;
        if (p.life <= 0) {
          popups.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life / 18);
        ctx.font = 'bold 14px sans-serif';
        ctx.fillStyle = p.color;
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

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

  const shareMessage = `🎄 I scored ${finalScore} points playing "${activeMeta.title}" on the PIGL Holiday Mission Arcade! Can you beat my score? Play at https://polarisigl.com/?preview_christmas=true`;

  const handleCopyShare = () => {
    navigator.clipboard.writeText(shareMessage);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-slate-950 border border-amber-500/35 rounded-3xl shadow-2xl overflow-hidden text-white my-auto"
      >
        {/* Top Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-slate-950 via-emerald-950/70 to-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-300">
              Polaris Integrated &amp; GeoSolutions — Season&apos;s Greetings
            </span>
            <h2 className="text-lg sm:text-xl font-black tracking-tight text-white">
              PIGL Holiday Mission Arcade
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {screen !== 'hub' && (
              <button
                type="button"
                onClick={() => setScreen('hub')}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                All Missions
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* =============================================================== */}
        {/* SCREEN 1: 4-DIVISION MISSION HUB + LIVE LEADERBOARD             */}
        {/* =============================================================== */}
        {screen === 'hub' && (
          <div className="p-5 sm:p-6 space-y-6">
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Choose a 40-second holiday mission inspired by PIGL&apos;s four operating divisions. Score points, unlock your Polar Engineering rank, and challenge colleagues on the holiday leaderboard.
            </p>

            {/* 4 Service-Themed Game Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => startGame(g.id)}
                  className="text-left p-4 rounded-2xl bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-amber-400/60 transition-all group cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-400">
                        {g.division}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-800 text-amber-300 text-[10.5px] font-bold">
                        {g.badge}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-white group-hover:text-amber-300 transition-colors">
                      {g.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{g.tagline}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-400 text-[11px]">{g.controls.split('•')[0]}</span>
                    <span className="text-amber-300 group-hover:translate-x-0.5 transition-transform shrink-0">
                      Play Now &rarr;
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Compact Live Holiday Leaderboard */}
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm">🏆</span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Holiday Leaderboard
                  </h3>
                  {totalPlays > 0 && (
                    <span className="text-[11px] text-slate-400">({totalPlays} recorded missions)</span>
                  )}
                </div>
                <select
                  value={lbFilter}
                  onChange={(e) => setLbFilter(e.target.value as any)}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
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
                <p className="text-xs text-slate-400 py-2">
                  Be the first to set a high score on the PIGL Holiday Leaderboard!
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {leaderboard.slice(0, 6).map((row, idx) => (
                    <div
                      key={row.id}
                      className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-amber-400">#{idx + 1}</span>
                        <div className="truncate">
                          <span className="font-bold text-white">{row.player_name}</span>
                          {row.company && <span className="text-slate-400"> &middot; {row.company}</span>}
                        </div>
                      </div>
                      <span className="font-mono font-black text-emerald-400 shrink-0">{row.score}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* SCREEN 2: ACTIVE 60FPS GAMEPLAY CANVAS                          */}
        {/* =============================================================== */}
        {screen === 'playing' && (
          <div className="p-4 sm:p-5 space-y-3">
            {/* Live HUD */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                  {activeMeta.division}
                </span>
                <span className="text-sm font-extrabold text-white">{activeMeta.title}</span>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <div className="text-center">
                  <div className="text-[10px] uppercase text-slate-400">Score</div>
                  <div className="font-mono text-base font-black text-amber-300">{liveScore}</div>
                </div>
                {liveStreak > 1 && (
                  <div className="text-center">
                    <div className="text-[10px] uppercase text-slate-400">Streak</div>
                    <div className="font-mono text-base font-black text-emerald-400">{liveStreak}x</div>
                  </div>
                )}
                <div className="text-center">
                  <div className="text-[10px] uppercase text-slate-400">Time</div>
                  <div
                    className={`font-mono text-base font-black ${
                      liveTimeLeft <= 8 ? 'text-rose-400 animate-pulse' : 'text-white'
                    }`}
                  >
                    {liveTimeLeft}s
                  </div>
                </div>
              </div>
            </div>

            {/* Responsive Game Canvas */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 touch-none select-none">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="w-full h-auto block cursor-crosshair"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
              <span>{activeMeta.controls}</span>
              <button
                type="button"
                onClick={() => startGame(activeMode)}
                className="text-amber-300 hover:underline font-semibold cursor-pointer"
              >
                Restart
              </button>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* SCREEN 3: MISSION COMPLETE + LEADERBOARD SUBMIT + SOCIAL SHARE  */}
        {/* =============================================================== */}
        {screen === 'result' && (
          <div className="p-6 space-y-5 text-center">
            <div className="space-y-1.5">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold uppercase tracking-wider">
                Mission Complete &bull; {activeMeta.title}
              </span>
              <div className="text-5xl font-black text-white font-mono pt-1">{finalScore}</div>
              <div className="text-sm font-bold text-emerald-400">{getHolidayRank(finalScore)}</div>
            </div>

            {/* Optional Leaderboard Submission */}
            {finalScore > 0 && !scoreSubmitted ? (
              <form
                onSubmit={handleSubmitLeaderboard}
                className="max-w-md mx-auto p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5 text-left"
              >
                <div className="text-xs font-bold text-amber-300">Post to the PIGL Holiday Leaderboard</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Your Name *"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={playerCompany}
                    onChange={(e) => setPlayerCompany(e.target.value)}
                    placeholder="Company (Optional)"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                {submitError && <div className="text-[11px] text-rose-400">{submitError}</div>}
                <button
                  type="submit"
                  disabled={submittingScore}
                  className="w-full py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submittingScore ? 'Saving Score...' : 'Save My Score'}
                </button>
              </form>
            ) : scoreSubmitted ? (
              <div className="max-w-md mx-auto px-4 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-700/50 text-emerald-300 text-xs font-bold">
                Score saved to the Holiday Leaderboard!
              </div>
            ) : null}

            {/* Social Share Buttons (Holiday Traffic Drivers) */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition-colors"
              >
                Share on WhatsApp
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://polarisigl.com/')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold transition-colors"
              >
                Share on LinkedIn
              </a>
              <button
                type="button"
                onClick={handleCopyShare}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {copiedShare ? 'Copied!' : 'Copy Challenge'}
              </button>
            </div>

            {/* Action Footer + Service Link */}
            <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => startGame(activeMode)}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={() => setScreen('hub')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
              >
                Try Another Division
              </button>
              <a
                href={activeMeta.serviceUrl}
                className="px-4 py-2.5 rounded-xl border border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/60 text-xs font-bold"
              >
                {activeMeta.serviceCta} &rarr;
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HolidayArcadeModal;
