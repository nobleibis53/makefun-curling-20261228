// Aurora Curling - game loop and scene wiring: boots the canvas, owns the
// match state, drives the physics clock, hands the browser's input to the
// match rules, lets the AI deliver on its turn, and stages the demo poses
// used for the entry screenshots (?shot=start|play|end|aurora).

import { MATCH, PHYSICS, SCENES, WEIGHT_PRESETS } from './config.js';
import { Match, newStone } from './match.js';
import { stepStones } from './physics.js';
import { InputController } from './input.js';
import { planShot } from './ai.js';
import * as sfx from './sound.js';
import { draw, weightLabel } from './render.js';

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 800;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const state = {
  scene: SCENES.title,
  match: new Match('1p'), // stand-in so the scoreboard renders on the title screen
  stones: [],
  pendingStone: null,
  movingStone: null,
  sweeping: false,
  aim: null,
  rotation: 1,
  lockPower: null,
  lockLabel: null,
  humanTeam: 0,
  hoverStone: null,
  mode: '1p',
  rotationButtons: [
    { label: '⟲ out-turn', rot: -1, x: 30, y: 726, w: 128, h: 40 },
    { label: 'in-turn ⟳', rot: 1, x: 168, y: 726, w: 128, h: 40 },
  ],
  titleButtons: [
    { label: '1 Player · vs AI', mode: '1p', x: 440, y: 440, w: 200, h: 56 },
    { label: '2 Players · hotseat', mode: '2p', x: 440, y: 512, w: 200, h: 56 },
  ],
  playAgainButton: { x: 540, y: 420, w: 200, h: 48 },
  aiDelayUntil: 0,
};

function startMatch(mode) {
  sfx.unlockAudio();
  state.mode = mode;
  state.match = new Match(mode);
  state.stones = state.match.stones;
  state.humanTeam = 0;
  state.rotation = 1;
  state.pendingStone = state.match.beginThrow();
  state.aim = null;
  state.scene = state.match.scene;
  say('Frost throws first - drag the stone back to deliver');
}

function say(text) {
  state.match.say(text, 2600);
  status.textContent = text;
}

function beginAiming() {
  state.pendingStone = state.match.beginThrow();
  state.aim = null;
  state.scene = state.match.scene;
  if (state.match.mode === '1p' && state.match.currentTeam === 1) {
    state.aiDelayUntil = performance.now() + 900;
  } else {
    say(`${state.match.teamName(state.match.currentTeam)} to throw`);
  }
}

function launch({ pullPx, dirX, dirY }) {
  const m = state.match;
  if (m.scene !== SCENES.aiming) return;
  const power = state.lockPower ?? Math.min(1, pullPx / 230);
  const speed = 1.6 + power * (PHYSICS.maxSpeed - 1.6);
  deliver(state.pendingStone, dirX, dirY, speed, state.rotation);
}

// A stone leaves the hack: it joins the sheet and the slider phase begins.
function deliver(stone, dirX, dirY, speed, rotation) {
  const m = state.match;
  stone.vx = dirX * speed;
  stone.vy = dirY * speed;
  stone.rotation = rotation;
  m.stones.push(stone);
  m.deliveredStone = stone; // named for the free-guard-zone ruling
  m.scene = SCENES.sliding;
  state.scene = SCENES.sliding;
  state.movingStone = stone;
  state.pendingStone = null;
  state.aim = null;
  sfx.release();
  say(weightLabel(Math.min(1, (speed - 1.6) / (PHYSICS.maxSpeed - 1.6))));
}

function aiTurn(now) {
  if (state.aiDelayUntil === 0 || now < state.aiDelayUntil) return;
  state.aiDelayUntil = 0;
  const m = state.match;
  const t = m.currentTeam;
  const shot = planShot(m.stones.filter((s) => !s.removed), t, null, {
    leading: m.totals[t] > m.totals[1 - t],
    throwIndex: m.thrown[0] + m.thrown[1],
  });
  deliver(state.pendingStone, shot.vx / Math.hypot(shot.vx, shot.vy), shot.vy / Math.hypot(shot.vx, shot.vy),
    Math.hypot(shot.vx, shot.vy), shot.rotation);
  state.movingStone.aiSweep = shot.intent !== 'draw';
}

