// scenes.js — exhibition positions, reachable with ?scene=cover|aim|takeout|score.
// Each one is a real game state built from the same stones, physics and
// scoreboard as a live match: the harbour rink mid-end, mid-shot, mid-count.

function stone(team, x, y, angle) {
  return { team, x, y, vx: 0, vy: 0, turn: 1, spin: 0, angle,
    moving: false, out: false, touched: true, delivered: false, trail: [] };
}
function trailBehind(x, y, length, strength) {
  const points = [];
  const now = performance.now();
  for (let i = 0; i <= 14; i++) {
    const f = i / 14;
    points.push({
      x: x + Math.sin(f * 5.2) * 0.34 * (1 - f * 0.4),
      y: y - length * f,
      at: now - f * 2600,
      strength: strength * (1 - f * 0.55),
    });
  }
  return points.reverse();
}
export function applyScene(state, name) {
  if (name === "cover") {
    state.end = 5; state.score = [6, 4]; state.hammer = 0; state.turn = 0;
    state.endScores = [[2, 0], [0, 1], [3, 0], [1, 3], [null, null], [null, null]];
    state.stonesLeft = [1, 0]; state.thrown = 15;
    state.stones = [
      stone(1, 0.55, 18.35, 0.6), stone(0, -0.95, 17.55, 2.1),
      stone(1, -1.7, 18.9, 1.2), stone(0, 1.55, 17.1, 2.8),
      stone(1, 2.2, 19.3, 0.2), stone(0, -0.35, 15.9, 1.7),
      stone(1, 0.15, 14.55, 2.4), stone(0, -2.5, 19.6, 0.9),
    ];
    const runner = stone(0, -0.55, 9.6, 1.1);
    runner.vx = 0.14; runner.vy = 1.85; runner.turn = 1;
    runner.moving = true; runner.delivered = true; runner.touched = false;
    state.stones.push(runner);
    state.delivered = runner;
    state.phase = "sliding";
    state.sweepLevel = 0.85;
    state.brush = { x: -0.5, y: 10.35, team: 0, wiggle: 0.35 };
    state.brushTrail = trailBehind(-0.55, 9.7, 4.4, 1);
    state.callLabel = "HAMMER STONE — DRAW FOR TWO";
    state.message = "Sweep! Carry it past the guard…";
    state.hint = "Tide holds shot behind their guard. Sweep hard and the stone runs straighter, past the guard to the button.";
  } else if (name === "aim") {
    state.end = 3; state.score = [3, 2]; state.hammer = 1; state.turn = 0;
    state.endScores = [[2, 0], [1, 2], [null, null], [null, null], [null, null], [null, null]];
    state.stonesLeft = [3, 3]; state.thrown = 10;
    state.stones = [
      stone(1, 0.4, 18.2, 0.4), stone(0, -1.3, 17.8, 2.2),
      stone(1, -0.2, 14.7, 1.4), stone(0, 1.9, 18.8, 2.9),
      stone(1, -2.3, 19.2, 0.8),
    ];
    state.phase = "aim";
    state.aimAngle = -0.028; state.aimTurn = 1; state.aimSpeed = 4.02;
    state.callLabel = "DRAW AROUND THE GUARD";
    state.message = "Gold dots: where sweeping carries it.";
    state.hint = "They hold shot. The skip calls: draw around. In-turn, draw weight, and sweep it home.";
  } else if (name === "takeout") {
    state.end = 6; state.score = [6, 6]; state.hammer = 0; state.turn = 0;
    state.endScores = [[2, 0], [0, 1], [3, 0], [1, 3], [0, 2], [null, null]];
    state.stonesLeft = [2, 1]; state.thrown = 13;
    state.stones = [
      stone(0, -1.15, 17.6, 2.0), stone(0, 1.35, 19.15, 0.7),
      stone(1, -2.1, 18.7, 1.5), stone(1, 2.45, 17.3, 2.6),
      stone(0, 0.1, 14.8, 1.1),
    ];
    const shotStone = stone(1, 0.62, 18.3, 0.3);
    shotStone.vx = 0.9; shotStone.vy = 1.5; shotStone.moving = true;
    const hitter = stone(0, 0.18, 17.72, 2.4);
    hitter.vx = -0.35; hitter.vy = 0.85; hitter.moving = true; hitter.delivered = true;
    state.stones.push(shotStone, hitter);
    state.delivered = hitter;
    state.phase = "sliding";
    state.sweepLevel = 0.25;
    state.brushTrail = trailBehind(0.1, 17.4, 5.2, 0.8);
    state.sparks = Array.from({ length: 16 }, (_, i) => ({
      x: 0.42 + Math.cos(i * 2.4) * (0.25 + (i % 5) * 0.13),
      y: 18.05 + Math.sin(i * 2.4) * (0.25 + (i % 4) * 0.13),
      life: 1.7 - (i % 5) * 0.16,
    }));
    state.aimSpeed = 5.6;
    state.callLabel = "TAKE-OUT — NOSE HIT";
    state.message = "Granite on granite. Their shot stone is going.";
    state.hint = "Level match, last end. Remove their shot stone and the house is yours with hammer still to come.";
  } else if (name === "score") {
    state.end = 4; state.score = [5, 3]; state.hammer = 1; state.turn = 1;
    state.endScores = [[2, 0], [0, 3], [1, 0], [2, 0], [null, null], [null, null]];
    state.stonesLeft = [0, 0]; state.thrown = 16;
    state.stones = [
      stone(0, 0.3, 18.25, 0.5), stone(0, -0.85, 17.7, 2.3),
      stone(1, 1.5, 18.6, 1.0), stone(0, -1.9, 19.0, 2.8),
      stone(1, -0.15, 14.65, 1.6), stone(1, 2.5, 19.5, 0.1),
    ];
    state.phase = "endScore";
    state.counters = [state.stones[0], state.stones[1]];
    state.banner = { title: "EMBER SCORES 2", sub: "End 4 · Ember 5 — 3 Tide · hammer passes to Tide" };
    state.callLabel = "END COMPLETE";
    state.message = "Two counters inside their best.";
    state.hint = "Only the team holding shot scores. Both gold-ringed stones sit closer than Tide's best.";
  }
  return state;
}
