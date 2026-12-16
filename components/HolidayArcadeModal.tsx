import React, { useEffect, useRef, useState, useCallback } from 'react';

export type HolidayGameMode = 'geosolutions' | 'metocean' | 'construction' | 'industrial';

interface BriefingRule {
  label: string;
  points: string;
  tone: 'emerald' | 'amber' | 'rose';
  detail: string;
}

interface GameMeta {
  id: HolidayGameMode;
  opCode: string;
  division: string;
  title: string;
  sector: string;
  threat: 'LOW' | 'MODERATE' | 'HIGH';
  objective: string;
  controlsDesktop: string;
  controlsMobile: string;
  rules: BriefingRule[];
  serviceUrl: string;
  serviceCta: string;
}

const GAMES: GameMeta[] = [
  {
    id: 'geosolutions',
    opCode: 'OP-01',
    division: 'Geosolutions & Engineering',
    title: 'SIDE-SCAN SONAR SURVEY',
    sector: 'NIGER DELTA SHELF // -45M DEPTH',
    threat: 'MODERATE',
    objective:
      'Command a PIGL hydrographic survey vessel towing a side-scan sonar towfish. Sweep the seabed and lock onto subsea pipeline joints and acoustic beacons before signal fade.',
    controlsDesktop: 'Move mouse to position the survey vessel & sonar beam. Left-click directly on glowing contacts to tag them.',
    controlsMobile: 'Tap directly on glowing subsea contacts to sweep and tag them.',
    rules: [
      { label: 'Golden Acoustic Beacon', points: '+125 PTS', tone: 'amber', detail: 'High-value transponder — fades quickly' },
      { label: 'Subsea Pipeline Joint', points: '+85 PTS', tone: 'emerald', detail: 'Primary survey contact + streak bonus' },
      { label: 'Seabed Rock Outcrop', points: '-60 PTS', tone: 'rose', detail: 'Hazard — resets active combo streak' },
    ],
    serviceUrl: '/services/geosolutions-engineering-services',
    serviceCta: 'View Geosolutions Division',
  },
  {
    id: 'metocean',
    opCode: 'OP-02',
    division: 'MetOcean & Marine Solutions',
    title: 'OFFSHORE RIG SUPPLY DROP',
    sector: 'OFFSHORE BLOCK 24 // SEA STATE 3',
    threat: 'HIGH',
    objective:
      'Operate a PIGL offshore utility helicopter patrolling above moving jack-up rigs and survey vessels. Release parachuted supply crates with pinpoint timing onto the deck.',
    controlsDesktop: 'Left-click anywhere on the screen OR press SPACEBAR at the exact moment to drop a supply crate.',
    controlsMobile: 'Tap anywhere on the tactical display to release a parachuted supply crate.',
    rules: [
      { label: 'Center-Deck Bullseye', points: '+150–190 PTS', tone: 'amber', detail: 'Direct center landing + combo multiplier' },
      { label: 'Rig / Vessel Deck Drop', points: '+100–140 PTS', tone: 'emerald', detail: 'Confirmed offshore delivery' },
      { label: 'Missed Ocean Splash', points: 'STREAK RESET', tone: 'rose', detail: 'Resets active delivery combo' },
    ],
    serviceUrl: '/services/metocean-marine-solutions',
    serviceCta: 'View MetOcean & Marine',
  },
  {
    id: 'construction',
    opCode: 'OP-03',
    division: 'Integrated Construction Services',
    title: 'PIPELINE CORRIDOR AIRLIFT',
    sector: 'CORRIDOR ALPHA // WINTER SQUALL',
    threat: 'MODERATE',
    objective:
      'Pilot a heavy-lift PIGL engineering chopper through an active winter squall along the pipeline corridor. Intercept airborne steel flange assemblies and cargo crates while evading lightning cells.',
    controlsDesktop: 'Move mouse up/down OR use W / S / Up & Down Arrow keys to control altitude.',
    controlsMobile: 'Touch and drag vertically on the screen to steer helicopter altitude.',
    rules: [
      { label: 'Priority Cargo Crate', points: '+120 PTS', tone: 'amber', detail: 'High-value field supply + streak bonus' },
      { label: 'Steel Pipeline Flange', points: '+85 PTS', tone: 'emerald', detail: 'Core construction asset' },
      { label: 'Lightning Storm Cell', points: '-75 PTS', tone: 'rose', detail: 'Severe turbulence — resets streak' },
    ],
    serviceUrl: '/services/integrated-construction-services',
    serviceCta: 'View Integrated Construction',
  },
  {
    id: 'industrial',
    opCode: 'OP-04',
    division: 'Industrial Solutions',
    title: 'PURE-FLOW FILTRATION UNIT',
    sector: 'PLANT SECTOR 07 // UV TREATMENT',
    threat: 'LOW',
    objective:
      'Slide the PIGL mobile water filtration & skimmer unit along the industrial rail to capture pure H₂O streams and precision filter cartridges while rejecting contaminated sludge drums.',
    controlsDesktop: 'Move mouse left/right OR use A / D / Left & Right Arrow keys to glide along the rail.',
    controlsMobile: 'Touch and drag horizontally to position the collector hopper.',
    rules: [
      { label: 'Golden Filter Cartridge', points: '+125 PTS', tone: 'amber', detail: 'High-efficiency membrane boost' },
      { label: 'Pure H₂O Stream', points: '+80 PTS', tone: 'emerald', detail: 'Clean intake + streak multiplier' },
      { label: 'Contaminated Sludge Drum', points: '-70 PTS', tone: 'rose', detail: 'Fouls intake — resets combo streak' },
    ],
    serviceUrl: '/services/industrial-solutions',
    serviceCta: 'View Industrial Solutions',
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
const CANVAS_W = 780;
const CANVAS_H = 430;

function getLeaderboardApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'polarisigl.com' || host === 'www.polarisigl.com') {
      return '/api/holiday-game.php';
    }
  }
  return 'https://polarisigl.com/api/holiday-game.php';
}

function getOperatorRank(score: number): { title: string; stars: number; code: string } {
  if (score >= 1200) return { title: 'CHIEF OPERATIONS COMMANDER', stars: 3, code: 'TIER-1' };
  if (score >= 700) return { title: 'SENIOR OFFSHORE SPECIALIST', stars: 2, code: 'TIER-2' };
  if (score >= 250) return { title: 'FIELD RECON OPERATOR', stars: 1, code: 'TIER-3' };
  return { title: 'CADET SURVEYOR', stars: 1, code: 'TIER-4' };
}

/**
 * Tactical Web Audio SFX (crisp CoD-style hit-marker tick, lock-on ping, alert, debrief fanfare).
 */
