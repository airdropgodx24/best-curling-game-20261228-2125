// main.js — match flow for Hammerfall Harbour.
// Six ends, eight stones a side, hammer to the team that did not score.
// You throw for Ember; the visiting skip throws for Tide and sweeps its own.

import { SHEET, TEAMS, ENDS, STONES_PER_END, scoreEnd, isGuard } from "./rink.js";
import { launchStone, stepStones, anyMoving, predictPath, MIN_SPEED, MAX_SPEED } from "./physics.js";
import { aiDelivery, hintFor, callShot } from "./skip.js";
import { drawGame, toWorld, VIEW } from "./render.js";
import { wakeAudio, stoneClick, releaseWhoosh, setSweepSound, endBell, uiTick } from "./sound.js";
import { applyScene } from "./scenes.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
document.body.classList.add("playing");

function freshMatch() {
  return {
    time: 0, phase: "aim", end: 1, score: [0, 0], hammer: 1, turn: 0,
    endScores: Array.from({ length: ENDS }, () => [null, null]),
    stones: [], stonesLeft: [STONES_PER_END, STONES_PER_END], thrown: 0,
    delivered: null, aimAngle: 0, aimTurn: 1, aimSpeed: 4.22,
    charging: false, chargeDir: 1, sweepLevel: 0, brush: null,
    brushTrail: [], sparks: [], counters: [], banner: null,
    callLabel: "", message: "", hint: "", aiTimer: 0, guardSnapshot: [],
    mouse: { x: VIEW.cx, y: 300, down: false, lastX: 0, scrub: 0 },
    scene: null,
  };
}
let state = freshMatch();
const sceneName = new URLSearchParams(location.search).get("scene");
if (sceneName) { state.scene = sceneName; applyScene(state, sceneName); }
else beginEnd(true);

