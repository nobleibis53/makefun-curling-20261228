// Aurora Curling - all drawing: night sky and aurora, the ice sheet, house,
// stones, brush trails, scoreboard, aim HUD and scene banners. Pure canvas
// 2D, one draw call per frame from main.js.

import { HOUSE, MATCH, PIX, SCENES, STONE, WORLD } from './config.js';
import { isInHouse } from './scoring.js';

const S = PIX.scale;
const CX = PIX.sheetCentreY;
const PPM = (m) => m * S;
const WX = (x) => x * S;
const WY = (y) => CX + y * S;

const BAND_TOP = WY(-WORLD.halfWidth);
const BAND_BOT = WY(WORLD.halfWidth);

// Faint pebble texture, generated once so the ice never flickers.
const pebbles = [];
for (let i = 0; i < 260; i++) {
  pebbles.push({
    x: Math.random() * WORLD.backboardX,
    y: (Math.random() * 2 - 1) * WORLD.halfWidth,
    r: 0.5 + Math.random() * 1.4,
    a: 0.04 + Math.random() * 0.05,
  });
}
const stars = [];
for (let i = 0; i < 130; i++) {
  stars.push({ x: Math.random() * PIX.width, y: Math.random() * PIX.height, r: Math.random() * 1.4 + 0.3, tw: Math.random() * Math.PI * 2 });
}

let roundRectPath = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

export function draw(ctx, state, t) {
  drawSky(ctx, t);
  drawSheet(ctx);
  drawTrails(ctx, state.stones);
  drawHouse(ctx);
  drawSheetLines(ctx);
  drawStones(ctx, state.stones, state.hoverStone);
  if (state.scene === SCENES.aiming) drawAim(ctx, state);
  if (state.scene === SCENES.sliding) drawBroom(ctx, state);
  drawScoreboard(ctx, state.match);
  drawControlsHint(ctx, state);
  if (state.scene === SCENES.title) drawTitle(ctx, state, t);
  if (state.scene === SCENES.endBreak) drawEndBreak(ctx, state, t);
  if (state.scene === SCENES.final) drawFinal(ctx, state, t);
  if (state.match.message && performance.now() < state.match.messageUntil) drawMessage(ctx, state.match.message);
}

// ---- sky, aurora, rink surroundings -------------------------------------

function drawSky(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, PIX.height);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(0.45, '#101a38');
  sky.addColorStop(1, '#182344');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PIX.width, PIX.height);

  for (const s of stars) {
    ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 0.0012 + s.tw));
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // Aurora ribbons: three drifting sine bands behind the rink.
  const ribbons = [
    { y: 120, h: 90, c1: 'rgba(64,224,168,', c2: 'rgba(64,160,224,', spd: 0.00022, amp: 26 },
    { y: 200, h: 60, c1: 'rgba(150,110,230,', c2: 'rgba(80,200,200,', spd: 0.00034, amp: 18 },
    { y: 70, h: 46, c1: 'rgba(90,220,190,', c2: 'rgba(120,120,230,', spd: 0.00015, amp: 34 },
  ];
  for (const rb of ribbons) {
    ctx.beginPath();
    const off = t * rb.spd;
    for (let x = 0; x <= PIX.width; x += 16) {
      const y = rb.y + Math.sin(x * 0.006 + off * 60) * rb.amp + Math.sin(x * 0.017 + off * 100) * rb.amp * 0.3;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rb.c1 + '0.5)';
    ctx.lineWidth = rb.h;
    ctx.filter = 'blur(24px)';
    ctx.stroke();
    ctx.filter = 'none';
    ctx.strokeStyle = rb.c2 + '0.22)';
    ctx.lineWidth = rb.h * 0.4;
    ctx.stroke();
  }

  // Pine silhouettes along the bottom edge.
  ctx.fillStyle = '#0a1122';
  for (let x = -20; x < PIX.width + 40; x += 26) {
    const h = 34 + ((x * 7919) % 23);
    ctx.beginPath();
    ctx.moveTo(x, PIX.height);
    ctx.lineTo(x + 13, PIX.height - h);
    ctx.lineTo(x + 26, PIX.height);
    ctx.closePath();
    ctx.fill();
  }
}

// ---- the sheet -----------------------------------------------------------

