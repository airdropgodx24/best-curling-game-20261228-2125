// physics.js — sliding, curling, colliding stones, and what sweeping does.
// A stone decelerates under ice friction; its handle turn bends it sideways,
// more as it slows. Sweeping warms the ice ahead of the stone: less friction,
// less curl, so the stone runs farther and straighter — the real trade.

import { SHEET, outOfPlay } from "./rink.js";

export const ICE = {
  friction: 0.52,        // deceleration of a running stone
  curl: 0.034,           // sideways acceleration at full turn, slow stone
  restitution: 0.92,     // granite on granite is nearly elastic
  stopSpeed: 0.045,
  sweepFriction: 0.88,   // friction multiplier while swept well
  sweepCurl: 0.55,       // curl multiplier while swept well
};
// Weight labels the meter is marked with, as launch speeds.
export const WEIGHTS = [
  { name: "GUARD", speed: 3.72 },
  { name: "DRAW", speed: 4.22 },
  { name: "TEE", speed: 4.38 },
  { name: "HIT", speed: 5.6 },
  { name: "PEEL", speed: 7.0 },
];
export const MIN_SPEED = 2.8;
export const MAX_SPEED = 7.6;

export function launchStone(team, angle, speed, turn) {
  return {
    team, x: 0, y: SHEET.hackY,
    vx: Math.sin(angle) * speed, vy: Math.cos(angle) * speed,
    turn, spin: turn * 1.6, angle: Math.random() * Math.PI * 2,
    moving: true, out: false, touched: false, delivered: true,
    trail: [],
  };
}
export function speedOf(stone) { return Math.hypot(stone.vx, stone.vy); }

// Advance every stone by dt seconds. `sweep` is 0..1 for the delivered stone.
// Returns collision events [{a, b, force}] for sound and sparks.
export function stepStones(stones, dt, sweep, delivered) {
  const events = [];
  const sub = 4, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      const speed = speedOf(s);
      if (speed <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const swept = s === delivered ? sweep : 0;
      // Curl grows as the stone slows: late break, like real ice.
      const curlNow = ICE.curl * s.turn * (1.25 - Math.min(1, speed / 8))
        * (1 - swept * (1 - ICE.sweepCurl));
      const px = -s.vy / speed, py = s.vx / speed; // left of travel
      s.vx += px * curlNow * h;
      s.vy += py * curlNow * h;
      const friction = ICE.friction * (1 - swept * (1 - ICE.sweepFriction));
      const drag = Math.max(0, speed - friction * h) / speed;
      s.vx *= drag; s.vy *= drag;
      s.x += s.vx * h; s.y += s.vy * h;
      s.angle += s.spin * h * Math.min(1, speed / 3);
      if (outOfPlay(s)) { s.out = true; s.moving = false; }
    }
    // Stone on stone: equal masses, exchange the normal component.
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        if (a.out || b.out) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
        if (dist === 0 || dist >= min) continue;
        const nx = dx / dist, ny = dy / dist, push = (min - dist) / 2;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const impulse = -(1 + ICE.restitution) * rel / 2;
          a.vx -= impulse * nx; a.vy -= impulse * ny;
          b.vx += impulse * nx; b.vy += impulse * ny;
          a.touched = b.touched = true;
          a.moving = b.moving = true;
          a.turn *= 0.4; b.turn = a.turn;
          if (k === 0) events.push({ a, b, force: Math.abs(rel) });
        }
      }
    }
  }
  for (const s of stones) {
    if (!s.out && s.moving && speedOf(s) <= ICE.stopSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false;
    }
  }
  return events;
}
export function anyMoving(stones) {
  return stones.some((s) => !s.out && s.moving);
}
// The dotted line the skip sees: simulate the delivery with no collisions,
// once plain and once swept, so the choice to sweep is a visible one.
export function predictPath(angle, speed, turn, swept) {
  const ghost = launchStone(0, angle, speed, turn);
  const points = [];
  for (let i = 0; i < 900 && ghost.moving && !ghost.out; i++) {
    stepStones([ghost], 1 / 60, swept ? 1 : 0, ghost);
    if (i % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y, rest: true });
  return points;
}
// Launch speed whose unswept stone stops near a target distance up the sheet.
export function speedForDistance(distance) {
  return Math.sqrt(2 * ICE.friction * Math.max(1, distance));
}
