// Aurora Curling - end scoring and the hammer rule.
// A stone is in the house when its centre is inside the twelve-foot circle.
// The team owning the closest stone scores one point per stone of theirs
// nearer the button than the opponent's closest stone.

import { HOUSE, STONE } from './config.js';

export function isInHouse(s) {
  if (s.removed) return false;
  return Math.hypot(s.x - HOUSE.cx, s.y - HOUSE.cy) < HOUSE.twelveFoot + STONE.radiusM * 0.5;
}

// Returns { team, count } - team index 0 (Frost) or 1 (Ember), count of points.
// team -1 means a blank end.
export function scoreEnd(stones) {
  const inHouse = stones.filter(isInHouse);
  if (inHouse.length === 0) return { team: -1, count: 0 };
  const ranked = inHouse
    .map((s) => ({ team: s.team, d: Math.hypot(s.x - HOUSE.cx, s.y - HOUSE.cy) }))
    .sort((a, b) => a.d - b.d);
  const best = ranked[0];
  const oppBest = ranked.find((r) => r.team !== best.team);
  let count = 0;
  for (const r of ranked) {
    if (r.team !== best.team) break;
    if (oppBest === undefined || r.d < oppBest.d) count++;
  }
  return { team: best.team, count };
}

// The hammer goes to the team that did not score; a blank end keeps it where it was.
export function nextHammer(scored, prevHammer) {
  if (scored.team < 0) return prevHammer;
  return scored.team === 0 ? 1 : 0;
}