function beginEnd(first) {
  state.stones = []; state.delivered = null; state.counters = [];
  state.stonesLeft = [STONES_PER_END, STONES_PER_END];
  state.thrown = 0; state.brushTrail = []; state.brush = null;
  state.turn = 1 - state.hammer; // hammer throws last
  state.phase = "aim"; state.aiTimer = 0;
  state.banner = first
    ? { title: "HAMMERFALL HARBOUR", sub: "Six ends under the lanterns. Tide holds hammer — click to throw first." }
    : { title: `END ${state.end}`, sub: `${TEAMS[state.hammer].name} holds the hammer.` };
  refreshCall();
}
function refreshCall() {
  const call = callShot(state, state.turn);
  state.callLabel = state.turn === 0 ? call.label : `TIDE SKIP CALLS ${call.label}`;
  state.hint = hintFor(state, 0);
  state.message = state.turn === 0
    ? "Aim with the mouse. Hold to set weight."
    : "Tide is in the hack…";
  if (state.turn === 0) {
    state.aimTurn = call.turn;
    state.aimAngle = call.angle;
    state.aimSpeed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, call.speed));
  }
}
function deliver(angle, speed, turn) {
  state.guardSnapshot = state.stones
    .filter((s) => !s.out && s.team !== state.turn && isGuard(s))
    .map((s) => ({ stone: s, x: s.x, y: s.y }));
  const stone = launchStone(state.turn, angle, speed, turn);
  state.stones.push(stone);
  state.delivered = stone;
  state.stonesLeft[state.turn]--;
  state.thrown++;
  state.phase = "sliding";
  state.charging = false;
  state.banner = null;
  state.brushTrail = [];
  releaseWhoosh();
}
function settleShot() {
  const stone = state.delivered;
  // Hog line: a stone that never reaches the far hog and touched nothing goes.
  if (stone && !stone.out && !stone.touched && stone.y < SHEET.farHogY) {
    stone.out = true;
    state.message = "Short of the hog line — stone removed.";
  }
  // Free guard zone: among the first four stones, an opponent guard may not
  // be removed. If it was, it comes back and the shooter leaves.
  if (state.thrown <= 4 && stone && !stone.out) {
    const removed = state.guardSnapshot.find((g) => g.stone.out);
    if (removed) {
      removed.stone.out = false;
      removed.stone.x = removed.x; removed.stone.y = removed.y;
      removed.stone.vx = 0; removed.stone.vy = 0; removed.stone.moving = false;
      stone.out = true;
      state.message = "Free guard zone: guard replaced, shooter removed.";
    }
  }
  state.delivered = null; state.brush = null; state.sweepLevel = 0;
  setSweepSound(0);
  if (state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0) return finishEnd();
  state.turn = 1 - state.turn;
  state.phase = "aim"; state.aiTimer = 0;
  refreshCall();
}
function finishEnd() {
  const result = scoreEnd(state.stones);
  state.counters = result.counters;
  state.endScores[state.end - 1] = [0, 0];
  if (result.team >= 0) {
    state.score[result.team] += result.points;
    state.endScores[state.end - 1][result.team] = result.points;
    state.hammer = 1 - result.team;
    state.banner = {
      title: `${TEAMS[result.team].name} SCORES ${result.points}`,
      sub: `End ${state.end} · Ember ${state.score[0]} — ${state.score[1]} Tide · hammer to ${TEAMS[state.hammer].name}. Click to continue.`,
    };
    endBell(result.points);
  } else {
    state.banner = {
      title: "BLANK END",
      sub: `Nobody scores. ${TEAMS[state.hammer].name} keeps the hammer. Click to continue.`,
    };
  }
  state.phase = state.end >= ENDS ? "matchEnd" : "endScore";
  if (state.phase === "matchEnd") {
    const winner = state.score[0] === state.score[1] ? -1
      : (state.score[0] > state.score[1] ? 0 : 1);
    state.banner = {
      title: winner < 0 ? "HONOURS EVEN" : `${TEAMS[winner].name} TAKES THE NIGHT`,
      sub: `Final: Ember ${state.score[0]} — ${state.score[1]} Tide. Press R for another match.`,
    };
  }
  state.callLabel = "END COMPLETE";
  state.hint = "Only the team holding shot scores, one for each stone closer than the opponent's best.";
}
function updateAimPaths() {
  if (state.phase === "aim" && state.turn === 0) {
    state.aimPath = predictPath(state.aimAngle, state.aimSpeed, state.aimTurn, false);
    state.sweptPath = predictPath(state.aimAngle, state.aimSpeed, state.aimTurn, true);
  } else if (state.scene === "aim") {
    state.aimPath = predictPath(state.aimAngle, state.aimSpeed, state.aimTurn, false);
    state.sweptPath = predictPath(state.aimAngle, state.aimSpeed, state.aimTurn, true);
  } else { state.aimPath = null; state.sweptPath = null; }
}
function update(dt) {
  state.time += dt;
  for (const spark of state.sparks) spark.life -= dt * 1.6;
  state.sparks = state.sparks.filter((s) => s.life > 0);

  if (state.phase === "aim" && state.turn === 1 && !state.scene) {
    state.aiTimer += dt;
    if (state.aiTimer > 1.1) {
      const shot = aiDelivery(state, 1, 0.62);
      state.callLabel = `TIDE SKIP CALLS ${shot.call.label}`;
      deliver(shot.angle, shot.speed, shot.turn);
    }
  }
  if (state.charging) {
    state.aimSpeed += state.chargeDir * dt * 2.6;
    if (state.aimSpeed >= MAX_SPEED) { state.aimSpeed = MAX_SPEED; state.chargeDir = -1; }
    if (state.aimSpeed <= MIN_SPEED) { state.aimSpeed = MIN_SPEED; state.chargeDir = 1; }
  }
  if (state.phase === "sliding") {
    const stone = state.delivered;
    // Sweeping: the player scrubs; the Tide skip sweeps a light stone itself.
    let target = 0;
    if (stone && stone.team === 0 && state.mouse.down) {
      target = Math.min(1, 0.45 + state.mouse.scrub * 0.02);
    } else if (stone && stone.team === 1 && stone.vy > 0 && stone.y < 10.5) {
      target = 0.72; // Tide sweeps the first half, then lets it curl
    } else if (state.scene === "cover") target = 0.85;
    state.sweepLevel += (target - state.sweepLevel) * Math.min(1, dt * 9);
    state.mouse.scrub *= Math.pow(0.02, dt);
    if (stone && !stone.out) {
      const ahead = 0.62;
      state.brush = state.sweepLevel > 0.12 ? {
        x: stone.x + Math.sin(state.time * 17) * 0.3 * state.sweepLevel,
        y: stone.y + ahead, team: stone.team,
        wiggle: Math.sin(state.time * 17) * 0.4 * state.sweepLevel,
      } : null;
      if (state.sweepLevel > 0.12 && stone.moving) {
        state.brushTrail.push({
          x: stone.x, y: stone.y + ahead * 0.7,
          at: performance.now(), strength: state.sweepLevel,
        });
        if (state.brushTrail.length > 240) state.brushTrail.shift();
      }
    }
    setSweepSound(state.sweepLevel);
    const events = stepStones(state.stones, dt, state.sweepLevel, stone);
    for (const event of events) {
      stoneClick(event.force);
      for (let i = 0; i < 7; i++) {
        state.sparks.push({
          x: (event.a.x + event.b.x) / 2 + (Math.random() - 0.5) * 0.5,
          y: (event.a.y + event.b.y) / 2 + (Math.random() - 0.5) * 0.5,
          life: 0.9,
        });
      }
    }
    if (!anyMoving(state.stones) && !state.scene) settleShot();
    if (state.scene && stone && !stone.moving) state.sweepLevel *= 0.98;
  }
  updateAimPaths();
}

