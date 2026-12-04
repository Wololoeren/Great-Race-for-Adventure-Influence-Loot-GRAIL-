import type { Difficulty, Level, UnitTier } from "./types";

/**
 * The rulebook's Field Difficulty Level Table (back cover of the Homm3BG
 * rulebook): which neutral units you fight, by level and difficulty.
 */
export const DIFFICULTIES: Difficulty[] = ["easy", "normal", "hard", "impossible"];

const B: UnitTier = "bronze";
const S: UnitTier = "silver";
const G: UnitTier = "golden";
const A: UnitTier = "azure";

export const FIELD_TABLE: Record<Level, Record<Difficulty, UnitTier[]>> = {
  1: { easy: [B], normal: [B], hard: [B, B], impossible: [B, B, B] },
  2: { easy: [B, B], normal: [B, B], hard: [B, B, B], impossible: [B, B, S] },
  3: { easy: [B, S], normal: [B, B, S], hard: [B, S, S], impossible: [S, S, S] },
  4: { easy: [B, B, S], normal: [B, S, S], hard: [S, S, S], impossible: [S, S, G] },
  5: { easy: [B, B, S, G], normal: [B, S, S, G], hard: [S, S, G, G], impossible: [S, G, G, G] },
  6: {
    easy: [B, B, S, S, G],
    normal: [B, S, S, G, G],
    hard: [S, S, G, G, G],
    impossible: [S, G, G, G, G],
  },
  7: { easy: [A], normal: [A, A], hard: [G, A, A], impossible: [G, G, A, A] },
};

/** How hard one unit is to beat, for balancing. */
export const UNIT_WEIGHT: Record<UnitTier, number> = { bronze: 1, silver: 2, golden: 4, azure: 10 };

export function fightUnits(level: Level, difficulty: Difficulty): UnitTier[] {
  return FIELD_TABLE[level][difficulty];
}

export function fightWeight(level: Level, difficulty: Difficulty): number {
  return fightUnits(level, difficulty).reduce((sum, t) => sum + UNIT_WEIGHT[t], 0);
}

export const ROMAN: Record<Level, string> = { 1: "I", 2: "II", 3: "III", 4: "IV", 5: "V", 6: "VI", 7: "VII" };

/**
 * The map tile a field level belongs to in the board game: level I on the
 * starting tile, II–III on Far tiles, IV–V on Near tiles, VI–VII on the
 * Centre tile.
 */
export type Tile = "start" | "far" | "near" | "centre";

export function tileOf(level: Level): Tile {
  if (level === 1) return "start";
  if (level <= 3) return "far";
  return level <= 5 ? "near" : "centre";
}

/**
 * The rule for 3-tier fights: one difficulty for the whole card, and each
 * tier one map tile further in. Most cards climb from a level I fight to a
 * Far tile (II or III) to a Near tile (IV or V), so tier I is doable from
 * the first turn. A few rare cards climb Far, Near, Centre (VI or VII).
 */
export function isTileLadder(fights: { level: Level; difficulty: Difficulty }[]): boolean {
  if (fights.length !== 3) return false;
  if (new Set(fights.map((f) => f.difficulty)).size !== 1) return false;
  const tiles = fights.map((f) => tileOf(f.level)).join();
  return tiles === "start,far,near" || tiles === "far,near,centre";
}
