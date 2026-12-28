// skip.js — the opposing skip (and the hint voice for the player).
// Reads the house the way a skip does: who holds shot, where the guards sit,
// how many stones are left, and who holds hammer — then calls a shot.

import { SHEET, houseOrder, isGuard, liveStones, distanceToButton } from "./rink.js";
import { speedForDistance } from "./physics.js";

function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
}
// Aim a delivery so its curl brings it to (tx, ty): start it wide of the
// target on the side the turn will bend it back from.
function aimAt(tx, ty, speed, turn) {
  const travel = ty - SHEET.hackY;
  const curlDrift = turn * 0.85 * Math.min(1, travel / 26);
  return Math.atan2(tx - curlDrift, travel);
}
export function callShot(state, team) {
  const stones = liveStones(state.stones);
  const order = houseOrder(state.stones);
  const shot = order[0];
  const mine = shot && shot.team === team;
  const theirs = shot && shot.team !== team;
  const guards = stones.filter(isGuard);
  const myGuard = guards.find((g) => g.team === team);
  const stonesLeft = state.stonesLeft[team];
  const lastStone = stonesLeft === 1;
  const hasHammer = state.hammer === team;

  let call;
  if (theirs && (lastStone || order.length >= 2 || distanceToButton(shot) < 1.1)) {
    // Take-out weight at the shot stone, nose hit.
    call = { kind: "takeout", label: "TAKE-OUT", target: shot,
      speed: speedForDistance(shot.y - SHEET.hackY) * 1.32 };
  } else if (mine && !myGuard && stonesLeft > 2) {
    // Sitting shot: put a guard in front of it.
    const gx = shot.x * 0.85, gy = SHEET.farHogY + 1.5;
    call = { kind: "guard", label: "GUARD", tx: gx, ty: gy,
      speed: speedForDistance(gy - SHEET.hackY) };
  } else if (theirs && guards.some((g) => g.team !== team) && !lastStone) {
    // Draw around their guard to the button's far side.
    const side = shot.x >= 0 ? -1 : 1;
    call = { kind: "draw", label: "DRAW AROUND", tx: side * 0.9, ty: SHEET.teeY + 0.5,
      speed: speedForDistance(SHEET.teeY + 0.5 - SHEET.hackY) };
  } else if (lastStone && hasHammer && !mine) {
    call = { kind: "draw", label: "DRAW FOR THE POINT", tx: 0, ty: SHEET.teeY,
      speed: speedForDistance(SHEET.teeY - SHEET.hackY) };
  } else {
    // Open draw, a little off centre so the next stone has room.
    const tx = (state.thrown % 2 === 0 ? -0.8 : 0.8);
    call = { kind: "draw", label: "DRAW TO THE HOUSE", tx, ty: SHEET.teeY - 0.4,
      speed: speedForDistance(SHEET.teeY - 0.4 - SHEET.hackY) };
  }
  const tx = call.target ? call.target.x : call.tx;
  const ty = call.target ? call.target.y : call.ty;
  call.turn = tx >= 0 ? -1 : 1; // in-turn from the wide side
  if (call.kind === "takeout") call.turn = shot.x >= 0 ? 1 : -1;
  call.angle = aimAt(tx, ty, call.speed, call.turn);
  return call;
}
// The AI throws the called shot with a human amount of error, worse under
// pressure on the last stone, and sweeps when its stone runs light.
export function aiDelivery(state, team, difficulty) {
  const call = callShot(state, team);
  const pressure = state.stonesLeft[team] === 1 ? 1.35 : 1;
  const spread = (1.15 - difficulty * 0.55) * pressure;
  return {
    call,
    angle: call.angle + gauss() * 0.011 * spread,
    speed: call.speed * (1 + gauss() * 0.028 * spread),
    turn: call.turn,
  };
}
export function hintFor(state, team) {
  const call = callShot(state, team);
  const order = houseOrder(state.stones);
  if (!order.length) return "Empty house. Draw one to the button and make them chase.";
  if (order[0].team === team) return `You hold shot. The skip calls: ${call.label.toLowerCase()}.`;
  return `They hold shot. The skip calls: ${call.label.toLowerCase()}.`;
}
