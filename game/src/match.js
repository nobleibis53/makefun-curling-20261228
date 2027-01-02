// Aurora Curling - match flow: ends, hammer, throw order, stones in play.
// A match is `endsTotal` ends; each team delivers `stonesPerEnd` stones,
// alternating, with the non-hammer team throwing first and the hammer team
// throwing the last stone of the end.

import { MATCH, SCENES } from './config.js';
import { scoreEnd, nextHammer, isInHouse } from './scoring.js';
import { WORLD } from './config.js';

export function newStone(team, x, y, rotation = 1) {
  return {
    team, x, y, vx: 0, vy: 0, rotation,
    removed: false, trail: [], sweeping: false,
    lastHitAt: 0, clack: 0,
  };
}

export class Match {
  constructor(mode) {
    this.mode = mode; // '1p' (Frost = human) or '2p'
    this.scores = Array(MATCH.endsTotal).fill(null);
    this.totals = [0, 0];
    this.end = 0;
    this.hammer = 1; // Ember throws last in the opening end
    this.stones = [];
    this.thrown = [0, 0]; // stones delivered this end per team
    this.scene = SCENES.aiming;
    this.currentTeam = 0; // non-hammer team opens
    this.message = '';
    this.messageUntil = 0;
    this.endBreakUntil = 0;
    this.lastScore = null;
  }

  teamName(t) { return MATCH.teamNames[t]; }

  stonesLeft(team) {
    return MATCH.stonesPerEnd - this.thrown[team];
  }

  // The team to deliver the next stone, or -1 when the end is complete.
  // Strict alternation opening with the non-hammer team: the hammer team
  // therefore always delivers the last stone of the end.
  nextTeam() {
    const t0 = this.thrown[0], t1 = this.thrown[1];
    if (t0 >= MATCH.stonesPerEnd && t1 >= MATCH.stonesPerEnd) return -1;
    if (t0 >= MATCH.stonesPerEnd) return 1;
    if (t1 >= MATCH.stonesPerEnd) return 0;
    const nonHammer = this.hammer === 0 ? 1 : 0;
    return (t0 + t1) % 2 === 0 ? nonHammer : 1 - nonHammer;
  }

  beginThrow() {
    this.currentTeam = this.nextTeam();
    this.scene = SCENES.aiming;
    // Five-rock free guard zone: snapshot the guards before the delivery so
    // an early take-out that clears one can be undone by the ruling.
    this.fgzSnapshot = this.stones
      .filter((s) => !s.removed && !isInHouse(s) && s.x > WORLD.hoglineX && s.x <= WORLD.teeX)
      .map((s) => ({ stone: s, x: s.x, y: s.y }));
    const stone = newStone(this.currentTeam, 0.3, 0);
    this.pendingStone = stone;
    return stone;
  }

  // Called when a delivered stone has come to rest (and any it moved too).
  settleShot() {
    this.thrown[this.currentTeam]++;
    this.stones = this.stones.filter((s) => !s.removed);
    this.enforceFreeGuardZone();
    const next = this.nextTeam();
    if (next === -1) this.closeEnd();
    else this.scene = SCENES.aiming;
  }

  // Five-rock rule: inside the first five deliveries of an end, a stone may
  // not clear a guard from the free guard zone. If one did, the guard goes
  // back on its spot and the offending delivered stone is removed.
  enforceFreeGuardZone() {
    const delivery = this.thrown[0] + this.thrown[1];
    if (delivery > MATCH.stonesPerEnd || !this.fgzSnapshot) return;
    let violated = false;
    for (const snap of this.fgzSnapshot) {
      if (snap.stone.removed) {
        snap.stone.removed = false;
        snap.stone.x = snap.x;
        snap.stone.y = snap.y;
        snap.stone.vx = 0; snap.stone.vy = 0;
        snap.stone.trail = [];
        violated = true;
      }
    }
    if (violated && this.deliveredStone && !this.deliveredStone.removed) {
      this.deliveredStone.removed = true;
      this.stones = this.stones.filter((s) => !s.removed);
      this.say('free guard zone - guard restored, delivered stone out', 2400);
    }
  }

  closeEnd() {
    const scored = scoreEnd(this.stones);
    this.lastScore = scored;
    this.scores[this.end] = scored.team < 0 ? [0, 0] :
      scored.team === 0 ? [scored.count, 0] : [0, scored.count];
    if (scored.team >= 0) this.totals[scored.team] += scored.count;
    this.hammer = nextHammer(scored, this.hammer);
    this.end++;
    if (this.end >= MATCH.endsTotal) {
      this.scene = SCENES.final;
    } else {
      this.scene = SCENES.endBreak;
      this.endBreakUntil = performance.now() + 2600;
    }
  }

  startNextEnd() {
    this.stones = [];
    this.thrown = [0, 0];
    this.scene = SCENES.aiming;
  }

  say(text, ms = 1800) {
    this.message = text;
    this.messageUntil = performance.now() + ms;
  }
}
