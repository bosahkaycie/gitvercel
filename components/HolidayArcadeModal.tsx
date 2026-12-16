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
    title: 'SIDE-SCAN SONAR SURVEY',
    tagline: 'Pilot a PIGL survey vessel towing a side-scan sonar towfish & tag seabed targets!',
    controls: 'MOVE vessel & CLICK glowing seabed beacons • Avoid rock outcrops',
    serviceUrl: '/services/geosolutions-engineering-services',
    serviceCta: 'Explore Geosolutions',
    cardGradient: 'from-[#072a24] via-[#0c4236] to-[#06211c]',
    btnColor: 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700 text-slate-950',
    borderColor: 'border-emerald-400/60',
    difficulty: '★★☆',
  },
  {
    id: 'metocean',
    division: 'MetOcean & Marine',
    title: 'OFFSHORE RIG SUPPLY DROP',
    tagline: 'Deploy MetOcean buoys & holiday supply crates onto moving offshore rigs & vessels!',
    controls: 'CLICK / TAP or SPACEBAR to release crate onto deck',
    serviceUrl: '/services/metocean-marine-solutions',
    serviceCta: 'Explore MetOcean',
    cardGradient: 'from-[#09244a] via-[#103c73] to-[#081c3a]',
    btnColor: 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950',
    borderColor: 'border-sky-400/60',
    difficulty: '★★★',
  },
  {
    id: 'construction',
    division: 'Integrated Construction',
    title: 'PIPELINE CORRIDOR AIRLIFT',
    tagline: 'Fly a heavy-lift PIGL chopper over winter infrastructure to collect assets & dodge storms!',
    controls: 'MOVE MOUSE / TOUCH DRAG / ↑ ↓ ARROWS to fly',
    serviceUrl: '/services/integrated-construction-services',
    serviceCta: 'Explore Construction',
    cardGradient: 'from-[#4d171c] via-[#702026] to-[#3a1014]',
    btnColor: 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950',
    borderColor: 'border-rose-400/60',
    difficulty: '★★☆',
  },
  {
    id: 'industrial',
    division: 'Industrial Solutions',
    title: 'PURE-FLOW FILTRATION UNIT',
    tagline: 'Operate a mobile water filtration unit to capture pure H₂O & filters while rejecting sludge!',
    controls: 'MOVE MOUSE / TOUCH DRAG / ← → ARROWS along rail',
    serviceUrl: '/services/industrial-solutions',
    serviceCta: 'Explore Industrial',
    cardGradient: 'from-[#083042] via-[#0e4e66] to-[#062431]',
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
 * Synthesized Web Audio arcade SFX.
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

// ============================================================================
// REALISTIC CANVAS 2D ENGINEERING VEHICLE & ASSET RENDERERS
// ============================================================================

/**
 * Detailed PIGL Hydrographic Survey Vessel towing a yellow Side-Scan Sonar Towfish.
 */
function drawSurveyVesselAndTowfish(
  ctx: CanvasRenderingContext2D,
  vx: number,
  waterY: number,
  now: number
) {
  const bob = Math.sin(now * 0.004) * 2;
  const y = waterY + bob;

  ctx.save();
  // Wake foam behind vessel
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(vx - 44, waterY + 2);
  ctx.lineTo(vx - 88, waterY + 2);
  ctx.stroke();

  // Vessel Hull (navy steel + emerald waterline stripe)
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(vx - 46, y - 6);
  ctx.lineTo(vx + 50, y - 6);
  ctx.lineTo(vx + 40, y + 9);
  ctx.lineTo(vx - 40, y + 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Emerald corporate hull stripe
  ctx.fillStyle = '#10b981';
  ctx.fillRect(vx - 42, y - 1, 86, 3);

  // White Bridge / Wheelhouse Superstructure
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(vx - 14, y - 22, 34, 16);
  ctx.fillRect(vx - 4, y - 30, 20, 8);
  // Bridge windows
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(vx + 2, y - 28, 12, 4);
  ctx.fillRect(vx - 10, y - 19, 26, 4);

  // Radar Mast + Rotating Radar Bar
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(vx + 6, y - 30);
  ctx.lineTo(vx + 6, y - 44);
  ctx.stroke();
  const radarW = 6 + Math.abs(Math.cos(now * 0.008)) * 8;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(vx + 6 - radarW, y - 42);
  ctx.lineTo(vx + 6 + radarW, y - 42);
  ctx.stroke();

  // Stern A-Frame Launch Crane
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(vx - 34, y - 6);
  ctx.lineTo(vx - 44, y - 20);
  ctx.lineTo(vx - 48, y - 6);
  ctx.stroke();

  // Armored Tow Cable down to Side-Scan Sonar Towfish
  const fishX = vx - 62;
  const fishY = waterY + 62 + Math.sin(now * 0.005) * 3;
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(vx - 44, y - 18);
  ctx.quadraticCurveTo(vx - 54, waterY + 26, fishX + 16, fishY);
  ctx.stroke();

  // Side-Scan Sonar Swath Fan Beam radiating from Towfish
  const sonarGrad = ctx.createLinearGradient(fishX, fishY, fishX, CANVAS_H);
  sonarGrad.addColorStop(0, 'rgba(16, 185, 129, 0.36)');
  sonarGrad.addColorStop(0.65, 'rgba(16, 185, 129, 0.14)');
  sonarGrad.addColorStop(1, 'rgba(16, 185, 129, 0.02)');
  ctx.fillStyle = sonarGrad;
  ctx.beginPath();
  ctx.moveTo(fishX, fishY + 4);
  ctx.lineTo(fishX - 115, CANVAS_H);
  ctx.lineTo(fishX + 115, CANVAS_H);
  ctx.closePath();
  ctx.fill();

  // Animated Acoustic Sonar Ping Arcs
  const pingPhase = (now * 0.06) % 140;
  ctx.strokeStyle = `rgba(52, 211, 153, ${Math.max(0, 0.45 - pingPhase / 320)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(fishX, fishY + 4, 24 + pingPhase, Math.PI * 0.25, Math.PI * 0.75);
  ctx.stroke();

  // Yellow Side-Scan Sonar Towfish (EdgeTech-style)
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(fishX - 18, fishY - 5, 36, 10, 5);
  ctx.fill();
  ctx.stroke();
  // Tail fins & acoustic transducer strip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(fishX - 21, fishY - 7, 5, 14);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(fishX - 6, fishY + 2, 16, 2.5);
  ctx.restore();

  return { fishX, fishY };
}

/**
 * Detailed PIGL Offshore Utility Helicopter (with spinning rotor & festive livery).
 */
function drawOffshoreHelicopter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facingRight: boolean,
  now: number
) {
  ctx.save();
  ctx.translate(x, y);
  if (!facingRight) ctx.scale(-1, 1);

  // Tail boom
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-12, -2);
  ctx.lineTo(-48, -6);
  ctx.lineTo(-50, 1);
  ctx.lineTo(-12, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail fin + spinning tail rotor
  ctx.fillStyle = '#059669';
  ctx.beginPath();
  ctx.moveTo(-45, -6);
  ctx.lineTo(-53, -18);
  ctx.lineTo(-47, -18);
  ctx.lineTo(-40, -5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-50, -11, 5.5, 0, Math.PI * 2);
  ctx.stroke();

  // Fuselage body
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(4, 2, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.stroke();

  // Emerald + Gold PIGL corporate stripe
  ctx.fillStyle = '#059669';
  ctx.fillRect(-16, 2, 42, 4);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-14, 6, 36, 2);

  // Tinted Cockpit Glass
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.ellipse(17, -1, 10, 6.5, 0.2, -Math.PI * 0.65, Math.PI * 0.45);
  ctx.fill();

  // Landing skids
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  ctx.lineTo(-10, 18);
  ctx.moveTo(14, 12);
  ctx.lineTo(16, 18);
  ctx.moveTo(-18, 18);
  ctx.lineTo(24, 18);
  ctx.stroke();

  // Main rotor mast & blurred high-speed spinning rotor blades
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, -16, 4, 7);
  const rotorLen = 28 + Math.abs(Math.sin(now * 0.045)) * 20;
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(2 - rotorLen, -16);
  ctx.lineTo(2 + rotorLen, -16);
  ctx.stroke();

  // Blinking navigation strobe
  if (Math.floor(now / 320) % 2 === 0) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(28, 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Detailed Jack-Up Offshore Drilling Platform OR MetOcean Survey Vessel.
 */
function drawOffshoreTarget(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; kind: 'rig' | 'vessel' },
  now: number
) {
  ctx.save();
  if (v.kind === 'rig') {
    const left = v.x - v.w / 2;
    const top = v.y - 20;
    // Steel jacket legs into water
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left + 12, top + 20);
    ctx.lineTo(left + 12, CANVAS_H);
    ctx.moveTo(left + v.w - 12, top + 20);
    ctx.lineTo(left + v.w - 12, CANVAS_H);
    ctx.stroke();
    // Cross-bracing
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(left + 12, top + 22);
    ctx.lineTo(left + v.w - 12, top + 46);
    ctx.moveTo(left + v.w - 12, top + 22);
    ctx.lineTo(left + 12, top + 46);
    ctx.stroke();

    // Main platform deck
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.fillRect(left, top, v.w, 20);
    ctx.strokeRect(left, top, v.w, 20);

    // Steel Derrick Tower
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(v.x - 12, top);
    ctx.lineTo(v.x - 4, top - 34);
    ctx.lineTo(v.x + 4, top - 34);
    ctx.lineTo(v.x + 12, top);
    ctx.stroke();
    // Flare flame at tip
    const flameR = 4 + Math.sin(now * 0.02) * 1.3;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(v.x, top - 38, flameR, 0, Math.PI * 2);
    ctx.fill();

    // Helipad landing target "H"
    ctx.fillStyle = '#059669';
    ctx.fillRect(left + 4, top - 5, 28, 6);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText('RIG DECK', v.x + 10, top + 13);
  } else {
    // Realistic MetOcean Research / Supply Vessel
    const left = v.x - v.w / 2;
    const y = v.y;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(left, y - 10);
    ctx.lineTo(left + v.w, y - 10);
    ctx.lineTo(left + v.w - 10, y + 6);
    ctx.lineTo(left + 8, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White superstructure forward
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(left + v.w - 28, y - 24, 20, 14);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(left + v.w - 24, y - 21, 12, 4);

    // Cargo deck highlight
    ctx.fillStyle = '#10b981';
    ctx.fillRect(left + 6, y - 13, v.w - 38, 4);
    ctx.font = 'bold 8.5px monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.fillText('SURVEY VESSEL', v.x - 4, y + 1);
  }
  ctx.restore();
}

/**
 * Detailed PIGL Mobile Industrial Water Filtration & Skimmer Collector Unit.
 */
function drawFiltrationUnit(ctx: CanvasRenderingContext2D, x: number, y: number, now: number) {
  ctx.save();
  ctx.translate(x, y);

  // Industrial collector funnel / intake hopper at top
  const funnelGrad = ctx.createLinearGradient(-34, -18, 34, -18);
  funnelGrad.addColorStop(0, '#94a3b8');
  funnelGrad.addColorStop(0.5, '#f8fafc');
  funnelGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = funnelGrad;
  ctx.beginPath();
  ctx.moveTo(-36, -18);
  ctx.lineTo(36, -18);
  ctx.lineTo(24, -4);
  ctx.lineTo(-24, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Stainless Filtration Chamber Body
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-28, -4, 56, 22, 4);
  ctx.fill();
  ctx.stroke();

  // Glowing UV Water Purification Window
  const glow = 0.65 + Math.sin(now * 0.01) * 0.25;
  ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
  ctx.fillRect(-16, 1, 32, 8);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1;
  ctx.strokeRect(-16, 1, 32, 8);

  // Emerald status LEDs
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(-22, 5, 2.2, 0, Math.PI * 2);
  ctx.arc(22, 5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Rail wheels at bottom
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(-18, 20, 4.5, 0, Math.PI * 2);
  ctx.arc(18, 20, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Custom illustrated SVG artwork banner for each game cartridge (matching real PIGL gear!).
 */
const GameCartridgeArt: React.FC<{ mode: HolidayGameMode }> = ({ mode }) => {
  if (mode === 'geosolutions') {
    return (
      <svg viewBox="0 0 280 86" className="w-full h-20 block" preserveAspectRatio="xMidYMid slice">
        <rect width="280" height="86" fill="#062925" />
        <rect width="280" height="34" fill="#0b1f3a" />
        {/* Water surface */}
        <line x1="0" y1="34" x2="280" y2="34" stroke="#38bdf8" strokeWidth="1.5" />
        {/* Survey Vessel */}
        <path d="M135 28 L195 28 L188 37 L140 37 Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
        <rect x="152" y="16" width="24" height="12" fill="#f8fafc" />
        <rect x="160" y="18" width="12" height="4" fill="#0284c7" />
        <rect x="142" y="31" width="46" height="2" fill="#10b981" />
        {/* Tow cable + Yellow Side-Scan Sonar Towfish */}
        <path d="M136 28 Q118 46 105 56" stroke="#cbd5e1" strokeWidth="1.2" fill="none" />
        <polygon points="98,58 46,86 150,86" fill="#10b981" opacity="0.28" />
        <rect x="86" y="53" width="24" height="7" rx="3.5" fill="#facc15" stroke="#854d0e" strokeWidth="1" />
        {/* Seabed contour + glowing targets */}
        <path d="M0 78 Q70 70 140 77 T280 73 L280 86 L0 86 Z" fill="#041915" />
        <circle cx="96" cy="76" r="5" fill="#fde047" />
        <circle cx="122" cy="79" r="4" fill="#34d399" />
      </svg>
    );
  }
  if (mode === 'metocean') {
    return (
      <svg viewBox="0 0 280 86" className="w-full h-20 block" preserveAspectRatio="xMidYMid slice">
        <rect width="280" height="86" fill="#091f42" />
        <circle cx="244" cy="20" r="10" fill="#fef08a" opacity="0.85" />
        {/* Offshore Helicopter */}
        <line x1="76" y1="14" x2="128" y2="14" stroke="#f1f5f9" strokeWidth="2" />
        <ellipse cx="102" cy="23" rx="16" ry="7" fill="#f8fafc" />
        <rect x="90" y="23" width="22" height="3" fill="#059669" />
        <line x1="68" y1="21" x2="88" y2="23" stroke="#f8fafc" strokeWidth="3" />
        {/* Dropping supply crate */}
        <rect x="108" y="34" width="11" height="11" rx="2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.2" />
        {/* Ocean */}
        <path d="M0 66 Q35 61 70 66 T140 66 T210 66 T280 66 L280 86 L0 86 Z" fill="#0369a1" />
        {/* Detailed Offshore Rig */}
        <rect x="136" y="48" width="66" height="15" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.4" />
        <line x1="146" y1="63" x2="146" y2="86" stroke="#94a3b8" strokeWidth="3" />
        <line x1="192" y1="63" x2="192" y2="86" stroke="#94a3b8" strokeWidth="3" />
        <path d="M162 48 L167 24 L172 24 L177 48" stroke="#cbd5e1" strokeWidth="1.6" fill="none" />
        <circle cx="169.5" cy="20" r="3.5" fill="#f59e0b" />
      </svg>
    );
  }
  if (mode === 'construction') {
    return (
      <svg viewBox="0 0 280 86" className="w-full h-20 block" preserveAspectRatio="xMidYMid slice">
        <rect width="280" height="86" fill="#451219" />
        {/* Pipeline & Storage Tanks */}
        <rect x="200" y="52" width="28" height="34" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
        <rect x="234" y="44" width="24" height="42" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
        <line x1="0" y1="76" x2="280" y2="76" stroke="#f59e0b" strokeWidth="4" />
        {/* Heavy-lift Helicopter */}
        <line x1="56" y1="22" x2="108" y2="22" stroke="#f8fafc" strokeWidth="2.2" />
        <ellipse cx="82" cy="31" rx="17" ry="7.5" fill="#f8fafc" />
        <rect x="70" y="31" width="24" height="3" fill="#059669" />
        <line x1="48" y1="29" x2="66" y2="31" stroke="#f8fafc" strokeWidth="3" />
        {/* Collectible pipeline asset & storm */}
        <circle cx="162" cy="32" r="10" fill="#10b981" opacity="0.3" stroke="#34d399" strokeWidth="1.5" />
        <rect x="157" y="27" width="10" height="10" rx="2" fill="#f59e0b" />
        <circle cx="222" cy="24" r="9" fill="#64748b" opacity="0.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 86" className="w-full h-20 block" preserveAspectRatio="xMidYMid slice">
      <rect width="280" height="86" fill="#082c3e" />
      {/* Industrial Manifold Pipes */}
      <line x1="0" y1="16" x2="280" y2="16" stroke="#1e293b" strokeWidth="6" />
      {/* Pure water drops & golden cartridge */}
      <path d="M78 24 C78 24 85 34 85 38 A7 7 0 1 1 71 38 C71 34 78 24 78 24 Z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
      <rect x="196" y="24" width="14" height="18" rx="3" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.2" />
      {/* Mobile Filtration Collector Unit on rail */}
      <line x1="0" y1="78" x2="280" y2="78" stroke="#475569" strokeWidth="3" />
      <polygon points="108,52 172,52 162,62 118,62" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.5" />
      <rect x="116" y="62" width="48" height="14" rx="3" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
      <rect x="128" y="66" width="24" height="6" fill="#38bdf8" />
    </svg>
  );
};

const HolidayArcadeModal: React.FC<HolidayArcadeModalProps> = ({ isOpen, onClose }) => {
  const [screen, setScreen] = useState<'hub' | 'playing' | 'result'>('hub');
  const [activeMode, setActiveMode] = useState<HolidayGameMode>('geosolutions');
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
  // 60FPS REALISTIC ENGINEERING GAMEPLAY ENGINE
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

    const snow = Array.from({ length: 42 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      r: 1.1 + Math.random() * 1.9,
      vy: 0.55 + Math.random() * 1.0,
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

    // 1. Geosolutions (Side-Scan Sonar Survey)
    const surveyVessel = { x: 280, targetX: 280 };
    const sonarTargets: Array<{ x: number; y: number; r: number; kind: 'beacon' | 'pipeline' | 'rock'; life: number; maxLife: number }> = [];
    let sonarSpawnTimer = 0;

    // 2. MetOcean (Offshore Rig Supply Drop)
    const chopper = { x: 90, y: 66, vx: 3.2 };
    const crates: Array<{ x: number; y: number; vy: number }> = [];
    const vessels: Array<{ x: number; y: number; w: number; vx: number; kind: 'rig' | 'vessel'; points: number }> = [
      { x: 165, y: 344, w: 108, vx: 1.45, kind: 'rig', points: 100 },
      { x: 520, y: 360, w: 92, vx: -2.05, kind: 'vessel', points: 140 },
    ];
    let dropCooldown = 0;

    // 3. Construction (Pipeline Corridor Airlift)
    const airlift = { x: 118, y: CANVAS_H / 2, targetY: CANVAS_H / 2 };
    const flightItems: Array<{ x: number; y: number; r: number; vx: number; kind: 'valve' | 'crate' | 'storm' }> = [];
    let flightSpawnTimer = 0;

    // 4. Industrial (Pure-Flow Filtration Unit)
    const filterUnit = { x: CANVAS_W / 2, targetX: CANVAS_W / 2, y: CANVAS_H - 42 };
    const droplets: Array<{ x: number; y: number; r: number; vy: number; kind: 'pure' | 'cartridge' | 'sludge' }> = [];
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
      crates.push({ x: chopper.x, y: chopper.y + 18, vy: 5.5 });
      playArcadeSfx('drop', soundRef.current);
      dropCooldown = 16;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pos = toCanvasCoords(e.clientX, e.clientY);
      pointer.x = pos.x;
      pointer.y = pos.y;
      surveyVessel.targetX = Math.max(120, Math.min(CANVAS_W - 64, pos.x + 56));
      airlift.targetY = Math.max(46, Math.min(CANVAS_H - 64, pos.y));
      filterUnit.targetX = Math.max(52, Math.min(CANVAS_W - 52, pos.x));
    };

    const handlePointerDown = (e: PointerEvent) => {
      const pos = toCanvasCoords(e.clientX, e.clientY);
      pointer.x = pos.x;
      pointer.y = pos.y;

      if (activeMode === 'metocean') {
        triggerDrop();
      } else if (activeMode === 'geosolutions') {
        for (let i = sonarTargets.length - 1; i >= 0; i--) {
          const t = sonarTargets[i];
          if (Math.hypot(pos.x - t.x, pos.y - t.y) <= t.r + 16) {
            if (t.kind === 'rock') {
              score = Math.max(0, score - 60);
              streak = 0;
              shakeFrames = 8;
              playArcadeSfx('hit', soundRef.current);
              spawnBurst(t.x, t.y, '#F87171', 12);
              addPopup(t.x, t.y, '-60 OUTCROP!', '#F87171');
            } else {
              streak++;
              const pts = (t.kind === 'beacon' ? 125 : 85) + Math.min(60, streak * 10);
              score += pts;
              playArcadeSfx(t.kind === 'beacon' ? 'bullseye' : 'collect', soundRef.current);
              spawnBurst(t.x, t.y, t.kind === 'beacon' ? '#FDE047' : '#34D399', 14);
              addPopup(t.x, t.y, t.kind === 'beacon' ? `LOCKED +${pts}` : `TAGGED +${pts}`, '#FDE047');
            }
            sonarTargets.splice(i, 1);
            setLiveScore(score);
            setLiveStreak(streak);
            break;
          }
        }
      } else if (activeMode === 'construction') {
        airlift.targetY = Math.max(46, Math.min(CANVAS_H - 64, pos.y));
      } else if (activeMode === 'industrial') {
        filterUnit.targetX = Math.max(52, Math.min(CANVAS_W - 52, pos.x));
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

      // ---------------------------------------------------------------------
      // MODE 1: GEOSOLUTIONS — SIDE-SCAN SONAR SURVEY (Survey Vessel + Towfish)
      // ---------------------------------------------------------------------
      if (activeMode === 'geosolutions') {
        const waterY = 112;
        // Night Sky above water
        const sky = ctx.createLinearGradient(0, 0, 0, waterY);
        sky.addColorStop(0, '#071326');
        sky.addColorStop(1, '#0f294a');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, CANVAS_W, waterY);

        // Deep Ocean Water Column
        const sea = ctx.createLinearGradient(0, waterY, 0, CANVAS_H);
        sea.addColorStop(0, '#093446');
        sea.addColorStop(0.65, '#05222f');
        sea.addColorStop(1, '#03131b');
        ctx.fillStyle = sea;
        ctx.fillRect(0, waterY, CANVAS_W, CANVAS_H - waterY);

        // Depth Bathymetry Grid & Labels
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.12)';
        ctx.lineWidth = 1;
        ctx.font = '10px monospace';
        ctx.fillStyle = 'rgba(110, 231, 183, 0.45)';
        ctx.textAlign = 'left';
        [
          { y: 175, label: '-15m' },
          { y: 250, label: '-30m' },
          { y: 325, label: '-45m' },
        ].forEach((d) => {
          ctx.beginPath();
          ctx.moveTo(0, d.y);
          ctx.lineTo(CANVAS_W, d.y);
          ctx.stroke();
          ctx.fillText(d.label, 10, d.y - 4);
        });

        // Sculpted Seabed Terrain
        ctx.fillStyle = '#071c19';
        ctx.beginPath();
        ctx.moveTo(0, 385);
        for (let sx = 0; sx <= CANVAS_W; sx += 40) {
          ctx.lineTo(sx, 382 + Math.sin(sx * 0.02) * 8);
        }
        ctx.lineTo(CANVAS_W, CANVAS_H);
        ctx.lineTo(0, CANVAS_H);
        ctx.closePath();
        ctx.fill();

        // Surface wave line
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let wx = 0; wx <= CANVAS_W; wx += 18) {
          const wy = waterY + Math.sin(wx * 0.04 + now * 0.004) * 2.5;
          if (wx === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        // Smooth vessel motion
        surveyVessel.x += (surveyVessel.targetX - surveyVessel.x) * 0.12;
        drawSurveyVesselAndTowfish(ctx, surveyVessel.x, waterY, now);

        // Spawn seabed sonar targets
        sonarSpawnTimer++;
        if (sonarSpawnTimer >= 32 && sonarTargets.length < 7) {
          sonarSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.24 ? 'rock' : roll < 0.65 ? 'pipeline' : 'beacon';
          sonarTargets.push({
            x: 64 + Math.random() * (CANVAS_W - 128),
            y: 205 + Math.random() * (CANVAS_H - 245),
            r: 20,
            kind,
            life: 0,
            maxLife: kind === 'beacon' ? 118 : 145,
          });
        }

        for (let i = sonarTargets.length - 1; i >= 0; i--) {
          const t = sonarTargets[i];
          t.life++;
          if (t.life >= t.maxLife) {
            sonarTargets.splice(i, 1);
            continue;
          }
          const fade = Math.min(1, (t.maxLife - t.life) / 25);
          const pulse = 1 + Math.sin(t.life * 0.16) * 0.1;
          ctx.save();
          ctx.globalAlpha = fade;

          // Sonar contact ring
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.r * pulse, 0, Math.PI * 2);
          ctx.strokeStyle = t.kind === 'rock' ? '#F87171' : t.kind === 'beacon' ? '#FDE047' : '#34D399';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          if (t.kind === 'rock') {
            // Jagged seabed rock outcrop
            ctx.fillStyle = '#991b1b';
            ctx.beginPath();
            ctx.moveTo(t.x - 13, t.y + 8);
            ctx.lineTo(t.x - 6, t.y - 10);
            ctx.lineTo(t.x + 2, t.y - 4);
            ctx.lineTo(t.x + 9, t.y - 11);
            ctx.lineTo(t.x + 14, t.y + 8);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fca5a5';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          } else if (t.kind === 'beacon') {
            // Golden acoustic transponder beacon
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.roundRect(t.x - 7, t.y - 11, 14, 22, 4);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(t.x, t.y - 4, 3.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Subsea pipeline joint anomaly
            ctx.fillStyle = '#059669';
            ctx.fillRect(t.x - 14, t.y - 5, 28, 10);
            ctx.fillStyle = '#a7f3d0';
            ctx.fillRect(t.x - 3, t.y - 8, 6, 16);
          }
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // MODE 2: METOCEAN — OFFSHORE RIG SUPPLY DROP (Helicopter + Rig/Vessel)
      // ---------------------------------------------------------------------
      if (activeMode === 'metocean') {
        if (dropCooldown > 0) dropCooldown--;

        const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        bg.addColorStop(0, '#061126');
        bg.addColorStop(0.75, '#0e2954');
        bg.addColorStop(1, '#075985');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Crescent moon
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(680, 56, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#071734';
        ctx.beginPath();
        ctx.arc(690, 50, 20, 0, Math.PI * 2);
        ctx.fill();

        // Snow
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (const s of snow) {
          s.y += s.vy;
          if (s.y > 350) {
            s.y = -4;
            s.x = Math.random() * CANVAS_W;
          }
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rolling ocean waves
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

        // Patrol helicopter
        chopper.x += chopper.vx;
        if (chopper.x > CANVAS_W - 72) {
          chopper.x = CANVAS_W - 72;
          chopper.vx = -Math.abs(chopper.vx);
        } else if (chopper.x < 72) {
          chopper.x = 72;
          chopper.vx = Math.abs(chopper.vx);
        }
        drawOffshoreHelicopter(ctx, chopper.x, chopper.y, chopper.vx > 0, now);

        // Aim laser drop line
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.2)';
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(chopper.x, chopper.y + 18);
        ctx.lineTo(chopper.x, 355);
        ctx.stroke();
        ctx.setLineDash([]);

        // Move & draw realistic offshore rig & survey vessel
        for (const v of vessels) {
          v.x += v.vx;
          if (v.x > CANVAS_W - v.w / 2 - 14 || v.x < v.w / 2 + 14) v.vx *= -1;
          drawOffshoreTarget(ctx, v, now);
        }

        // Falling supply crates / MetOcean buoys
        for (let i = crates.length - 1; i >= 0; i--) {
          const c = crates[i];
          c.y += c.vy;

          // Parachute canopy + crate
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(c.x - 12, c.y - 18);
          ctx.lineTo(c.x - 6, c.y - 8);
          ctx.moveTo(c.x + 12, c.y - 18);
          ctx.lineTo(c.x + 6, c.y - 8);
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(c.x, c.y - 18, 12, Math.PI, 0);
          ctx.fill();

          ctx.fillStyle = '#f59e0b';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.6;
          ctx.fillRect(c.x - 9, c.y - 8, 18, 16);
          ctx.strokeRect(c.x - 9, c.y - 8, 18, 16);
          ctx.fillStyle = '#10b981';
          ctx.fillRect(c.x - 2, c.y - 8, 4, 16);

          let hit = false;
          for (const v of vessels) {
            if (Math.abs(c.x - v.x) <= v.w / 2 + 10 && Math.abs(c.y - (v.y - 12)) <= 22) {
              hit = true;
              streak++;
              const bullseye = Math.abs(c.x - v.x) < 20;
              const pts = v.points + (bullseye ? 50 : 0) + Math.min(80, streak * 15);
              score += pts;
              playArcadeSfx(bullseye ? 'bullseye' : 'collect', soundRef.current);
              spawnBurst(c.x, c.y, '#FDE047', bullseye ? 18 : 12);
              addPopup(c.x, c.y - 14, bullseye ? `BULLSEYE +${pts}` : `DEPLOYED +${pts}`, '#FDE047');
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

      // ---------------------------------------------------------------------
      // MODE 3: CONSTRUCTION — PIPELINE CORRIDOR AIRLIFT (Cargo Helicopter)
      // ---------------------------------------------------------------------
      if (activeMode === 'construction') {
        if (keys['ArrowUp'] || keys['w']) airlift.targetY = Math.max(46, airlift.targetY - 7);
        if (keys['ArrowDown'] || keys['s']) airlift.targetY = Math.min(CANVAS_H - 64, airlift.targetY + 7);
        airlift.y += (airlift.targetY - airlift.y) * 0.16;

        const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        bg.addColorStop(0, '#1e0b16');
        bg.addColorStop(0.65, '#3b1520');
        bg.addColorStop(1, '#1e293b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Snow
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (const s of snow) {
          s.y += s.vy;
          if (s.y > CANVAS_H - 42) {
            s.y = -4;
            s.x = Math.random() * CANVAS_W;
          }
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Scrolling Pipeline Corridor & Storage Facility Silhouette at bottom
        const scrollX = (now * 0.08) % 160;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, CANVAS_H - 36, CANVAS_W, 36);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, CANVAS_H - 22);
        ctx.lineTo(CANVAS_W, CANVAS_H - 22);
        ctx.stroke();
        for (let bx = -scrollX; bx < CANVAS_W + 160; bx += 160) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(bx + 20, CANVAS_H - 58, 34, 24);
          ctx.fillStyle = '#334155';
          ctx.fillRect(bx + 90, CANVAS_H - 68, 22, 34);
        }

        drawOffshoreHelicopter(ctx, airlift.x, airlift.y, true, now);

        flightSpawnTimer++;
        if (flightSpawnTimer >= 26) {
          flightSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.3 ? 'storm' : roll < 0.72 ? 'valve' : 'crate';
          flightItems.push({
            x: CANVAS_W + 24,
            y: 44 + Math.random() * (CANVAS_H - 115),
            r: kind === 'storm' ? 24 : 18,
            vx: -(3.6 + Math.random() * 2.1),
            kind,
          });
        }

        for (let i = flightItems.length - 1; i >= 0; i--) {
          const it = flightItems[i];
          it.x += it.vx;
          if (it.x < -34) {
            flightItems.splice(i, 1);
            continue;
          }

          ctx.save();
          if (it.kind === 'storm') {
            // Realistic dark storm cloud + lightning bolt
            ctx.fillStyle = '#475569';
            ctx.beginPath();
            ctx.arc(it.x - 10, it.y, 13, 0, Math.PI * 2);
            ctx.arc(it.x + 10, it.y, 12, 0, Math.PI * 2);
            ctx.arc(it.x, it.y - 8, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(it.x + 2, it.y + 2);
            ctx.lineTo(it.x - 5, it.y + 13);
            ctx.lineTo(it.x + 1, it.y + 13);
            ctx.lineTo(it.x - 4, it.y + 23);
            ctx.lineTo(it.x + 7, it.y + 10);
            ctx.lineTo(it.x + 1, it.y + 10);
            ctx.closePath();
            ctx.fill();
          } else if (it.kind === 'crate') {
            // Golden engineering cargo crate
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2;
            ctx.fillRect(it.x - 13, it.y - 13, 26, 26);
            ctx.strokeRect(it.x - 13, it.y - 13, 26, 26);
            ctx.fillStyle = '#10b981';
            ctx.fillRect(it.x - 3, it.y - 13, 6, 26);
            ctx.fillRect(it.x - 13, it.y - 3, 26, 6);
          } else {
            // Steel Pipeline Flange / Valve Assembly
            ctx.fillStyle = '#059669';
            ctx.strokeStyle = '#a7f3d0';
            ctx.lineWidth = 2;
            ctx.fillRect(it.x - 15, it.y - 7, 30, 14);
            ctx.strokeRect(it.x - 15, it.y - 7, 30, 14);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(it.x - 18, it.y - 11, 5, 22);
            ctx.fillRect(it.x + 13, it.y - 11, 5, 22);
          }
          ctx.restore();

          if (Math.hypot(it.x - airlift.x, it.y - airlift.y) < it.r + 24) {
            if (it.kind === 'storm') {
              score = Math.max(0, score - 75);
              streak = 0;
              shakeFrames = 9;
              playArcadeSfx('hit', soundRef.current);
              spawnBurst(it.x, it.y, '#F87171', 14);
              addPopup(it.x, it.y, '-75 STORM!', '#F87171');
            } else {
              streak++;
              const pts = (it.kind === 'crate' ? 120 : 85) + Math.min(60, streak * 10);
              score += pts;
              playArcadeSfx(it.kind === 'crate' ? 'bullseye' : 'collect', soundRef.current);
              spawnBurst(it.x, it.y, it.kind === 'crate' ? '#FDE047' : '#34D399', 14);
              addPopup(it.x, it.y, `+${pts}`, '#FDE047');
            }
            flightItems.splice(i, 1);
            setLiveScore(score);
            setLiveStreak(streak);
          }
        }
      }

      // ---------------------------------------------------------------------
      // MODE 4: INDUSTRIAL — PURE-FLOW FILTRATION UNIT (No sleigh!)
      // ---------------------------------------------------------------------
      if (activeMode === 'industrial') {
        if (keys['ArrowLeft'] || keys['a']) filterUnit.targetX = Math.max(52, filterUnit.targetX - 9);
        if (keys['ArrowRight'] || keys['d']) filterUnit.targetX = Math.min(CANVAS_W - 52, filterUnit.targetX + 9);
        filterUnit.x += (filterUnit.targetX - filterUnit.x) * 0.2;

        // Industrial Treatment Facility Backdrop
        const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        bg.addColorStop(0, '#071c2b');
        bg.addColorStop(0.7, '#0c3547');
        bg.addColorStop(1, '#08202c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Overhead Industrial Manifold Pipe
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, CANVAS_W, 18);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.lineTo(CANVAS_W, 18);
        ctx.stroke();

        // Bottom Steel Catwalk Rail for Filtration Unit
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, CANVAS_H - 20, CANVAS_W, 8);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, CANVAS_H - 12, CANVAS_W, 12);

        drawFiltrationUnit(ctx, filterUnit.x, filterUnit.y, now);

        dropSpawnTimer++;
        if (dropSpawnTimer >= 23) {
          dropSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.28 ? 'sludge' : roll < 0.72 ? 'pure' : 'cartridge';
          droplets.push({
            x: 42 + Math.random() * (CANVAS_W - 84),
            y: 16,
            r: 18,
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
          if (d.kind === 'sludge') {
            // Industrial Hazard Sludge Drum (no emoji!)
            ctx.fillStyle = '#7f1d1d';
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect(d.x - 11, d.y - 14, 22, 28, 3);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(d.x - 11, d.y - 4, 22, 7);
          } else if (d.kind === 'cartridge') {
            // Golden Precision Filter Cartridge
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect(d.x - 9, d.y - 14, 18, 28, 4);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(d.x - 6, d.y - 5);
            ctx.lineTo(d.x + 6, d.y - 5);
            ctx.moveTo(d.x - 6, d.y + 4);
            ctx.lineTo(d.x + 6, d.y + 4);
            ctx.stroke();
          } else {
            // Glossy Pure H2O Droplet
            const dropGrad = ctx.createRadialGradient(d.x - 4, d.y + 2, 2, d.x, d.y + 4, 14);
            dropGrad.addColorStop(0, '#e0f2fe');
            dropGrad.addColorStop(0.5, '#38bdf8');
            dropGrad.addColorStop(1, '#0284c7');
            ctx.fillStyle = dropGrad;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y - 15);
            ctx.bezierCurveTo(d.x + 13, d.y, d.x + 13, d.y + 13, d.x, d.y + 13);
            ctx.bezierCurveTo(d.x - 13, d.y + 13, d.x - 13, d.y, d.x, d.y - 15);
            ctx.fill();
            ctx.strokeStyle = '#bae6fd';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
          ctx.restore();

          if (Math.abs(d.x - filterUnit.x) < 42 && Math.abs(d.y - (filterUnit.y - 10)) < 26) {
            if (d.kind === 'sludge') {
              score = Math.max(0, score - 70);
              streak = 0;
              shakeFrames = 8;
              playArcadeSfx('hit', soundRef.current);
              spawnBurst(d.x, d.y, '#F87171', 12);
              addPopup(d.x, d.y - 10, '-70 CONTAMINANT!', '#F87171');
            } else {
              streak++;
              const pts = (d.kind === 'cartridge' ? 125 : 80) + Math.min(60, streak * 10);
              score += pts;
              playArcadeSfx(d.kind === 'cartridge' ? 'bullseye' : 'collect', soundRef.current);
              spawnBurst(d.x, d.y, d.kind === 'cartridge' ? '#FDE047' : '#38BDF8', 14);
              addPopup(d.x, d.y - 10, `+${pts} PURE`, '#FDE047');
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
        ctx.font = '900 14px sans-serif';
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

          {/* SCREEN 1: GAME CARTRIDGE SELECT HUB */}
          {screen === 'hub' && (
            <div className="p-5 sm:p-6 space-y-5">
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
                    <div className="relative border-b-2 border-white/15 overflow-hidden">
                      <GameCartridgeArt mode={g.id} />
                      <span className="absolute top-2 left-2.5 px-2 py-0.5 rounded-md bg-slate-950/80 border border-white/20 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                        {g.division}
                      </span>
                      <span className="absolute top-2 right-2.5 px-2 py-0.5 rounded-md bg-slate-950/80 border border-amber-400/40 text-[10px] font-black text-amber-300">
                        {g.difficulty}
                      </span>
                    </div>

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
                    No high scores yet — pick any mission above and claim the #1 Trophy!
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

          {/* SCREEN 2: LIVE ARCADE HUD + 60FPS GAMEPLAY */}
          {screen === 'playing' && (
            <div className="p-4 sm:p-5 space-y-3">
              <div className="grid grid-cols-12 gap-2.5 items-center bg-[#071124] p-3 rounded-2xl border-2 border-amber-400/35">
                <div className="col-span-5 sm:col-span-4 min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400 truncate">
                    {activeMeta.division}
                  </div>
                  <div className="text-xs sm:text-sm font-black text-white truncate">{activeMeta.title}</div>
                </div>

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

          {/* SCREEN 3: VICTORY PODIUM */}
          {screen === 'result' && (
            <div className="p-6 space-y-5 text-center">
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