function finishShot() {
  const m = state.match;
  sfx.setBroom(false);
  state.sweeping = false;
  state.movingStone = null;
  m.settleShot();
  state.scene = m.scene;
  if (m.scene === SCENES.aiming) {
    beginAiming();
  } else if (m.scene === SCENES.endBreak) {
    sfx.chime();
  } else if (m.scene === SCENES.final) {
    sfx.chime();
  }
}

// ---- input wiring -----------------------------------------------------------

const input = new InputController(canvas, {
  onClick: (x, y) => {
    const now = performance.now();
    if (state.scene === SCENES.title) {
      for (const b of state.titleButtons) {
        if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) {
          sfx.button();
          startMatch(b.mode);
          return true;
        }
      }
    }
    if (state.scene === SCENES.final && x > state.playAgainButton.x && x < state.playAgainButton.x + state.playAgainButton.w
      && y > state.playAgainButton.y && y < state.playAgainButton.y + state.playAgainButton.h) {
      sfx.button();
      state.scene = SCENES.title;
      return true;
    }
    for (const b of state.rotationButtons) {
      if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) {
        state.rotation = b.rot;
        sfx.button();
        return true;
      }
    }
    return false;
  },
  canAim: () => state.scene === SCENES.aiming
    && state.match.currentTeam === state.humanTeam,
  stoneScreenPos: () => ({ x: state.pendingStone.x * 52, y: 400 + state.pendingStone.y * 52 }),
  onLaunch: launch,
  onAim: (aim) => { state.aim = aim; },
  onRotation: (rot) => { state.rotation = rot; },
  onPowerPreset: (i) => {
    if (state.scene !== SCENES.aiming) return;
    if (i < 0 || !WEIGHT_PRESETS[i]) { state.lockPower = null; state.lockLabel = null; return; }
    state.lockPower = WEIGHT_PRESETS[i].power;
    state.lockLabel = WEIGHT_PRESETS[i].label;
    sfx.button();
  },
  canSweep: () => state.scene === SCENES.sliding && state.movingStone
    && (state.match.mode === '2p' || state.movingStone.team === state.humanTeam),
  onSweep: (on) => {
    state.sweeping = on;
    sfx.setBroom(on);
    if (state.movingStone) state.movingStone.sweeping = on;
  },
  onHover: (p) => {
    state.hoverStone = state.stones.find((s) => !s.removed
      && Math.hypot(s.x * 52 - p.x, 400 + s.y * 52 - p.y) < 14) || null;
  },
});

// ---- main loop ---------------------------------------------------------------

