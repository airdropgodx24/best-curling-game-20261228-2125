// render.js — the lantern-lit harbour rink, drawn from above.
// Left panel: the scoreboard. Centre: the sheet. Right: the shot being
// played — call, turn, weight, and the skip's voice.

import { SHEET, RINGS, TEAMS, ENDS, houseOrder, distanceToButton } from "./rink.js";
import { WEIGHTS, MIN_SPEED, MAX_SPEED } from "./physics.js";

export const VIEW = { w: 1280, h: 800, cx: 640, bottom: 738, scale: 31 };
export function toPx(x, y) {
  return { x: VIEW.cx + x * VIEW.scale, y: VIEW.bottom - y * VIEW.scale };
}
export function toWorld(px, py) {
  return { x: (px - VIEW.cx) / VIEW.scale, y: (VIEW.bottom - py) / VIEW.scale };
}
const INK = "#eaf3fb", DIM = "#9db8cf", GOLD = "#f2c14e";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, "rgba(16,38,64,0.92)");
  grad.addColorStop(1, "rgba(8,22,40,0.94)");
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = "rgba(150,195,235,0.28)"; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, colour, align = "left", weight = "400", font = "Georgia, serif") {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}
// Deterministic pebble speckle so the ice looks pebbled, frame after frame.
function speckle(ctx, seed, count, colour, alpha) {
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ctx.fillStyle = colour; ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const x = VIEW.cx - 5.4 * VIEW.scale + rand() * 10.8 * VIEW.scale;
    const y = VIEW.bottom - rand() * 22.4 * VIEW.scale;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}
