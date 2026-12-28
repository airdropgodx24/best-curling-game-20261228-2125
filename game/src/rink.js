// rink.js — the sheet's geometry and the rules that read positions.
// World units are metres-ish: x across the sheet, y from hack to house.

export const SHEET = {
  halfWidth: 5,          // side lines at x = -5 and +5
  length: 22,            // back line of the far end
  hackY: 1.0,            // where every delivery begins
  nearHogY: 4.6,         // the stone must be released before here (flavour)
  farHogY: 13.2,         // a stone that stops short of here is removed
  teeY: 18,              // centre of the house
  backY: 21.2,           // stones fully past here are out
  houseR: 2.6,           // outer ring (the 12-foot)
  stoneR: 0.42,
};
export const RINGS = [
  { r: 2.6, name: "12-foot" },
  { r: 1.75, name: "8-foot" },
  { r: 0.95, name: "4-foot" },
  { r: 0.38, name: "button" },
];
export const TEAMS = [
  { id: 0, name: "EMBER", short: "EMB", colour: "#e8542f", dark: "#93300f", glow: "#ffb37a" },
  { id: 1, name: "TIDE", short: "TID", colour: "#1597a5", dark: "#0b5560", glow: "#8fe8ef" },
];
export const ENDS = 6;
export const STONES_PER_END = 8;

export function distanceToButton(stone) {
  return Math.hypot(stone.x, stone.y - SHEET.teeY);
}
export function inHouse(stone) {
  return distanceToButton(stone) <= SHEET.houseR + SHEET.stoneR;
}
export function isGuard(stone) {
  // Between the far hog line and the tee line, outside the house.
  return stone.y > SHEET.farHogY && stone.y < SHEET.teeY && !inHouse(stone);
}
export function liveStones(stones) {
  return stones.filter((s) => !s.out);
}
// Shot stone first: every stone in the house, closest to the button first.
export function houseOrder(stones) {
  return liveStones(stones).filter(inHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}
// Who scores this end, and how many. Only the team holding shot can score,
// one point for each of its stones closer than the opponent's best.
export function scoreEnd(stones) {
  const order = houseOrder(stones);
  if (!order.length) return { team: -1, points: 0, counters: [] };
  const winner = order[0].team;
  const counters = [];
  for (const stone of order) {
    if (stone.team !== winner) break;
    counters.push(stone);
  }
  return { team: winner, points: counters.length, counters };
}
// A stone is out when it leaves the sheet sideways or runs through the back.
export function outOfPlay(stone) {
  return Math.abs(stone.x) > SHEET.halfWidth + SHEET.stoneR
    || stone.y > SHEET.backY + SHEET.stoneR
    || stone.y < -1;
}