function tick(now) {
  const dt = Math.min(0.05, (now - (tick.last || now)) / 1000);
  tick.last = now;
  const m = state.match;

  if (m) {
    if (m.scene === SCENES.endBreak && now > m.endBreakUntil) {
      m.startNextEnd();
      state.stones = m.stones;
      state.scene = m.scene;
      beginAiming();
    }
    if (m.scene === SCENES.sliding) {
      const sweeper = state.sweeping ? state.movingStone
        : (state.movingStone && state.movingStone.aiSweep && now < (tick.sweepUntil || 0)) ? state.movingStone : null;
      const wasMoving = stepStones(m.stones, sweeper, dt);
      for (const s of m.stones) {
        if (s.clack > 0) { sfx.clack(s.clack); s.clack = 0; }
      }
      if (!wasMoving) finishShot();
    } else if (m.scene === SCENES.aiming && m.mode === '1p' && m.currentTeam === 1) {
      aiTurn(now);
    }
  }

  draw(ctx, state, now);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
state.match.scene = SCENES.title;

// ---- screenshot staging (?shot=...) -------------------------------------------
// Deterministic poses for the entry screenshots: real renders of the running
// game with a staged board, exactly as a player would see it.

function stage(shot) {
  startMatch('1p');
  const m = state.match;
  m.endBreakUntil = 0;
  if (shot === 'start') {
    // Cover pose: a contested house, both colours around the button, the
    // hammer in play and a draw-weight aim line running the sheet.
    m.end = 1;
    m.hammer = 0;
    m.scores[0] = [0, 2];
    m.totals[0] = 0; m.totals[1] = 2;
    m.thrown = [3, 2];
    m.stones.push(newStone(1, 21.05, -0.12), newStone(0, 20.45, 0.42), newStone(0, 21.55, 0.5),
      newStone(1, 19.85, 0.78), newStone(1, 18.55, -0.55), newStone(0, 22.05, -0.85));
    for (const s of m.stones) {
      const bend = s.team ? 1 : -1;
      for (let i = 0; i < 34; i++) {
        s.trail.push({
          x: Math.max(7, s.x - 0.05 * i),
          y: s.y + (i > 22 ? (i - 22) * 0.012 * bend : 0) + Math.sin(i * 0.4) * 0.004,
          swept: false,
        });
      }
    }
    state.pendingStone = m.beginThrow();
    state.aim = { dirX: 0.985, dirY: -0.085, power: 0.74 };
    m.message = ''; m.messageUntil = 0;
  } else if (shot === 'play') {
    m.end = 1;
    m.scores[0] = [1, 0];
    m.totals[0] = 1;
    m.thrown = [2, 2];
    m.stones.push(newStone(0, 20.8, -0.2), newStone(1, 21.3, 0.35), newStone(1, 20.2, 0.9),
      newStone(0, 19.4, -0.9), newStone(1, 18.7, -0.45));
    state.pendingStone = m.beginThrow();
    deliver(state.pendingStone, 0.999, -0.04, 7.6, -1);
    state.sweeping = true;
    if (state.movingStone) state.movingStone.sweeping = true;
    m.trailsSeeded = false;
    // Seed brush trails for the staged stones.
    for (const s of m.stones) {
      for (let i = 0; i < 40; i++) s.trail.push({ x: Math.max(7, s.x - 0.045 * i), y: s.y + (i > 26 ? (i - 26) * 0.008 * (s.team ? 1 : -1) : 0), swept: false });
    }
  } else if (shot === 'end') {
    m.end = 2;
    m.scores[0] = [1, 0]; m.scores[1] = [0, 2];
    m.totals[0] = 1; m.totals[1] = 2;
    m.thrown = [5, 4];
    m.stones.push(newStone(0, 20.7, 0.15), newStone(1, 21.4, -0.4), newStone(0, 20.1, 0.8),
      newStone(1, 19.6, 0.5), newStone(1, 21.0, 1.1), newStone(0, 22.0, -0.9));
    for (const s of m.stones) {
      for (let i = 0; i < 20; i++) s.trail.push({ x: Math.max(7, s.x - 0.08 * i), y: s.y, swept: false });
    }
    m.closeEnd();
    m.endBreakUntil = performance.now() + 2600;
    state.scene = m.scene;
    m.message = ''; m.messageUntil = 0;
  } else if (shot === 'aurora') {
    m.end = 3;
    m.scores[0] = [1, 0]; m.scores[1] = [0, 2]; m.scores[2] = [2, 0];
    m.totals[0] = 3; m.totals[1] = 2;
    m.thrown = [5, 5];
    m.stones.push(newStone(0, 20.9, 0.1), newStone(1, 21.2, -0.55), newStone(0, 19.9, 0.75));
    for (const s of m.stones) {
      for (let i = 0; i < 40; i++) s.trail.push({ x: Math.max(7, s.x - 0.05 * i), y: s.y + (i > 28 ? (i - 28) * 0.01 * (s.team ? 1 : -1) : 0), swept: false });
    }
    m.closeEnd();
    state.scene = m.scene;
    m.message = ''; m.messageUntil = 0;
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stage(shot);
