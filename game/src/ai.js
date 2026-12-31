// Aurora Curling - the Frost/Ember rival skip.
// The AI plans every shot with a private forward simulation of the real
// physics: it walks the delivery back until the simulated stone stops on the
// target, then adds a human-sized wobble to the line and the weight.

import { PHYSICS, STONE } from './config.js';
import { stepStones } from './physics.js';
import { isInHouse } from './scoring.js';
import { newStone } from './match.js';

const TEE_X = 21.0, TEE_Y = 0;
const HACK_X = 0.3;

// Weight to reach a distance: v^2 = 2·a·d, plus a margin of intent.
function weightFor(distM, extraM) {
  return Math.sqrt(2 * PHYSICS.decelBase * (distM + extraM));
}

// Where does a stone launched like this come to rest?
function simulateRest(team, x, y, vx, vy, rotation) {
  const s = newStone(team, x, y, rotation);
  s.vx = vx; s.vy = vy;
  const stones = [s];
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 14 && stepStones(stones, null, dt); i++) { /* advance */ }
  return { x: s.x, y: s.y, removed: s.removed };
}

// Deliver at `speed` along the line from the hack through (aimX, aimY),
// reporting where the stone stops. Direction is rotated `rotation`.
function deliverAndRest(team, aimX, aimY, speed, rotation) {
  const dx = aimX - HACK_X, dy = aimY - 0;
  const len = Math.hypot(dx, dy);
  const s = newStone(team, HACK_X, 0, rotation);
  s.vx = (dx / len) * speed; s.vy = (dy / len) * speed;
  const stones = [s];
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 14 && stepStones(stones, null, dt); i++) { /* advance */ }
  return s;
}

// Solve the line: adjust the aim point so the stone's curl lands it on targetY.
function solveLine(team, targetX, targetY, speed, rotation) {
  let aimY = targetY;
  let rest = null;
  for (let i = 0; i < 4; i++) {
    rest = deliverAndRest(team, targetX, aimY, speed, rotation);
    if (rest.removed) break;
    aimY += (targetY - rest.y) * 0.9;
  }
  return { aimY, rest };
}

export function planShot(stones, team, rotationPref, sit = {}) {
  const opp = 1 - team;
  const live = stones.filter((s) => !s.removed);
  const oppInHouse = live.filter((s) => s.team === opp && isInHouse(s))
    .sort((a, b) => Math.hypot(a.x - TEE_X, a.y) - Math.hypot(b.x - TEE_X, b.y));
  const ownInHouse = live.filter((s) => s.team === team && isInHouse(s));

  let target, speed, intent;
  const enemy = oppInHouse[0];
  const ownBest = ownInHouse[0];

  // Take out the opponent's counter when it beats ours or sits on the button.
  if (enemy) {
    const ed = Math.hypot(enemy.x - TEE_X, enemy.y);
    const od = ownBest ? Math.hypot(ownBest.x - TEE_X, ownBest.y) : 99;
    if (ed < od || ed < 0.5) {
      target = { x: enemy.x, y: enemy.y };
      speed = weightFor(Math.hypot(enemy.x - HACK_X, enemy.y), 2.2); // arrive with momentum
      intent = 'takeout';
    }
  }
  if (!target) {
    const ownDist = ownBest ? Math.hypot(ownBest.x - TEE_X, ownBest.y) : 99;
    const enemyDist = enemy ? Math.hypot(enemy.x - TEE_X, enemy.y) : 99;
    // Holding shot stone: tuck a guard between it and the incoming stones,
    // keener to protect a lead late in the match than to guard a tie.
    const holdingShot = ownBest && ownDist < enemyDist && ownDist < 1.3;
    const protectRate = sit.leading ? 0.8 : 0.45;
    if (holdingShot && live.length >= 2 && Math.random() < protectRate) {
      target = {
        x: TEE_X - 2.6 + (Math.random() - 0.5) * 0.5,
        y: ownBest.y * 0.4 + (Math.random() - 0.5) * 0.3,
      };
      speed = weightFor(Math.hypot(target.x - HACK_X, target.y), 0);
      intent = 'guard';
    } else {
      target = { x: TEE_X, y: TEE_Y };
      speed = weightFor(Math.hypot(target.x - HACK_X, target.y), 0.35);
      intent = 'draw';
    }
  }

  const rotation = rotationPref || (target.y >= TEE_Y ? 1 : -1);
  const { aimY } = solveLine(team, target.x, target.y, speed, rotation);

  // Human wobble: the line drifts a few centimetres, the weight a shade.
  const wobble = (Math.random() - 0.5) * 0.14;
  const weight = 1 + (Math.random() - 0.5) * 0.05;
  const dx = target.x - HACK_X, dy = aimY - 0;
  const len = Math.hypot(dx, dy);
  const v = speed * weight;
  return {
    vx: (dx / len) * v,
    vy: (dy / len) * v + wobble * 0.12,
    rotation,
    intent,
    speed,
  };
}