function drawBackdrop(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, "#0a1c33"); sky.addColorStop(0.6, "#0d2742"); sky.addColorStop(1, "#071426");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Harbour water glints at the frame edges, moon top-left.
  ctx.fillStyle = "#f4ead2";
  ctx.beginPath(); ctx.arc(1218, 46, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(244,234,210,0.16)";
  ctx.beginPath(); ctx.arc(1218, 46, 36, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(140,190,230,0.20)"; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = 120 + i * 27, wob = Math.sin(t * 0.7 + i * 1.7) * 8;
    ctx.beginPath(); ctx.moveTo(8 + wob, y); ctx.lineTo(52 + wob, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(VIEW.w - 60 - wob, y + 12); ctx.lineTo(VIEW.w - 10 - wob, y + 12); ctx.stroke();
  }
}
function drawSheet(ctx, state) {
  const left = toPx(-SHEET.halfWidth - 0.55, 0).x, right = toPx(SHEET.halfWidth + 0.55, 0).x;
  const top = toPx(0, SHEET.length + 0.5).y, bottom = toPx(0, -0.6).y;
  // Wooden boards and lantern posts.
  ctx.fillStyle = "#4a3220";
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 18); ctx.fill();
  ctx.fillStyle = "#5d4028";
  roundRect(ctx, left - 9, top - 9, right - left + 18, bottom - top + 18, 13); ctx.fill();
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, "#dceef7"); ice.addColorStop(0.5, "#cfe6f2"); ice.addColorStop(1, "#bcd9ea");
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 8); ctx.fill();
  speckle(ctx, 1234567, 900, "#ffffff", 0.5);
  speckle(ctx, 7654321, 500, "#8fb8cf", 0.35);
  // Painted lines.
  const line = (y, colour, width) => {
    ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(toPx(-SHEET.halfWidth, y).x, toPx(0, y).y);
    ctx.lineTo(toPx(SHEET.halfWidth, y).x, toPx(0, y).y); ctx.stroke();
  };
  line(SHEET.nearHogY, "rgba(30,90,150,0.75)", 5);
  line(SHEET.farHogY, "rgba(200,50,40,0.85)", 6);
  line(SHEET.teeY, "rgba(30,90,150,0.55)", 3);
  line(SHEET.backY, "rgba(30,90,150,0.55)", 3);
  ctx.strokeStyle = "rgba(30,90,150,0.4)"; ctx.lineWidth = 2;
  ctx.beginPath();
  const cTop = toPx(0, SHEET.length), cBot = toPx(0, 0);
  ctx.moveTo(cTop.x, cTop.y); ctx.lineTo(cBot.x, cBot.y); ctx.stroke();
  text(ctx, "HOG", toPx(-SHEET.halfWidth, SHEET.farHogY).x + 4, toPx(0, SHEET.farHogY).y - 12, 12, "rgba(160,40,32,0.9)", "left", "700");
  // The house: blue, white, red, button — with a lantern sheen.
  const centre = toPx(0, SHEET.teeY);
  const ringColours = ["#2b6cb0", "#f4f8fb", "#c53030", "#f4f8fb"];
  RINGS.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, ring.r * VIEW.scale, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i]; ctx.fill();
    ctx.strokeStyle = "rgba(20,50,80,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(centre.x, centre.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#c53030"; ctx.fill();
  // The near house, painted faint where this end was thrown from.
  const nearCentre = toPx(0, SHEET.length - SHEET.teeY);
  RINGS.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(nearCentre.x, nearCentre.y, ring.r * VIEW.scale, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i]; ctx.globalAlpha = 0.28; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(20,50,80,0.25)"; ctx.lineWidth = 1.5; ctx.stroke();
  });
  text(ctx, "HAMMERFALL HARBOUR", VIEW.cx, toPx(0, 8.6).y, 17, "rgba(30,80,120,0.4)", "center", "700");
  // The hack.
  const hack = toPx(0, SHEET.hackY);
  ctx.fillStyle = "#33475e";
  roundRect(ctx, hack.x - 22, hack.y - 5, 44, 10, 4); ctx.fill();
  ctx.fillStyle = "#f2c14e"; ctx.fillRect(hack.x - 2, hack.y - 9, 4, 8);
  // Lanterns along both boards, flickering gently.
  for (let i = 0; i < 7; i++) {
    const y = top + 40 + i * ((bottom - top - 80) / 6);
    for (const x of [left - 16, right + 16]) {
      const flicker = 0.75 + 0.25 * Math.sin(state.time * 3 + i * 2.1 + x);
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
      glow.addColorStop(0, `rgba(255,190,90,${0.55 * flicker})`);
      glow.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#2b1c0e"; ctx.lineWidth = 2;
      ctx.strokeRect(x - 6, y - 8, 12, 16);
    }
  }
}
function drawTrail(ctx, trail) {
  // The polished brush trail: a bright swept lane that fades slowly.
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    const age = Math.min(1, (performance.now() - b.at) / 9000);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - age) * b.strength})`;
    ctx.lineWidth = 15 * b.strength + 4;
    ctx.lineCap = "round";
    const pa = toPx(a.x, a.y), pb = toPx(b.x, b.y);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
}
export function drawStone(ctx, stone, highlight) {
  const p = toPx(stone.x, stone.y), r = SHEET.stoneR * VIEW.scale;
  const team = TEAMS[stone.team];
  ctx.fillStyle = "rgba(20,45,70,0.35)";
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 5, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(p.x - r * 0.4, p.y - r * 0.45, r * 0.2, p.x, p.y, r);
  granite.addColorStop(0, "#5a6a78"); granite.addColorStop(0.7, "#39434e"); granite.addColorStop(1, "#232b33");
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = granite; ctx.fill();
  ctx.strokeStyle = "rgba(10,18,26,0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
  // The running band and the coloured handle, turned as the stone spins.
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(210,225,238,0.5)"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(stone.angle || 0);
  ctx.fillStyle = team.colour;
  roundRect(ctx, -r * 0.62, -r * 0.2, r * 1.24, r * 0.4, r * 0.2); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.glow;
  ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.1, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 6 + Math.sin(performance.now() / 220) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  }
}
function drawBrush(ctx, brush) {
  if (!brush) return;
  const p = toPx(brush.x, brush.y);
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(brush.wiggle || 0);
  ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, -46); ctx.stroke();
  ctx.fillStyle = brush.team === 0 ? "#e8542f" : "#1597a5";
  roundRect(ctx, -24, -7, 48, 13, 6); ctx.fill();
  ctx.fillStyle = "#f7e8c8";
  for (let i = -20; i <= 20; i += 5) ctx.fillRect(i, 5, 3, 7);
  ctx.restore();
}
function drawAim(ctx, state) {
  if (!state.aimPath) return;
  ctx.fillStyle = "rgba(20,60,100,0.75)";
  state.aimPath.forEach((pt, i) => {
    const p = toPx(pt.x, pt.y);
    ctx.beginPath(); ctx.arc(p.x, p.y, pt.rest ? 7 : 3.2, 0, Math.PI * 2); ctx.fill();
    if (pt.rest) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.stroke();
    }
  });
  if (state.sweptPath) {
    ctx.fillStyle = "rgba(240,170,60,0.8)";
    for (const pt of state.sweptPath) {
      const p = toPx(pt.x, pt.y);
      ctx.beginPath(); ctx.arc(p.x, p.y, pt.rest ? 5 : 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}
function hammerMark(ctx, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-3, -4, 6, 22);
  roundRect(ctx, -11, -13, 22, 11, 3); ctx.fill();
  ctx.restore();
}
function drawScoreboard(ctx, state) {
  panel(ctx, 24, 96, 420, 452);
  text(ctx, "HAMMERFALL", 44, 132, 34, INK, "left", "700");
  text(ctx, "HARBOUR", 44, 166, 34, GOLD, "left", "700");
  text(ctx, "the last stone of the night", 44, 194, 16, DIM, "left", "400", "Georgia, serif");
  const endLabel = state.phase === "matchEnd" ? "FULL TIME" : `END ${Math.min(state.end, ENDS)} OF ${ENDS}`;
  roundRect(ctx, 300, 116, 124, 40, 9);
  ctx.fillStyle = "rgba(242,193,78,0.16)"; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, endLabel, 362, 137, 17, GOLD, "center", "700");
  TEAMS.forEach((team, i) => {
    const y = 238 + i * 78;
    ctx.fillStyle = team.colour;
    ctx.beginPath(); ctx.arc(66, y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = team.dark;
    ctx.beginPath(); ctx.arc(66, y, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, team.name, 96, y - 12, 25, INK, "left", "700");
    text(ctx, i === 0 ? "you, the home rink" : "the visiting skip", 96, y + 16, 14, DIM);
    text(ctx, String(state.score[i]), 392, y, 46, INK, "center", "700");
    if (state.hammer === i) {
      hammerMark(ctx, 300, y - 2);
      text(ctx, "HAMMER", 300, y + 28, 12, GOLD, "center", "700");
    }
    // Stones still to throw this end.
    for (let s = 0; s < 8; s++) {
      ctx.beginPath();
      ctx.arc(96 + s * 17, y + 34, 6, 0, Math.PI * 2);
      ctx.fillStyle = s < state.stonesLeft[i] ? team.colour : "rgba(140,170,200,0.25)";
      ctx.fill();
    }
  });
  // End-by-end grid, the way a club scoreboard keeps it.
  const gx = 44, gy = 420, cw = 52, ch = 34;
  text(ctx, "END", gx + 26, gy, 13, DIM, "center", "700");
  for (let e = 0; e < ENDS; e++) text(ctx, String(e + 1), gx + cw * (e + 1) + 26, gy, 13, DIM, "center", "700");
  TEAMS.forEach((team, i) => {
    text(ctx, team.short, gx + 26, gy + ch * (i + 1), 14, team.glow, "center", "700");
    for (let e = 0; e < ENDS; e++) {
      const v = state.endScores[e] ? state.endScores[e][i] : null;
      const isCurrent = e === state.end - 1 && state.phase !== "matchEnd";
      roundRect(ctx, gx + cw * (e + 1) + 3, gy + ch * (i + 1) - 14, cw - 6, 28, 6);
      ctx.fillStyle = isCurrent ? "rgba(242,193,78,0.18)" : "rgba(120,160,200,0.10)";
      ctx.fill();
      text(ctx, v === null ? "·" : String(v), gx + cw * (e + 1) + 26, gy + ch * (i + 1), 16, INK, "center", "700");
    }
  });
  const order = houseOrder(state.stones);
  const shotLine = order.length
    ? `Shot stone: ${TEAMS[order[0].team].name} · ${distanceToButton(order[0]).toFixed(2)} from the button`
    : "House empty — first draw sets the end";
  text(ctx, shotLine, 44, 540 - 24, 15, DIM);
}
function drawShotPanel(ctx, state) {
  panel(ctx, 836, 96, 420, 452);
  const turnTeam = TEAMS[state.turn];
  text(ctx, state.phase === "matchEnd" ? "THE NIGHT IS DONE" : `${turnTeam.name} TO THROW`, 856, 130, 24, turnTeam.glow, "left", "700");
  text(ctx, state.callLabel || "", 856, 162, 17, GOLD, "left", "700");
  // Turn selector: in-turn or out-turn handle.
  text(ctx, "HANDLE TURN", 856, 200, 13, DIM, "left", "700");
  [["Q  IN-TURN", 1], ["E  OUT-TURN", -1]].forEach(([label, value], i) => {
    const x = 856 + i * 196;
    roundRect(ctx, x, 216, 184, 42, 9);
    const active = state.aimTurn === value;
    ctx.fillStyle = active ? "rgba(242,193,78,0.22)" : "rgba(120,160,200,0.10)";
    ctx.fill();
    ctx.strokeStyle = active ? GOLD : "rgba(150,195,235,0.3)"; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, label, x + 92, 238, 16, active ? GOLD : DIM, "center", "700");
    ctx.strokeStyle = active ? GOLD : DIM; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 92, 238, 0, 0, 0); ctx.stroke();
  });
  // Weight meter with the sport's own marks.
  text(ctx, "WEIGHT — hold mouse or SPACE, release to deliver", 856, 292, 13, DIM, "left", "700");
  const mx = 856, mw = 380, my = 316;
  roundRect(ctx, mx, my, mw, 26, 8);
  ctx.fillStyle = "rgba(120,160,200,0.14)"; ctx.fill();
  const frac = (state.aimSpeed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, "#3fa7c4"); grad.addColorStop(0.55, "#f2c14e"); grad.addColorStop(1, "#e8542f");
  roundRect(ctx, mx, my, Math.max(10, mw * frac), 26, 8);
  ctx.fillStyle = grad; ctx.fill();
  WEIGHTS.forEach((w, i) => {
    const x = mx + mw * (w.speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
    ctx.strokeStyle = "rgba(234,243,251,0.75)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, my - 5); ctx.lineTo(x, my + 31); ctx.stroke();
    // DRAW and TEE sit close together: TEE drops to the second row.
    const nudge = w.name === "GUARD" ? -8 : w.name === "DRAW" ? 9 : 0;
    text(ctx, w.name, x + nudge, my + 46 + (w.name === "TEE" ? 17 : 0), 12, DIM, "center", "700");
  });
  const nearest = WEIGHTS.reduce((a, b) =>
    Math.abs(b.speed - state.aimSpeed) < Math.abs(a.speed - state.aimSpeed) ? b : a);
  text(ctx, `weight: ${nearest.name.toLowerCase()}`, mx, my + 78, 16, INK);
  // Sweep gauge.
  text(ctx, "SWEEP — hold mouse and scrub while it runs", 856, 452, 13, DIM, "left", "700");
  roundRect(ctx, 856, 470, 380, 18, 8);
  ctx.fillStyle = "rgba(120,160,200,0.14)"; ctx.fill();
  if (state.sweepLevel > 0.02) {
    roundRect(ctx, 856, 470, 380 * state.sweepLevel, 18, 8);
    ctx.fillStyle = "#8fe8ef"; ctx.fill();
  }
  text(ctx, state.message || "", 856, 522, 16, INK);
}
function drawFooter(ctx, state) {
  panel(ctx, 24, 564, 420, 212);
  text(ctx, "HOW THE NIGHT PLAYS", 44, 592, 15, GOLD, "left", "700");
  const lines = [
    "Mouse aims the line · Q / E sets the turn",
    "Hold to charge the weight, release to deliver",
    "Sweep to carry it farther and straighter",
    "Hammer throws last. Blank end keeps hammer.",
    "First four stones: guards are protected.",
    "R restarts the match · H shows the hint",
  ];
  lines.forEach((line, i) => text(ctx, line, 44, 622 + i * 25, 15.5, DIM));
  panel(ctx, 836, 564, 420, 212);
  text(ctx, "THE SKIP SAYS", 856, 592, 15, GOLD, "left", "700");
  const words = (state.hint || "").split(" ");
  let line = "", row = 0;
  for (const word of words) {
    if ((line + " " + word).length > 42) {
      text(ctx, line, 856, 626 + row * 27, 17, INK); line = word; row++;
    } else line = line ? line + " " + word : word;
  }
  if (line) text(ctx, line, 856, 626 + row * 27, 17, INK);
  text(ctx, "Dotted gold: where sweeping carries it.", 856, 736, 14, DIM);
}
function drawBanner(ctx, state) {
  if (!state.banner) return;
  const w = 600, x = (VIEW.w - w) / 2, y = 452;
  roundRect(ctx, x, y, w, 118, 16);
  ctx.fillStyle = "rgba(7,20,38,0.92)"; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, state.banner.title, VIEW.w / 2, y + 42, 34, GOLD, "center", "700");
  text(ctx, state.banner.sub, VIEW.w / 2, y + 82, 17, INK, "center");
}
export function drawGame(ctx, state) {
  drawBackdrop(ctx, state.time);
  drawSheet(ctx, state);
  drawTrail(ctx, state.brushTrail);
  drawAim(ctx, state);
  const counters = new Set(state.counters || []);
  for (const stone of state.stones) {
    if (!stone.out) drawStone(ctx, stone, counters.has(stone));
  }
  if (state.phase === "aim" && state.turn === 0) {
    drawStone(ctx, { x: 0, y: SHEET.hackY, team: 0, angle: state.aimTurn * 0.7 }, false);
  }
  drawBrush(ctx, state.brush);
  for (const spark of state.sparks) {
    const p = toPx(spark.x, spark.y);
    ctx.fillStyle = `rgba(255,220,150,${Math.min(1, spark.life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.5 * spark.life + 1, 0, Math.PI * 2); ctx.fill();
  }
  drawScoreboard(ctx, state);
  drawShotPanel(ctx, state);
  drawFooter(ctx, state);
  drawBanner(ctx, state);
}
