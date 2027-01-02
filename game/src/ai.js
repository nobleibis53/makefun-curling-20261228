// Aurora Curling - the Frost/Ember rival skip.
// A simulation-search AI running a two-ply minimax: it draws up candidate
// shots (draws, guards, take-outs with either handle), plays each one out on
// a private copy of the board, then asks what the best reply to that board
// would be and keeps the shot whose net position survives the answer. A
// human-sized wobble is applied after the search, so it is good without
// being inhuman.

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

// Play a candidate out on a private copy of the whole board.
function simulateBoard(liveStones, candidate) {
  const stones = liveStones.map((s) => ({ ...s, trail: [], lastHitAt: 0, clack: 0 }));
  const delivered = newStone(candidate.team, HACK_X, 0, candidate.rotation);
  const len = Math.hypot(candidate.dirX, candidate.dirY);
  delivered.vx = (candidate.dirX / len) * candidate.speed;
  delivered.vy = (candidate.dirY / len) * candidate.speed;
  stones.push(delivered);
  let it = 0;
  while (stepStones(stones, null, 1 / 60) && it++ < 60 * 16) { /* advance */ }
  return stones;
}

// How good is this resulting board for `team`? Holding shot stone close to the
// button is worth a lot; each extra counter of ours in the house adds a share.
function boardValue(board, team, sit) {
  const ranked = board
    .filter((s) => !s.removed && isInHouse(s))
    .map((s) => ({ team: s.team, d: Math.hypot(s.x - TEE_X, s.y) }))
    .sort((a, b) => a.d - b.d);
  if (ranked.length === 0) {
    // A blank end keeps the hammer - mildly good when protecting a lead.
    return sit.leading ? 0.4 : -0.2;
  }
  const shot = ranked[0];
  let v = shot.team === team ? 3 - Math.min(2.5, shot.d) : -(3 - Math.min(2.5, shot.d));
  const mine = ranked.filter((r) => r.team === team).length;
  v += 0.4 * (mine - (ranked.length - mine));
  return v;
}

// One minimax ply down: the best value the opponent can reach from this board.
function opponentBestValue(board, oppTeam, sit) {
  const oppSit = { ...sit, leading: !sit.leading };
  const oppCandidates = buildCandidates(board.filter((s) => !s.removed), oppTeam, oppSit);
  let best = -Infinity;
  for (const c of oppCandidates) {
    const after = simulateBoard(board, c);
    const v = boardValue(after, oppTeam, oppSit);
    if (v > best) best = v;
  }
  return best === -Infinity ? 0 : best;
}

// Build the candidate pool for this situation, each with a solved delivery.
function buildCandidates(live, team, sit) {
  const opp = 1 - team;
  const oppInHouse = live.filter((s) => s.team === opp && isInHouse(s))
    .sort((a, b) => Math.hypot(a.x - TEE_X, a.y) - Math.hypot(b.x - TEE_X, b.y));
  const ownInHouse = live.filter((s) => s.team === team && isInHouse(s));
  const enemy = oppInHouse[0];
  const ownBest = ownInHouse[0];
  const ownDist = ownBest ? Math.hypot(ownBest.x - TEE_X, ownBest.y) : 99;
  const enemyDist = enemy ? Math.hypot(enemy.x - TEE_X, enemy.y) : 99;

  const candidates = [];
  const push = (intent, target, speed, rotation) => {
    const { aimY } = solveLine(team, target.x, target.y, speed, rotation);
    const dx = target.x - HACK_X, dy = aimY - 0;
    const len = Math.hypot(dx, dy);
    candidates.push({ intent, team, speed, rotation, dirX: dx / len, dirY: dy / len });
  };

  // 1. Draw the button - always on the menu.
  push('draw', { x: TEE_X, y: TEE_Y }, weightFor(Math.hypot(TEE_X - HACK_X, TEE_Y), 0.35), 1);
  push('draw', { x: TEE_X, y: TEE_Y }, weightFor(Math.hypot(TEE_X - HACK_X, TEE_Y), 0.35), -1);

  // 2. Guard in front of our shot stone when we hold the house edge.
  const holdingShot = ownBest && ownDist < enemyDist && ownDist < 1.3;
  if (holdingShot && live.length >= 2) {
    push('guard',
      { x: TEE_X - 2.6 + (Math.random() - 0.5) * 0.5, y: ownBest.y * 0.4 + (Math.random() - 0.5) * 0.3 },
      weightFor(Math.hypot(TEE_X - 2.6 - HACK_X, 0), 0), ownBest.y >= 0 ? -1 : 1);
  }

  // 3. Take out the opponent's counters - the closest one from both handles,
  //    the second closest with the natural handle.
  oppInHouse.slice(0, 2).forEach((stone, i) => {
    const speed = weightFor(Math.hypot(stone.x - HACK_X, stone.y), 2.2); // arrive with momentum
    if (i === 0) {
      push('takeout', { x: stone.x, y: stone.y }, speed, 1);
      push('takeout', { x: stone.x, y: stone.y }, speed, -1);
    } else {
      push('takeout', { x: stone.x, y: stone.y }, speed, stone.y >= TEE_Y ? 1 : -1);
    }
  });

  return candidates;
}

export function planShot(stones, team, rotationPref, sit = {}) {
  const live = stones.filter((s) => !s.removed);
  const candidates = buildCandidates(live, team, sit);

  // Search: play every candidate on a private board, then subtract the best
  // answer the opponent has. Guards pay their way at this depth: a shot stone
  // shielded from the reply is worth more than a naked draw on the button.
  let best = null;
  let bestValue = -Infinity;
  for (const c of candidates) {
    const board = simulateBoard(live, c);
    const v = boardValue(board, team, sit)
      - 0.9 * opponentBestValue(board, 1 - team, sit)
      + Math.random() * 0.15; // tiny tiebreak noise
    if (v > bestValue) { bestValue = v; best = c; }
  }

  // Human wobble: the line drifts a few centimetres, the weight a shade.
  const wobble = (Math.random() - 0.5) * 0.14;
  const weight = 1 + (Math.random() - 0.5) * 0.05;
  const v = best.speed * weight;
  return {
    vx: best.dirX * v,
    vy: best.dirY * v + wobble * 0.12,
    rotation: rotationPref || best.rotation,
    intent: best.intent,
    speed: best.speed,
  };
}