function playTacticalSfx(type: 'collect' | 'bullseye' | 'hit' | 'drop' | 'win' | 'click', enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const tone = (freq: number, start: number, dur: number, wave: OscillatorType = 'triangle', gainVal = 0.07) => {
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

    if (type === 'click') {
      tone(980, now, 0.035, 'square', 0.035);
    } else if (type === 'collect') {
      // Crisp hit-marker tick + confirmation ping
      tone(1450, now, 0.03, 'square', 0.05);
      tone(780, now + 0.03, 0.08, 'triangle', 0.07);
    } else if (type === 'bullseye') {
      tone(1600, now, 0.035, 'square', 0.055);
      tone(1046, now + 0.04, 0.08, 'triangle', 0.08);
      tone(1396, now + 0.11, 0.14, 'sine', 0.08);
    } else if (type === 'drop') {
      tone(340, now, 0.07, 'sine', 0.05);
    } else if (type === 'hit') {
      tone(155, now, 0.16, 'sawtooth', 0.065);
      tone(105, now + 0.08, 0.16, 'sawtooth', 0.055);
    } else if (type === 'win') {
      tone(523, now, 0.09, 'triangle', 0.07);
      tone(659, now + 0.09, 0.09, 'triangle', 0.07);
      tone(784, now + 0.18, 0.12, 'triangle', 0.08);
      tone(1046, now + 0.3, 0.28, 'triangle', 0.09);
    }
    setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {}
}

// ============================================================================
// REALISTIC CANVAS 2D TACTICAL ENGINEERING RENDERERS
// ============================================================================

/**
 * Draws the Call of Duty style top compass heading tape & corner targeting brackets on the canvas.
 */
function drawTacticalCanvasHud(ctx: CanvasRenderingContext2D, now: number, activeMode: HolidayGameMode) {
  ctx.save();
  // Corner targeting brackets
  const b = 16;
  const m = 10;
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 1.5;
  // Top-left
  ctx.beginPath();
  ctx.moveTo(m, m + b); ctx.lineTo(m, m); ctx.lineTo(m + b, m);
  // Top-right
  ctx.moveTo(CANVAS_W - m - b, m); ctx.lineTo(CANVAS_W - m, m); ctx.lineTo(CANVAS_W - m, m + b);
  // Bottom-left
  ctx.moveTo(m, CANVAS_H - m - b); ctx.lineTo(m, CANVAS_H - m); ctx.lineTo(m + b, CANVAS_H - m);
  // Bottom-right
  ctx.moveTo(CANVAS_W - m - b, CANVAS_H - m); ctx.lineTo(CANVAS_W - m, CANVAS_H - m); ctx.lineTo(CANVAS_W - m, CANVAS_H - m - b);
  ctx.stroke();

  // Subtle top compass tape
  const cx = CANVAS_W / 2;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.fillRect(cx - 135, 8, 270, 18);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.strokeRect(cx - 135, 8, 270, 18);
  ctx.font = 'bold 9px monospace';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
  ctx.textAlign = 'center';
  ctx.fillText('NW   330   •   N   •   030   NE   060', cx, 20);
  // Center amber carrot
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(cx, 27);
  ctx.lineTo(cx - 4, 32);
  ctx.lineTo(cx + 4, 32);
  ctx.closePath();
  ctx.fill();

  // Telemetry watermark bottom-left
  ctx.font = 'bold 9px monospace';
  ctx.fillStyle = 'rgba(52, 211, 153, 0.6)';
  ctx.textAlign = 'left';
  const modeTag =
    activeMode === 'geosolutions'
      ? 'SONAR FREQ: 400kHz // TOWFISH ACTIVE'
      : activeMode === 'metocean'
      ? 'WIND: 14KT NE // DECK LOCK READY'
      : activeMode === 'construction'
      ? 'ALTITUDE HOLD // CORRIDOR OPS'
      : 'FLOW RATE: 420 L/M // UV PURITY';
  ctx.fillText(`● ${modeTag}`, 18, CANVAS_H - 15);

  // Live pulse indicator top-right
  ctx.textAlign = 'right';
  ctx.fillStyle = Math.floor(now / 500) % 2 === 0 ? '#ef4444' : 'rgba(239, 68, 68, 0.35)';
  ctx.fillText('● REC // LIVE OPS', CANVAS_W - 18, 22);
  ctx.restore();
}

/**
 * Detailed PIGL Hydrographic Survey Vessel towing an armored yellow Side-Scan Sonar Towfish.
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
  // Animated stern wake foam
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(vx - 46, waterY + 2);
  ctx.lineTo(vx - 96, waterY + 2);
  ctx.stroke();

  // Vessel Hull (metallic gradient)
  const hullGrad = ctx.createLinearGradient(vx, y - 6, vx, y + 10);
  hullGrad.addColorStop(0, '#334155');
  hullGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(vx - 48, y - 6);
  ctx.lineTo(vx + 54, y - 6);
  ctx.lineTo(vx + 42, y + 10);
  ctx.lineTo(vx - 42, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Corporate waterline stripe
  ctx.fillStyle = '#10b981';
  ctx.fillRect(vx - 44, y - 1, 90, 3);

  // Bridge Superstructure
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(vx - 14, y - 23, 36, 17);
  ctx.fillRect(vx - 4, y - 31, 22, 8);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(vx + 2, y - 29, 13, 4);
  ctx.fillRect(vx - 10, y - 20, 28, 4);

  // Radar Mast & Rotating Scanner
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(vx + 7, y - 31);
  ctx.lineTo(vx + 7, y - 45);
  ctx.stroke();
  const radarW = 6 + Math.abs(Math.cos(now * 0.008)) * 9;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(vx + 7 - radarW, y - 43);
  ctx.lineTo(vx + 7 + radarW, y - 43);
  ctx.stroke();

  // Stern A-Frame Crane
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(vx - 36, y - 6);
  ctx.lineTo(vx - 46, y - 21);
  ctx.lineTo(vx - 50, y - 6);
  ctx.stroke();

  // Armored Tow Cable + Yellow Side-Scan Sonar Towfish
  const fishX = vx - 64;
  const fishY = waterY + 64 + Math.sin(now * 0.005) * 3;
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(vx - 46, y - 19);
  ctx.quadraticCurveTo(vx - 56, waterY + 26, fishX + 16, fishY);
  ctx.stroke();

  // Volumetric Emerald Acoustic Sonar Fan
  const sonarGrad = ctx.createLinearGradient(fishX, fishY, fishX, CANVAS_H);
  sonarGrad.addColorStop(0, 'rgba(16, 185, 129, 0.36)');
  sonarGrad.addColorStop(0.65, 'rgba(16, 185, 129, 0.14)');
  sonarGrad.addColorStop(1, 'rgba(16, 185, 129, 0.02)');
  ctx.fillStyle = sonarGrad;
  ctx.beginPath();
  ctx.moveTo(fishX, fishY + 4);
  ctx.lineTo(fishX - 120, CANVAS_H);
  ctx.lineTo(fishX + 120, CANVAS_H);
  ctx.closePath();
  ctx.fill();

  // Animated Acoustic Ping Waves
  const pingPhase = (now * 0.065) % 145;
  ctx.strokeStyle = `rgba(52, 211, 153, ${Math.max(0, 0.5 - pingPhase / 300)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(fishX, fishY + 4, 24 + pingPhase, Math.PI * 0.25, Math.PI * 0.75);
  ctx.stroke();

  // Yellow Armored Side-Scan Sonar Towfish
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(fishX - 19, fishY - 5, 38, 10, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(fishX - 22, fishY - 7, 5, 14);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(fishX - 6, fishY + 2, 16, 2.5);
  ctx.restore();
}

/**
 * Detailed PIGL Offshore Utility Helicopter.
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

  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-12, -2);
  ctx.lineTo(-50, -6);
  ctx.lineTo(-52, 1);
  ctx.lineTo(-12, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#059669';
  ctx.beginPath();
  ctx.moveTo(-47, -6);
  ctx.lineTo(-55, -18);
  ctx.lineTo(-49, -18);
  ctx.lineTo(-42, -5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-52, -11, 5.5, 0, Math.PI * 2);
  ctx.stroke();

  const bodyGrad = ctx.createLinearGradient(0, -12, 0, 14);
  bodyGrad.addColorStop(0, '#f8fafc');
  bodyGrad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(4, 2, 27, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.stroke();

  ctx.fillStyle = '#059669';
  ctx.fillRect(-16, 2, 43, 4);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-14, 6, 37, 2);

  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.ellipse(18, -1, 10, 6.5, 0.2, -Math.PI * 0.65, Math.PI * 0.45);
  ctx.fill();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, 12); ctx.lineTo(-10, 18);
  ctx.moveTo(14, 12); ctx.lineTo(16, 18);
  ctx.moveTo(-18, 18); ctx.lineTo(25, 18);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, -16, 4, 7);
  const rotorLen = 28 + Math.abs(Math.sin(now * 0.048)) * 22;
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(2 - rotorLen, -16);
  ctx.lineTo(2 + rotorLen, -16);
  ctx.stroke();

  if (Math.floor(now / 300) % 2 === 0) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(29, 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Detailed Jack-Up Offshore Platform or MetOcean Survey Vessel.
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
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left + 12, top + 20); ctx.lineTo(left + 12, CANVAS_H);
    ctx.moveTo(left + v.w - 12, top + 20); ctx.lineTo(left + v.w - 12, CANVAS_H);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(left + 12, top + 22); ctx.lineTo(left + v.w - 12, top + 46);
    ctx.moveTo(left + v.w - 12, top + 22); ctx.lineTo(left + 12, top + 46);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.fillRect(left, top, v.w, 20);
    ctx.strokeRect(left, top, v.w, 20);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(v.x - 12, top); ctx.lineTo(v.x - 4, top - 34);
    ctx.lineTo(v.x + 4, top - 34); ctx.lineTo(v.x + 12, top);
    ctx.stroke();
    const flameR = 4 + Math.sin(now * 0.02) * 1.4;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(v.x, top - 38, flameR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#059669';
    ctx.fillRect(left + 4, top - 5, 28, 6);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText('RIG DECK', v.x + 10, top + 13);
  } else {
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

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(left + v.w - 28, y - 24, 20, 14);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(left + v.w - 24, y - 21, 12, 4);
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
 * Detailed PIGL Mobile Industrial Water Filtration Unit.
 */
function drawFiltrationUnit(ctx: CanvasRenderingContext2D, x: number, y: number, now: number) {
  ctx.save();
  ctx.translate(x, y);

  const funnelGrad = ctx.createLinearGradient(-36, -18, 36, -18);
  funnelGrad.addColorStop(0, '#64748b');
  funnelGrad.addColorStop(0.5, '#f1f5f9');
  funnelGrad.addColorStop(1, '#475569');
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

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-28, -4, 56, 22, 4);
  ctx.fill();
  ctx.stroke();

  const glow = 0.65 + Math.sin(now * 0.01) * 0.25;
  ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
  ctx.fillRect(-16, 1, 32, 8);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1;
  ctx.strokeRect(-16, 1, 32, 8);

  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(-22, 5, 2.2, 0, Math.PI * 2);
  ctx.arc(22, 5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(-18, 20, 4.5, 0, Math.PI * 2);
  ctx.arc(18, 20, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Tactical Dossier Thumbnail Artwork for each Operation.
 */
const OperationPreviewArt: React.FC<{ mode: HolidayGameMode }> = ({ mode }) => {
  if (mode === 'geosolutions') {
    return (
      <svg viewBox="0 0 280 86" className="w-full h-22 block" preserveAspectRatio="xMidYMid slice">
        <rect width="280" height="86" fill="#051c1a" />
        <rect width="280" height="34" fill="#0b1829" />
        <line x1="0" y1="34" x2="280" y2="34" stroke="#38bdf8" strokeWidth="1.5" />
        <path d="M135 28 L195 28 L188 37 L140 37 Z" fill="#334155" stroke="#94a3b8" strokeWidth="1" />
        <rect x="152" y="16" width="24" height="12" fill="#e2e8f0" />
        <rect x="160" y="18" width="12" height="4" fill="#0284c7" />
        <rect x="142" y="31" width="46" height="2" fill="#10b981" />
        <path d="M136 28 Q118 46 105 56" stroke="#cbd5e1" strokeWidth="1.2" fill="none" />
        <polygon points="98,58 42,86 154,86" fill="#10b981" opacity="0.28" />
        <rect x="86" y="53" width="24" height="7" rx="3.5" fill="#facc15" stroke="#854d0e" strokeWidth="1" />
        <path d="M0 78 Q70 70 140 77 T280 73 L280 86 L0 86 Z" fill="#031210" />
        <circle cx="96" cy="76" r="5" fill="#fde047" />
        <circle cx="122" cy="79" r="4" fill="#34d399" />
      </svg>
    );
  }
  if (mode === 'metocean') {
    return (
      <svg viewBox="0 0 280 86" className="w-full h-22 block" preserveAspectRatio="xMidYMid slice">
        <rect width="280" height="86" fill="#081529" />
        <circle cx="244" cy="20" r="10" fill="#fef08a" opacity="0.8" />
        <line x1="76" y1="14" x2="128" y2="14" stroke="#f1f5f9" strokeWidth="2" />
        <ellipse cx="102" cy="23" rx="16" ry="7" fill="#e2e8f0" />
        <rect x="90" y="23" width="22" height="3" fill="#059669" />
        <line x1="68" y1="21" x2="88" y2="23" stroke="#e2e8f0" strokeWidth="3" />
        <rect x="108" y="34" width="11" height="11" rx="2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.2" />
        <path d="M0 66 Q35 61 70 66 T140 66 T210 66 T280 66 L280 86 L0 86 Z" fill="#0369a1" />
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
      <svg viewBox="0 0 280 86" className="w-full h-22 block" preserveAspectRatio="xMidYMid slice">
        <rect width="280" height="86" fill="#1a1118" />
        <rect x="200" y="52" width="28" height="34" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
        <rect x="234" y="44" width="24" height="42" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
        <line x1="0" y1="76" x2="280" y2="76" stroke="#f59e0b" strokeWidth="4" />
        <line x1="56" y1="22" x2="108" y2="22" stroke="#f8fafc" strokeWidth="2.2" />
        <ellipse cx="82" cy="31" rx="17" ry="7.5" fill="#e2e8f0" />
        <rect x="70" y="31" width="24" height="3" fill="#059669" />
        <line x1="48" y1="29" x2="66" y2="31" stroke="#e2e8f0" strokeWidth="3" />
        <rect x="157" y="27" width="12" height="12" rx="2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.2" />
        <circle cx="222" cy="24" r="9" fill="#64748b" opacity="0.85" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 86" className="w-full h-22 block" preserveAspectRatio="xMidYMid slice">
      <rect width="280" height="86" fill="#081e2c" />
      <line x1="0" y1="16" x2="280" y2="16" stroke="#1e293b" strokeWidth="6" />
      <path d="M78 24 C78 24 85 34 85 38 A7 7 0 1 1 71 38 C71 34 78 24 78 24 Z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
      <rect x="196" y="24" width="14" height="18" rx="3" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.2" />
      <line x1="0" y1="78" x2="280" y2="78" stroke="#475569" strokeWidth="3" />
      <polygon points="108,52 172,52 162,62 118,62" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.5" />
      <rect x="116" y="62" width="48" height="14" rx="3" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
      <rect x="128" y="66" width="24" height="6" fill="#38bdf8" />
    </svg>
  );
};

const HolidayArcadeModal: React.FC<HolidayArcadeModalProps> = ({ isOpen, onClose }) => {
  const [screen, setScreen] = useState<'hub' | 'briefing' | 'playing' | 'result'>('hub');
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

  const openBriefing = (mode: HolidayGameMode) => {
    playTacticalSfx('click', soundRef.current);
    setActiveMode(mode);
    setScreen('briefing');
  };

  const deployMission = (mode: HolidayGameMode) => {
    playTacticalSfx('collect', soundRef.current);
    setActiveMode(mode);
    setLiveScore(0);
    setLiveStreak(0);
    setLiveTimeLeft(GAME_DURATION_SEC);
    setScoreSubmitted(false);
    setSubmitError(null);
    setScreen('playing');
  };

  // =========================================================================
  // 60FPS TACTICAL GAMEPLAY ENGINE WITH CoD HIT-MARKERS & SCREEN SHAKE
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
    // Classic Call of Duty X hit-markers!
    const hitMarkers: Array<{ x: number; y: number; color: string; life: number }> = [];

    const addPopup = (x: number, y: number, text: string, color: string) => {
      popups.push({ x, y, text, color, life: 42 });
    };
    const addHitMarker = (x: number, y: number, color = '#FFFFFF') => {
      hitMarkers.push({ x, y, color, life: 14 });
    };
    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 1.6 + Math.random() * 3.4;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2 + Math.random() * 2.4,
          color,
          life: 24 + Math.random() * 12,
        });
      }
    };

    const surveyVessel = { x: 280, targetX: 280 };
    const sonarTargets: Array<{ x: number; y: number; r: number; kind: 'beacon' | 'pipeline' | 'rock'; life: number; maxLife: number }> = [];
    let sonarSpawnTimer = 0;

    const chopper = { x: 90, y: 74, vx: 3.2 };
    const crates: Array<{ x: number; y: number; vy: number }> = [];
    const vessels: Array<{ x: number; y: number; w: number; vx: number; kind: 'rig' | 'vessel'; points: number }> = [
      { x: 165, y: 344, w: 108, vx: 1.45, kind: 'rig', points: 100 },
      { x: 520, y: 360, w: 92, vx: -2.05, kind: 'vessel', points: 140 },
    ];
    let dropCooldown = 0;

    const airlift = { x: 120, y: CANVAS_H / 2, targetY: CANVAS_H / 2 };
    const flightItems: Array<{ x: number; y: number; r: number; vx: number; kind: 'valve' | 'crate' | 'storm' }> = [];
    let flightSpawnTimer = 0;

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
      playTacticalSfx('drop', soundRef.current);
      dropCooldown = 16;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pos = toCanvasCoords(e.clientX, e.clientY);
      pointer.x = pos.x;
      pointer.y = pos.y;
      surveyVessel.targetX = Math.max(120, Math.min(CANVAS_W - 64, pos.x + 56));
      airlift.targetY = Math.max(54, Math.min(CANVAS_H - 64, pos.y));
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
              playTacticalSfx('hit', soundRef.current);
              addHitMarker(t.x, t.y, '#EF4444');
              spawnBurst(t.x, t.y, '#F87171', 12);
              addPopup(t.x, t.y, '-60 OUTCROP', '#F87171');
            } else {
              streak++;
              const pts = (t.kind === 'beacon' ? 125 : 85) + Math.min(60, streak * 10);
              score += pts;
              playTacticalSfx(t.kind === 'beacon' ? 'bullseye' : 'collect', soundRef.current);
              addHitMarker(t.x, t.y, t.kind === 'beacon' ? '#FDE047' : '#FFFFFF');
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
        airlift.targetY = Math.max(54, Math.min(CANVAS_H - 64, pos.y));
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
        playTacticalSfx('win', soundRef.current);
        setFinalScore(score);
        setScreen('result');
        return;
      }

      ctx.save();
      if (shakeFrames > 0) {
        shakeFrames--;
        ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
      }

      // MODE 1: GEOSOLUTIONS
      if (activeMode === 'geosolutions') {
        const waterY = 114;
        const sky = ctx.createLinearGradient(0, 0, 0, waterY);
        sky.addColorStop(0, '#070f1d');
        sky.addColorStop(1, '#102540');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, CANVAS_W, waterY);

        const sea = ctx.createLinearGradient(0, waterY, 0, CANVAS_H);
        sea.addColorStop(0, '#082f40');
        sea.addColorStop(0.65, '#051e29');
        sea.addColorStop(1, '#021017');
        ctx.fillStyle = sea;
        ctx.fillRect(0, waterY, CANVAS_W, CANVAS_H - waterY);

        ctx.strokeStyle = 'rgba(52, 211, 153, 0.12)';
        ctx.lineWidth = 1;
        ctx.font = '10px monospace';
        ctx.fillStyle = 'rgba(110, 231, 183, 0.45)';
        ctx.textAlign = 'left';
        [
          { y: 180, label: '-15M' },
          { y: 255, label: '-30M' },
          { y: 330, label: '-45M' },
        ].forEach((d) => {
          ctx.beginPath();
          ctx.moveTo(0, d.y);
          ctx.lineTo(CANVAS_W, d.y);
          ctx.stroke();
          ctx.fillText(d.label, 14, d.y - 4);
        });

        ctx.fillStyle = '#061a17';
        ctx.beginPath();
        ctx.moveTo(0, 392);
        for (let sx = 0; sx <= CANVAS_W; sx += 40) {
          ctx.lineTo(sx, 388 + Math.sin(sx * 0.02) * 8);
        }
        ctx.lineTo(CANVAS_W, CANVAS_H);
        ctx.lineTo(0, CANVAS_H);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let wx = 0; wx <= CANVAS_W; wx += 18) {
          const wy = waterY + Math.sin(wx * 0.04 + now * 0.004) * 2.5;
          if (wx === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        surveyVessel.x += (surveyVessel.targetX - surveyVessel.x) * 0.12;
        drawSurveyVesselAndTowfish(ctx, surveyVessel.x, waterY, now);

        sonarSpawnTimer++;
        if (sonarSpawnTimer >= 32 && sonarTargets.length < 7) {
          sonarSpawnTimer = 0;
          const roll = Math.random();
          const kind = roll < 0.24 ? 'rock' : roll < 0.65 ? 'pipeline' : 'beacon';
          sonarTargets.push({
            x: 64 + Math.random() * (CANVAS_W - 128),
            y: 205 + Math.random() * (CANVAS_H - 255),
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

          // Tactical reticle lock corners around contact
          const rad = t.r * pulse;
          ctx.strokeStyle = t.kind === 'rock' ? '#F87171' : t.kind === 'beacon' ? '#FDE047' : '#34D399';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(t.x, t.y, rad, 0, Math.PI * 2);
          ctx.stroke();

          if (t.kind === 'rock') {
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
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.roundRect(t.x - 7, t.y - 11, 14, 22, 4);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(t.x, t.y - 4, 3.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#059669';
            ctx.fillRect(t.x - 14, t.y - 5, 28, 10);
            ctx.fillStyle = '#a7f3d0';
            ctx.fillRect(t.x - 3, t.y - 8, 6, 16);
          }
          ctx.restore();
        }
      }

      // MODE 2: METOCEAN
      if (activeMode === 'metocean') {
        if (dropCooldown > 0) dropCooldown--;

        const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        bg.addColorStop(0, '#050d1d');
        bg.addColorStop(0.75, '#0d2548');
        bg.addColorStop(1, '#075985');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(695, 62, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#07142b';
        ctx.beginPath();
        ctx.arc(704, 56, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.42)';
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

        chopper.x += chopper.vx;
        if (chopper.x > CANVAS_W - 72) {
          chopper.x = CANVAS_W - 72;
          chopper.vx = -Math.abs(chopper.vx);
        } else if (chopper.x < 72) {
          chopper.x = 72;
          chopper.vx = Math.abs(chopper.vx);
        }
        drawOffshoreHelicopter(ctx, chopper.x, chopper.y, chopper.vx > 0, now);

        ctx.strokeStyle = 'rgba(253, 224, 71, 0.24)';
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(chopper.x, chopper.y + 18);
        ctx.lineTo(chopper.x, 355);
        ctx.stroke();
        ctx.setLineDash([]);

        for (const v of vessels) {
          v.x += v.vx;
          if (v.x > CANVAS_W - v.w / 2 - 14 || v.x < v.w / 2 + 14) v.vx *= -1;
          drawOffshoreTarget(ctx, v, now);
        }

        for (let i = crates.length - 1; i >= 0; i--) {
          const c = crates[i];
          c.y += c.vy;

          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(c.x - 12, c.y - 18); ctx.lineTo(c.x - 6, c.y - 8);
          ctx.moveTo(c.x + 12, c.y - 18); ctx.lineTo(c.x + 6, c.y - 8);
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
              playTacticalSfx(bullseye ? 'bullseye' : 'collect', soundRef.current);
              addHitMarker(c.x, c.y, bullseye ? '#FDE047' : '#FFFFFF');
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
            addPopup(c.x, 345, 'SPLASH', '#7DD3FC');
            crates.splice(i, 1);
          }
        }
      }

      // MODE 3: CONSTRUCTION
      if (activeMode === 'construction') {
        if (keys['ArrowUp'] || keys['w']) airlift.targetY = Math.max(54, airlift.targetY - 7);
        if (keys['ArrowDown'] || keys['s']) airlift.targetY = Math.min(CANVAS_H - 64, airlift.targetY + 7);
        airlift.y += (airlift.targetY - airlift.y) * 0.16;

        const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        bg.addColorStop(0, '#0f0c14');
        bg.addColorStop(0.65, '#1e1b26');
        bg.addColorStop(1, '#1e293b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        ctx.fillStyle = 'rgba(255,255,255,0.42)';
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
            y: 52 + Math.random() * (CANVAS_H - 125),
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
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2;
            ctx.fillRect(it.x - 13, it.y - 13, 26, 26);
            ctx.strokeRect(it.x - 13, it.y - 13, 26, 26);
            ctx.fillStyle = '#10b981';
            ctx.fillRect(it.x - 3, it.y - 13, 6, 26);
            ctx.fillRect(it.x - 13, it.y - 3, 26, 6);
          } else {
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
              playTacticalSfx('hit', soundRef.current);
              addHitMarker(it.x, it.y, '#EF4444');
              spawnBurst(it.x, it.y, '#F87171', 14);
              addPopup(it.x, it.y, '-75 SQUALL', '#F87171');
            } else {
              streak++;
              const pts = (it.kind === 'crate' ? 120 : 85) + Math.min(60, streak * 10);
              score += pts;
              playTacticalSfx(it.kind === 'crate' ? 'bullseye' : 'collect', soundRef.current);
              addHitMarker(it.x, it.y, it.kind === 'crate' ? '#FDE047' : '#FFFFFF');
              spawnBurst(it.x, it.y, it.kind === 'crate' ? '#FDE047' : '#34D399', 14);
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
        if (keys['ArrowLeft'] || keys['a']) filterUnit.targetX = Math.max(52, filterUnit.targetX - 9);
        if (keys['ArrowRight'] || keys['d']) filterUnit.targetX = Math.min(CANVAS_W - 52, filterUnit.targetX + 9);
        filterUnit.x += (filterUnit.targetX - filterUnit.x) * 0.2;

        const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        bg.addColorStop(0, '#071522');
        bg.addColorStop(0.7, '#0c2b3c');
        bg.addColorStop(1, '#071a24');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, CANVAS_W, 18);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.lineTo(CANVAS_W, 18);
        ctx.stroke();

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
            y: 22,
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
            ctx.moveTo(d.x - 6, d.y - 5); ctx.lineTo(d.x + 6, d.y - 5);
            ctx.moveTo(d.x - 6, d.y + 4); ctx.lineTo(d.x + 6, d.y + 4);
            ctx.stroke();
          } else {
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
              playTacticalSfx('hit', soundRef.current);
              addHitMarker(d.x, d.y, '#EF4444');
              spawnBurst(d.x, d.y, '#F87171', 12);
              addPopup(d.x, d.y - 10, '-70 SLUDGE', '#F87171');
            } else {
              streak++;
              const pts = (d.kind === 'cartridge' ? 125 : 80) + Math.min(60, streak * 10);
              score += pts;
              playTacticalSfx(d.kind === 'cartridge' ? 'bullseye' : 'collect', soundRef.current);
              addHitMarker(d.x, d.y, d.kind === 'cartridge' ? '#FDE047' : '#FFFFFF');
              spawnBurst(d.x, d.y, d.kind === 'cartridge' ? '#FDE047' : '#38BDF8', 14);
              addPopup(d.x, d.y - 10, `+${pts} PURE`, '#FDE047');
            }
            droplets.splice(i, 1);
            setLiveScore(score);
            setLiveStreak(streak);
          }
        }
      }

      // Draw particles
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

      // Draw Call of Duty style X Hit-Markers
      for (let i = hitMarkers.length - 1; i >= 0; i--) {
        const hm = hitMarkers[i];
        hm.life--;
        if (hm.life <= 0) {
          hitMarkers.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = hm.life / 14;
        ctx.strokeStyle = hm.color;
        ctx.lineWidth = 2.4;
        const inner = 5;
        const outer = 13;
        ctx.beginPath();
        ctx.moveTo(hm.x - outer, hm.y - outer); ctx.lineTo(hm.x - inner, hm.y - inner);
        ctx.moveTo(hm.x + outer, hm.y - outer); ctx.lineTo(hm.x + inner, hm.y - inner);
        ctx.moveTo(hm.x - outer, hm.y + outer); ctx.lineTo(hm.x - inner, hm.y + inner);
        ctx.moveTo(hm.x + outer, hm.y + outer); ctx.lineTo(hm.x + inner, hm.y + inner);
        ctx.stroke();
        ctx.restore();
      }

      // Draw score popups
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
        ctx.font = '900 13px monospace';
        ctx.fillStyle = p.color;
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      // Tactical HUD Overlay on Canvas (Compass + Corner Reticles + Live Telemetry)
      drawTacticalCanvasHud(ctx, now, activeMode);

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
  const rankInfo = getOperatorRank(finalScore);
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

  const shareMessage = `🎯 Mission Complete: I scored ${finalScore} PTS on "${activeMeta.title}" (${activeMeta.opCode}) in PIGL Winter Ops! Beat my score at https://polarisigl.com/`;

  const handleCopyShare = () => {
    navigator.clipboard.writeText(shareMessage);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/88 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto font-sans"
    >
      {/* Call of Duty Tactical Command Console Shell */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 0%, rgba(16, 185, 129, 0.12), transparent 45%), linear-gradient(180deg, #11161d 0%, #0a0e13 100%)',
        }}
        className="relative w-full max-w-4xl border border-slate-700/90 shadow-[0_30px_90px_rgba(0,0,0,0.92)] text-slate-100 my-auto overflow-hidden"
      >
        {/* Top Tactical Amber/Emerald Accent Hairline */}
        <div className="h-[3px] w-full bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500" />

        {/* Tactical Command Header */}
        <div className="px-5 py-3.5 bg-[#0c1016] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-center font-mono text-xs font-black text-emerald-300">
              OPS
            </div>
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>PIGL TACTICAL OPS // WINTER DEPLOYMENT</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black tracking-wider uppercase text-white">
                FIELD MISSION COMMAND
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono">
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className="px-3 py-1.5 bg-[#151c26] hover:bg-[#1e2836] border border-slate-700 text-[11px] font-bold tracking-wider uppercase text-amber-300 cursor-pointer"
            >
              {soundOn ? 'AUDIO: ON' : 'AUDIO: MUTE'}
            </button>

            {screen !== 'hub' && (
              <button
                type="button"
                onClick={() => {
                  playTacticalSfx('click', soundRef.current);
                  setScreen('hub');
                }}
                className="px-3 py-1.5 bg-[#151c26] hover:bg-emerald-950 border border-emerald-500/40 text-[11px] font-bold tracking-wider uppercase text-emerald-300 cursor-pointer"
              >
                LOBBY
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-[#1a1316] hover:bg-rose-900/70 border border-rose-500/40 text-[11px] font-bold tracking-wider uppercase text-rose-300 cursor-pointer"
            >
              [ESC] EXIT
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* SCREEN 1: CALL OF DUTY MISSION LOBBY + COMBAT LEADERBOARD         */}
        {/* ================================================================= */}
        {screen === 'hub' && (
          <div className="p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-amber-400 pl-3">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-amber-400">
                  SELECT DEPLOYMENT // 4 ACTIVE SECTORS
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Choose an operation below to review the tactical briefing, rules, and controls before deploying.
                </p>
              </div>
            </div>

            {/* 4 CoD Tactical Operation Dossier Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => openBriefing(g.id)}
                  className="text-left bg-[#121821] hover:bg-[#16202c] border border-slate-700/80 hover:border-amber-400/80 transition-all group cursor-pointer flex flex-col overflow-hidden relative"
                >
                  {/* Operation Thumbnail with HUD Overlay */}
                  <div className="relative border-b border-slate-800 overflow-hidden">
                    <OperationPreviewArt mode={g.id} />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121821] via-transparent to-black/35" />
                    <span className="absolute top-2 left-2.5 px-2 py-0.5 bg-black/80 border border-emerald-400/50 font-mono text-[10px] font-bold tracking-widest text-emerald-300">
                      {g.opCode} // {g.division.toUpperCase()}
                    </span>
                    <span
                      className={`absolute top-2 right-2.5 px-2 py-0.5 bg-black/80 border font-mono text-[10px] font-bold tracking-wider ${
                        g.threat === 'HIGH'
                          ? 'border-rose-500/60 text-rose-300'
                          : g.threat === 'MODERATE'
                          ? 'border-amber-400/60 text-amber-300'
                          : 'border-emerald-400/60 text-emerald-300'
                      }`}
                    >
                      THREAT: {g.threat}
                    </span>
                  </div>

                  {/* Card Info */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-mono text-slate-400 tracking-wider">{g.sector}</div>
                      <h3 className="text-sm sm:text-base font-black tracking-wide uppercase text-white group-hover:text-amber-300 transition-colors mt-0.5">
                        {g.title}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">{g.objective}</p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-800/90 flex items-center justify-between font-mono text-[11px]">
                      <span className="text-slate-400">40 SEC // BRIEFING INCLUDED</span>
                      <span className="px-3 py-1 bg-amber-400 group-hover:bg-amber-300 text-slate-950 font-black tracking-wider uppercase">
                        SELECT OP &rsaquo;
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* CoD Combat Record Leaderboard */}
            <div className="bg-[#0c1016] border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2 font-mono">
                  <span className="w-2 h-2 bg-amber-400" />
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-amber-300">
                    COMBAT LEADERBOARD
                  </h3>
                  {totalPlays > 0 && (
                    <span className="text-[11px] text-slate-400">[{totalPlays} DEPLOYMENTS]</span>
                  )}
                </div>
                <select
                  value={lbFilter}
                  onChange={(e) => setLbFilter(e.target.value as any)}
                  className="px-2.5 py-1 bg-[#141b24] border border-slate-700 font-mono text-[11px] font-bold uppercase text-slate-200 cursor-pointer"
                >
                  <option value="all">ALL OPERATIONS</option>
                  {GAMES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.opCode}: {g.title}
                    </option>
                  ))}
                </select>
              </div>

              {leaderboard.length === 0 ? (
                <p className="text-xs font-mono text-slate-400 py-1">
                  NO OPERATOR RECORDS LOGGED YET. DEPLOY A MISSION TO CLAIM RANK #1.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
                  {leaderboard.slice(0, 6).map((row, idx) => (
                    <div
                      key={row.id}
                      className="px-3 py-2 bg-[#121821] border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`font-black ${idx === 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="truncate">
                          <span className="font-bold text-white uppercase">{row.player_name}</span>
                          {row.company && <span className="text-slate-400"> // {row.company}</span>}
                        </div>
                      </div>
                      <span className="font-black text-emerald-400 shrink-0">{row.score} PTS</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SCREEN 2: PRE-MISSION TACTICAL BRIEFING (RULES & HOW TO PLAY)     */}
        {/* ================================================================= */}
        {screen === 'briefing' && (
          <div className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
              {/* Left Dossier Preview */}
              <div className="md:col-span-5 bg-[#0c1016] border border-slate-800 flex flex-col overflow-hidden">
                <div className="relative border-b border-slate-800">
                  <OperationPreviewArt mode={activeMeta.id} />
                  <span className="absolute top-2 left-2 px-2 py-0.5 bg-black/85 border border-emerald-400/50 font-mono text-[10px] font-bold text-emerald-300">
                    {activeMeta.opCode} BRIEFING
                  </span>
                </div>
                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[10px] font-mono text-amber-400 tracking-widest uppercase">
                      {activeMeta.division}
                    </div>
                    <h3 className="text-lg font-black uppercase tracking-wide text-white mt-0.5">
                      {activeMeta.title}
                    </h3>
                    <div className="text-[10px] font-mono text-slate-400 mt-1">{activeMeta.sector}</div>
                    <p className="text-xs text-slate-300 leading-relaxed mt-3">{activeMeta.objective}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-2 font-mono text-[10px]">
                    <div className="p-2 bg-[#131a24] border border-slate-800">
                      <div className="text-slate-400">DURATION</div>
                      <div className="text-white font-black text-xs mt-0.5">{GAME_DURATION_SEC} SECONDS</div>
                    </div>
                    <div className="p-2 bg-[#131a24] border border-slate-800">
                      <div className="text-slate-400">THREAT LEVEL</div>
                      <div className="text-amber-300 font-black text-xs mt-0.5">{activeMeta.threat}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Rules & Controls Panel */}
              <div className="md:col-span-7 space-y-4 flex flex-col justify-between">
                {/* Scoring & Target Identification Rules */}
                <div className="bg-[#0c1016] border border-slate-800 p-4 space-y-3">
                  <div className="text-[11px] font-mono font-black uppercase tracking-[0.18em] text-emerald-400 border-b border-slate-800 pb-2">
                    RULES OF ENGAGEMENT &amp; SCORING
                  </div>
                  <div className="space-y-2">
                    {activeMeta.rules.map((rule) => (
                      <div
                        key={rule.label}
                        className="p-2.5 bg-[#121821] border-l-2 flex items-center justify-between gap-3"
                        style={{
                          borderLeftColor:
                            rule.tone === 'amber' ? '#fbbf24' : rule.tone === 'emerald' ? '#10b981' : '#f43f5e',
                        }}
                      >
                        <div>
                          <div className="text-xs font-bold text-white">{rule.label}</div>
                          <div className="text-[11px] text-slate-400">{rule.detail}</div>
                        </div>
                        <span
                          className={`font-mono text-xs font-black shrink-0 px-2 py-0.5 border ${
                            rule.tone === 'amber'
                              ? 'bg-amber-400/10 border-amber-400/40 text-amber-300'
                              : rule.tone === 'emerald'
                              ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-300'
                              : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                          }`}
                        >
                          {rule.points}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Operator Controls */}
                <div className="bg-[#0c1016] border border-slate-800 p-4 space-y-2">
                  <div className="text-[11px] font-mono font-black uppercase tracking-[0.18em] text-amber-400 border-b border-slate-800 pb-1.5">
                    HOW TO PLAY // CONTROLS
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    <strong className="font-mono text-emerald-300">DESKTOP:</strong> {activeMeta.controlsDesktop}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <strong className="font-mono text-emerald-300">MOBILE:</strong> {activeMeta.controlsMobile}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400 pt-1">
                    TIP: Consecutive hits build a COMBO STREAK for extra bonus points per target.
                  </p>
                </div>

                {/* Deploy Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playTacticalSfx('click', soundRef.current);
                      setScreen('hub');
                    }}
                    className="px-4 py-2.5 bg-[#151c26] hover:bg-[#1e2836] border border-slate-700 font-mono text-xs font-bold uppercase tracking-wider text-slate-300 cursor-pointer"
                  >
                    &larr; BACK TO LOBBY
                  </button>
                  <button
                    type="button"
                    onClick={() => deployMission(activeMeta.id)}
                    className="flex-1 sm:flex-none px-8 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-xs sm:text-sm font-black uppercase tracking-[0.16em] shadow-[0_0_25px_rgba(251,191,36,0.35)] cursor-pointer transition-all"
                  >
                    DEPLOY MISSION &rsaquo;
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SCREEN 3: LIVE TACTICAL HUD + 60FPS GAMEPLAY                      */}
        {/* ================================================================= */}
        {screen === 'playing' && (
          <div className="p-4 space-y-3">
            {/* Call of Duty Tactical Telemetry Bar */}
            <div className="grid grid-cols-12 gap-2.5 items-center bg-[#0c1016] p-3 border border-slate-800 font-mono">
              <div className="col-span-5 sm:col-span-4 min-w-0 border-l-2 border-emerald-400 pl-2.5">
                <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 truncate">
                  {activeMeta.opCode} // {activeMeta.division}
                </div>
                <div className="text-xs sm:text-sm font-black uppercase text-white truncate">{activeMeta.title}</div>
              </div>

              <div className="col-span-7 sm:col-span-4 flex items-center justify-end sm:justify-center gap-2">
                <div className="px-3 py-1 bg-[#141b24] border border-amber-400/50 text-center min-w-[88px]">
                  <div className="text-[9px] font-bold uppercase tracking-widest text-amber-400">SCORE</div>
                  <div className="text-base sm:text-lg font-black text-white leading-tight">{liveScore}</div>
                </div>
                {liveStreak > 1 && (
                  <div className="px-2.5 py-1 bg-emerald-950/80 border border-emerald-400/60 text-center">
                    <div className="text-[9px] font-bold uppercase tracking-widest text-emerald-300">STREAK</div>
                    <div className="text-base sm:text-lg font-black text-amber-300 leading-tight">{liveStreak}X</div>
                  </div>
                )}
              </div>

              <div className="col-span-12 sm:col-span-4 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-slate-400">MISSION CLOCK</span>
                  <span className={liveTimeLeft <= 8 ? 'text-rose-400 animate-pulse' : 'text-amber-300'}>
                    00:{String(liveTimeLeft).padStart(2, '0')}
                  </span>
                </div>
                <div className="h-2.5 bg-[#141b24] border border-slate-700 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      liveTimeLeft <= 8 ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Tactical Monitor Display */}
            <div className="relative border border-slate-700 bg-black touch-none select-none overflow-hidden">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="w-full h-auto block cursor-crosshair"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] px-1">
              <span className="text-slate-300">{activeMeta.controlsDesktop}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openBriefing(activeMode)}
                  className="px-2.5 py-1 bg-[#141b24] hover:bg-[#1e2836] border border-slate-700 text-slate-300 font-bold uppercase cursor-pointer"
                >
                  BRIEFING
                </button>
                <button
                  type="button"
                  onClick={() => deployMission(activeMode)}
                  className="px-2.5 py-1 bg-[#141b24] hover:bg-[#1e2836] border border-amber-400/50 text-amber-300 font-bold uppercase cursor-pointer"
                >
                  ↻ REDEPLOY
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SCREEN 4: AFTER-ACTION REPORT (MISSION DEBRIEF)                   */}
        {/* ================================================================= */}
        {screen === 'result' && (
          <div className="p-6 space-y-5 text-center">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-emerald-400">
                AFTER-ACTION REPORT // {activeMeta.opCode} COMPLETE
              </div>
              <div className="flex items-center justify-center gap-2 text-2xl sm:text-3xl pt-1">
                {[1, 2, 3].map((s) => (
                  <span
                    key={s}
                    className={s <= rankInfo.stars ? 'text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.7)]' : 'text-slate-700'}
                  >
                    ★
                  </span>
                ))}
              </div>
              <div className="text-5xl sm:text-6xl font-black text-white font-mono tracking-tight">{finalScore}</div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#141b24] border border-amber-400/50 font-mono text-xs font-bold text-amber-300">
                <span>{rankInfo.code}</span>
                <span className="text-slate-600">|</span>
                <span className="text-emerald-300">{rankInfo.title}</span>
              </div>
            </div>

            {finalScore > 0 && !scoreSubmitted ? (
              <form
                onSubmit={handleSubmitLeaderboard}
                className="max-w-md mx-auto p-4 bg-[#0c1016] border border-slate-800 space-y-2.5 text-left"
              >
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400">
                  LOG OPERATOR SCORE TO COMBAT LEADERBOARD
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Callsign / Name *"
                    className="px-3 py-2 bg-[#141b24] border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={playerCompany}
                    onChange={(e) => setPlayerCompany(e.target.value)}
                    placeholder="Company / Unit (Optional)"
                    className="px-3 py-2 bg-[#141b24] border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                {submitError && <div className="text-[11px] font-mono text-rose-400">{submitError}</div>}
                <button
                  type="submit"
                  disabled={submittingScore}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-mono text-xs font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                >
                  {submittingScore ? 'TRANSMITTING...' : 'LOG SCORE'}
                </button>
              </form>
            ) : scoreSubmitted ? (
              <div className="max-w-md mx-auto px-4 py-2.5 bg-emerald-950/60 border border-emerald-500/50 font-mono text-emerald-300 text-xs font-bold">
                ✓ SCORE LOGGED TO COMBAT LEADERBOARD
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold uppercase"
              >
                WHATSAPP CHALLENGE
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://polarisigl.com/')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-sky-700 hover:bg-sky-600 text-white font-bold uppercase"
              >
                LINKEDIN SHARE
              </a>
              <button
                type="button"
                onClick={handleCopyShare}
                className="px-3.5 py-2 bg-[#141b24] hover:bg-[#1e2836] border border-slate-700 text-amber-300 font-bold uppercase cursor-pointer"
              >
                {copiedShare ? '✓ COPIED' : 'COPY REPORT'}
              </button>
            </div>

            <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-center gap-3 font-mono text-xs">
              <button
                type="button"
                onClick={() => deployMission(activeMode)}
                className="px-6 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black uppercase tracking-widest cursor-pointer"
              >
                REDEPLOY &rsaquo;
              </button>
              <button
                type="button"
                onClick={() => setScreen('hub')}
                className="px-5 py-2.5 bg-[#151c26] hover:bg-[#1e2836] border border-slate-700 text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                MISSION LOBBY
              </button>
              <a
                href={activeMeta.serviceUrl}
                className="px-4 py-2.5 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 font-bold uppercase"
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