// ---- input: mouse aims and sweeps, Q/E turn, SPACE weight, R restart ----
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.w / rect.width,
    y: (event.clientY - rect.top) * VIEW.h / rect.height,
  };
}
canvas.addEventListener("pointermove", (event) => {
  const p = canvasPoint(event);
  state.mouse.scrub += Math.abs(p.x - state.mouse.lastX);
  state.mouse.lastX = p.x;
  state.mouse.x = p.x; state.mouse.y = p.y;
  if (state.phase === "aim" && state.turn === 0 && !state.charging) {
    const world = toWorld(p.x, p.y);
    const targetX = Math.max(-4.4, Math.min(4.4, world.x));
    state.aimAngle = Math.atan2(targetX, SHEET.teeY - SHEET.hackY);
  }
});
canvas.addEventListener("pointerdown", (event) => {
  wakeAudio();
  const p = canvasPoint(event);
  state.mouse.down = true; state.mouse.lastX = p.x;
  if (state.banner && (state.phase === "endScore" || state.phase === "aim")) {
    if (state.phase === "endScore") { state.end++; beginEnd(false); }
    else state.banner = null;
    return;
  }
  if (state.phase === "aim" && state.turn === 0 && !state.scene) {
    state.charging = true; state.chargeDir = 1;
    state.aimSpeed = MIN_SPEED;
  }
});
window.addEventListener("pointerup", () => {
  state.mouse.down = false;
  if (state.charging && state.phase === "aim" && state.turn === 0) {
    deliver(state.aimAngle, state.aimSpeed, state.aimTurn);
  }
});
window.addEventListener("keydown", (event) => {
  wakeAudio();
  const key = event.key.toLowerCase();
  if (key === "q" || key === "e") {
    state.aimTurn = key === "q" ? 1 : -1; uiTick();
  } else if (key === " " && state.phase === "aim" && state.turn === 0 && !state.charging && !state.scene) {
    event.preventDefault();
    state.charging = true; state.chargeDir = 1; state.aimSpeed = MIN_SPEED;
  } else if (key === "arrowleft") state.aimAngle -= 0.004;
  else if (key === "arrowright") state.aimAngle += 0.004;
  else if (key === "h") state.hint = hintFor(state, 0);
  else if (key === "r") { const scene = state.scene; state = freshMatch(); state.scene = scene; if (scene) applyScene(state, scene); else beginEnd(true); }
});
window.addEventListener("keyup", (event) => {
  if (event.key === " " && state.charging) {
    deliver(state.aimAngle, state.aimSpeed, state.aimTurn);
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