function drawSheet(ctx) {
  const g = ctx.createLinearGradient(0, BAND_TOP, 0, BAND_BOT);
  g.addColorStop(0, '#eef4fa');
  g.addColorStop(0.5, '#e4edf6');
  g.addColorStop(1, '#eef4fa');
  ctx.fillStyle = g;
  ctx.fillRect(0, BAND_TOP - 26, PIX.width, BAND_BOT - BAND_TOP + 52);

  // Snowbank edging.
  ctx.fillStyle = '#f7fbff';
  ctx.fillRect(0, BAND_TOP - 26, PIX.width, 26);
  ctx.fillRect(0, BAND_BOT, PIX.width, 26);
  ctx.strokeStyle = 'rgba(140,170,200,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, BAND_TOP - 26, PIX.width, BAND_BOT - BAND_TOP + 52);

  // The sky pools on the ice: drifting aurora light, clipped to the sheet.
  drawAuroraReflection(ctx);

  // Pebbled ice.
  for (const p of pebbles) {
    ctx.globalAlpha = p.a;
    ctx.fillStyle = '#7fa4c8';
    ctx.beginPath();
    ctx.arc(WX(p.x), WY(p.y), p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Aurora colours wash across the ice in faint, slow bands - the rink sits
// under the northern lights and the sheet catches them. Kept light so the
// stones and rings stay readable.
function drawAuroraReflection(ctx) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, BAND_TOP - 26, PIX.width, BAND_BOT - BAND_TOP + 52);
  ctx.clip();
  const t = performance.now();
  const bands = [
    { y: CX - 50, h: 90, c: '64,224,168', spd: 0.00018, amp: 34 },
    { y: CX + 40, h: 64, c: '120,140,230', spd: 0.00026, amp: 44 },
    { y: CX + 6, h: 40, c: '90,210,200', spd: 0.00012, amp: 26 },
  ];
  for (const b of bands) {
    const off = t * b.spd;
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      for (let x = -20; x <= PIX.width + 20; x += 26) {
        const y = b.y + Math.sin(x * 0.008 + off * 60 + layer * 1.7) * b.amp
          + Math.sin(x * 0.019 + off * 90) * b.amp * 0.25;
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${b.c},${layer === 0 ? 0.10 : 0.05})`;
      ctx.lineWidth = b.h;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSheetLines(ctx) {
  // Back line, tee line, hog line, centre line.
  line(ctx, WX(WORLD.backlineX), '#c2d4e6', 2);
  line(ctx, WX(WORLD.teeX), 'rgba(196,80,58,0.55)', 2);
  line(ctx, WX(WORLD.hoglineX), 'rgba(60,90,130,0.45)', 4, [14, 10]);
  ctx.setLineDash([10, 12]);
  ctx.strokeStyle = 'rgba(120,150,185,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, CX);
  ctx.lineTo(WX(WORLD.backboardX), CX);
  ctx.stroke();
  ctx.setLineDash([]);
  // Hack.
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(WX(0.1) - 6, CX - 14, 10, 28);
}

function line(ctx, x, color, w, dash) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x, BAND_TOP - 26);
  ctx.lineTo(x, BAND_BOT + 26);
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

function drawHouse(ctx) {
  const cx = WX(HOUSE.cx), cy = WY(HOUSE.cy);
  const ringColors = ['#4a9ad8', '#eef4fa', '#d8543e', '#eef4fa'];
  ctx.save();
  ctx.shadowColor = 'rgba(60,110,160,0.35)';
  ctx.shadowBlur = 12;
  for (let i = HOUSE.ringsM.length - 1; i >= 0; i--) {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath();
    ctx.arc(cx, cy, PPM(HOUSE.ringsM[i]), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(40,70,100,0.35)';
  ctx.lineWidth = 1;
  for (const r of HOUSE.ringsM) {
    ctx.beginPath();
    ctx.arc(cx, cy, PPM(r), 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---- stones and trails ----------------------------------------------------

function drawTrails(ctx, stones) {
  for (const s of stones) {
    if (s.trail.length < 2) continue;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    let prevSwept = s.trail[0].swept;
    ctx.beginPath();
    for (let i = 0; i < s.trail.length; i++) {
      const p = s.trail[i];
      if (p.swept !== prevSwept) {
        strokeTrail(ctx, s.team, prevSwept);
        ctx.beginPath();
        ctx.moveTo(WX(p.x), WY(p.y));
        prevSwept = p.swept;
      } else if (i === 0) {
        ctx.moveTo(WX(p.x), WY(p.y));
      } else {
        ctx.lineTo(WX(p.x), WY(p.y));
      }
    }
    strokeTrail(ctx, s.team, prevSwept);
  }
}

function strokeTrail(ctx, team, swept) {
  ctx.strokeStyle = swept ? 'rgba(255,255,255,0.85)' : (team === 0 ? 'rgba(62,142,196,0.4)' : 'rgba(196,80,58,0.4)');
  ctx.lineWidth = swept ? 5 : 3;
  ctx.stroke();
}

function drawStones(ctx, stones, hoverStone) {
  for (const s of stones) {
    if (s.removed) continue;
    drawStone(ctx, s, s === hoverStone);
  }
}

function drawStone(ctx, s, hovered) {
  const x = WX(s.x), y = WY(s.y), r = PPM(STONE.radiusM);
  const c = MATCH.colors[MATCH.teamNames[s.team]];
  ctx.save();
  if (hovered) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 10; }
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.fillStyle = '#b9c4cf';
  ctx.fill();
  const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, r + 1.5);
  g.addColorStop(0, '#e8eef4');
  g.addColorStop(1, '#9aa8b5');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = c.body;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = c.light;
  ctx.fill();
  // Polished granite catches the rink lights: a small off-centre glint.
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.38, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  ctx.restore();
}

// ---- aiming and sweeping HUD ----------------------------------------------

function drawAim(ctx, state) {
  const stone = state.pendingStone;
  if (!stone || stone.team !== state.humanTeam) {
    drawRotationButtons(ctx, state);
    return;
  }
  const x = WX(stone.x), y = WY(stone.y);
  drawStone(ctx, stone, false);

  if (state.aim) {
    const { dirX, dirY, power } = state.aim;
    const len = 60 + power * 240;
    const ex = x + dirX * len, ey = y + dirY * len;
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = 'rgba(255,214,102,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    // Arrowhead at the stone: direction of travel.
    ctx.beginPath();
    ctx.moveTo(x + dirX * 16, y + dirY * 16);
    ctx.lineTo(x + dirX * 4 - dirY * 5, y + dirY * 4 + dirX * 5);
    ctx.lineTo(x + dirX * 4 + dirY * 5, y + dirY * 4 - dirX * 5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,214,102,0.95)';
    ctx.fill();
    drawPowerBar(ctx, state.lockPower ?? power, state.lockLabel);
  } else {
    ctx.fillStyle = 'rgba(30,45,70,0.8)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('drag back to aim · 1/2/3 lock the weight · arrows choose the handle', PIX.width / 2, PIX.height - 96);
  }
  drawRotationButtons(ctx, state);
}

function drawPowerBar(ctx, power, lockedLabel) {
  const w = 300, h = 16, x = PIX.width / 2 - w / 2, y = PIX.height - 64;
  ctx.fillStyle = 'rgba(20,30,50,0.7)';
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fill();
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#69d2b0');
  g.addColorStop(0.6, '#ffd666');
  g.addColorStop(1, '#e86a4a');
  ctx.fillStyle = g;
  roundRectPath(ctx, x + 2, y + 2, (w - 4) * power, h - 4, 6);
  ctx.fill();
  if (lockedLabel) {
    // A locked preset shows a bright frame so the player knows the bar is not live.
    ctx.strokeStyle = '#ffd666';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, x - 1, y - 1, w + 2, h + 2, 9);
    ctx.stroke();
  }
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(lockedLabel ? `${lockedLabel} · locked (0 to release)` : weightLabel(power), PIX.width / 2, y - 6);
}

export function weightLabel(power) {
  if (power < 0.3) return 'hit-less · gentle weight';
  if (power < 0.55) return 'guard weight';
  if (power < 0.82) return 'draw weight';
  return 'hack weight · heavy';
}

function drawRotationButtons(ctx, state) {
  const b = state.rotationButtons;
  for (const btn of b) {
    ctx.fillStyle = state.rotation === btn.rot ? 'rgba(255,214,102,0.92)' : 'rgba(20,30,50,0.72)';
    roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 10);
    ctx.fill();
    ctx.fillStyle = state.rotation === btn.rot ? '#14203a' : '#dfe8ff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawControlsHint(ctx, state) {
  if (state.scene !== SCENES.sliding) return;
  const sweeping = state.sweeping;
  ctx.fillStyle = sweeping ? 'rgba(255,214,102,0.95)' : 'rgba(30,45,70,0.8)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sweeping ? 'sweeping! hold to keep the line' : 'hold mouse or space to sweep', PIX.width / 2, PIX.height - 60);
}

function drawBroom(ctx, state) {
  const s = state.movingStone;
  if (!s || !state.sweeping) return;
  const x = WX(s.x) + PPM(0.5), y = WY(s.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 0.7 - i * 0.2;
    ctx.beginPath();
    ctx.arc(x + i * 6, y + Math.sin(performance.now() / 60 + i) * 4, 9 + i * 3, -0.9, 0.9);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---- scoreboard -------------------------------------------------------------

const SB = { x: 24, y: 20, w: 470, h: 108 };

function drawScoreboard(ctx, match) {
  const { x, y, w, h } = SB;
  ctx.fillStyle = 'rgba(13,20,40,0.86)';
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,160,210,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`AURORA CURLING · End ${Math.min(match.end + 1, MATCH.endsTotal)} of ${MATCH.endsTotal}`, x + 14, y + 24);

  const cellW = 52, rowH = 30, top = y + 34;
  const nameW = 78;
  // Header: end numbers.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(180,200,230,0.85)';
  for (let e = 0; e < MATCH.endsTotal; e++) {
    ctx.textAlign = 'center';
    ctx.fillText(String(e + 1), x + nameW + cellW * e + cellW / 2, top + 12);
  }
  ctx.fillText('T', x + nameW + cellW * MATCH.endsTotal + 26, top + 12);

  for (let t = 0; t < 2; t++) {
    const ry = top + 18 + rowH * t;
    const c = MATCH.colors[MATCH.teamNames[t]];
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRectPath(ctx, x + 8, ry, w - 16, rowH - 6, 7);
    ctx.fill();
    // Hammer marker: a small stone beside the hammer team.
    if (match.hammer === t && match.scene !== SCENES.title) {
      ctx.fillStyle = '#ffd666';
      ctx.beginPath();
      ctx.arc(x + 20, ry + rowH / 2 - 3, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = c.light;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(match.teamName(t), x + 32, ry + rowH / 2 + 1);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#eef4fa';
    ctx.textAlign = 'center';
    for (let e = 0; e < MATCH.endsTotal; e++) {
      const sc = match.scores[e];
      const v = sc === null ? '·' : String(sc[t]);
      ctx.fillStyle = e === match.end && sc === null ? '#ffd666' : '#eef4fa';
      ctx.fillText(v, x + nameW + cellW * e + cellW / 2, ry + rowH / 2 + 1);
    }
    ctx.fillStyle = '#ffd666';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(String(match.totals[t]), x + nameW + cellW * MATCH.endsTotal + 26, ry + rowH / 2 + 1);
  }
  // "Your throw" pill.
  if (match.scene === SCENES.aiming || match.scene === SCENES.sliding) {
    const t = match.currentTeam;
    const c = MATCH.colors[MATCH.teamNames[t]];
    ctx.fillStyle = c.body;
    roundRectPath(ctx, SB.x + SB.w + 12, SB.y + 30, 190, 30, 9);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const who = match.mode === '1p' && t === 1 ? 'Ember (AI) to throw' : `${match.teamName(t)} to throw`;
    ctx.fillText(who, SB.x + SB.w + 107, SB.y + 50);
  }
}

// ---- banners and scenes ------------------------------------------------------

function drawMessage(ctx, text) {
  ctx.fillStyle = 'rgba(13,20,40,0.85)';
  roundRectPath(ctx, PIX.width / 2 - 180, 148, 360, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd666';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, PIX.width / 2, 174);
}

function drawEndBreak(ctx, state, t) {
  const m = state.match;
  const alpha = Math.min(1, (2600 - (m.endBreakUntil - performance.now())) / 300);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(13,20,40,0.82)';
  roundRectPath(ctx, PIX.width / 2 - 260, 300, 520, 120, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,160,210,0.5)';
  ctx.stroke();
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const sc = m.lastScore;
  const head = sc && sc.team >= 0
    ? `${m.teamName(sc.team)} scores ${sc.count}`
    : 'Blank end - hammer stays';
  ctx.fillText(head, PIX.width / 2, 348);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#9fc3e8';
  ctx.fillText(`Frost ${m.totals[0]} · ${m.totals[1]} Ember`, PIX.width / 2, 382);
  ctx.globalAlpha = 1;
}

function drawFinal(ctx, state, t) {
  const m = state.match;
  ctx.fillStyle = 'rgba(9,13,28,0.45)';
  ctx.fillRect(0, 0, PIX.width, PIX.height);
  const win = m.totals[0] === m.totals[1] ? -1 : (m.totals[0] > m.totals[1] ? 0 : 1);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(win === -1 ? 'A tied match!' : `${m.teamName(win)} takes the match`, PIX.width / 2, 330);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd666';
  ctx.fillText(`Frost ${m.totals[0]} · ${m.totals[1]} Ember`, PIX.width / 2, 372);
  const b = state.playAgainButton;
  ctx.fillStyle = 'rgba(255,214,102,0.92)';
  roundRectPath(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.fillStyle = '#14203a';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Play again', b.x + b.w / 2, b.y + 32);
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(9,13,28,0.5)';
  ctx.fillRect(0, 0, PIX.width, PIX.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f4ff';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('AURORA CURLING', PIX.width / 2, 300);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = '#9fd8c8';
  ctx.fillText('five stones, four ends, one sheet under the northern lights', PIX.width / 2, 344);
  for (const b of state.titleButtons) {
    ctx.fillStyle = b.mode === '1p' ? 'rgba(80,180,150,0.95)' : 'rgba(90,140,220,0.95)';
    roundRectPath(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.fill();
    ctx.fillStyle = '#0e1a30';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 7);
  }
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,215,240,0.8)';
  ctx.fillText('drag to deliver · ←/→ handle · hold to sweep', PIX.width / 2, 606);
}
