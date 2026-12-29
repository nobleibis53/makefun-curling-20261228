// Aurora Curling - stone motion: friction, curl, sweeping influence, stone-on-stone
// contact and snowbank walls. One step function advances every moving stone.

import { PHYSICS, STONE, WORLD } from './config.js';

const dtMax = 1 / 120;

// A stone's rotation is +1 (counter-clockwise handle) or -1 (clockwise).
// Counter-clockwise stones drift right of their travel late in the run,
// clockwise ones drift left, matching how real stones curl.

export function stepStones(stones, sweepingStone, dtRaw) {
  let anyMoving = false;
  // Sub-step so a full-hack stone never tunnels through a resting one.
  const fastest = stones.reduce((m, s) => Math.max(m, Math.hypot(s.vx, s.vy)), 0);
  const effDt = Math.min(dtRaw, 0.12); // tolerate slow frames without dead time
  const steps = Math.min(24, Math.max(1, Math.ceil((fastest * effDt) / (STONE.radiusM * 0.8))));
  const dt = effDt / steps;
  for (let i = 0; i < steps; i++) {
    for (const s of stones) {
      if (s.removed) continue;
      const speed = Math.hypot(s.vx, s.vy);
      if (speed <= 0) continue;
      anyMoving = true;

      const swept = sweepingStone === s;
      const decel = swept ? PHYSICS.decelSwept : PHYSICS.decelBase;
      const slowFactor = 1 + PHYSICS.curlSlowBoost * Math.max(0, 1 - speed / 3.5);
      const curlA = PHYSICS.curlBase * slowFactor * (swept ? PHYSICS.curlSweptFactor : 1) * s.rotation;

      // Unit travel direction; curl pushes perpendicular to it.
      const ux = s.vx / speed, uy = s.vy / speed;
      const newSpeed = Math.max(0, speed - decel * dt);
      s.vx = ux * newSpeed - uy * curlA * dt;
      s.vy = uy * newSpeed + ux * curlA * dt;

      s.x += s.vx * dt;
      s.y += s.vy * dt;

      s.trail.push({ x: s.x, y: s.y, swept });
      if (s.trail.length > 900) s.trail.shift();

      // Fully past the back line at any point: off the sheet, as in real play.
      if (s.x - STONE.radiusM > WORLD.backlineX) s.removed = true;

      if (s.removed) {
        s.vx = 0; s.vy = 0;
      } else if (newSpeed <= PHYSICS.restSpeed) {
        s.vx = 0; s.vy = 0;
        settleStone(s);
      } else {
        collideWalls(s);
        collideStones(s, stones);
      }
    }
  }
  return anyMoving;
}

// A stone that stops out of bounds (short of the hog line, past the back line,
// or off the side) is lifted off the sheet.
function settleStone(s) {
  if (s.x < WORLD.hoglineX || s.x > WORLD.backlineX || Math.abs(s.y) > WORLD.halfWidth - STONE.radiusM) {
    s.removed = true;
  }
}

function collideWalls(s) {
  if (s.x > WORLD.backboardX - STONE.radiusM) {
    s.x = WORLD.backboardX - STONE.radiusM;
    s.vx = -s.vx * PHYSICS.bumperRestitution;
    s.vy *= 0.9;
  }
  const lim = WORLD.halfWidth - STONE.radiusM;
  if (Math.abs(s.y) > lim) {
    s.y = Math.sign(s.y) * lim;
    s.vy = -s.vy * PHYSICS.bumperRestitution;
    s.vx *= 0.9;
  }
}

// Equal-mass granite contact: split the relative speed along the line of
// centres between the two stones, with a small energy loss.
function collideStones(s, stones) {
  for (const o of stones) {
    if (o === s || o.removed) continue;
    const dx = o.x - s.x, dy = o.y - s.y;
    const dist = Math.hypot(dx, dy);
    const minDist = STONE.radiusM * 2;
    if (dist >= minDist || dist === 0) continue;

    const nx = dx / dist, ny = dy / dist;
    const overlap = minDist - dist;
    s.x -= nx * overlap / 2; s.y -= ny * overlap / 2;
    o.x += nx * overlap / 2; o.y += ny * overlap / 2;

    const rel = (s.vx - o.vx) * nx + (s.vy - o.vy) * ny;
    if (rel <= 0) continue;
    const j = rel * (1 + PHYSICS.stoneRestitution) / 2;
    s.vx -= j * nx; s.vy -= j * ny;
    o.vx += j * nx; o.vy += j * ny;
    s.lastHitAt = performance.now();
    o.lastHitAt = performance.now();
    s.clack = Math.max(s.clack || 0, 0.25 + Math.min(1, rel / 4));
    o.clack = s.clack;
  }
}

// Measuring rule: a stone counts in the house when its centre sits within the
// twelve-foot circle (its body may hang over the edge, as in real play).
export function stoneDistanceToTee(s) {
  return Math.hypot(s.x - WORLD.teeX, s.y);
}
