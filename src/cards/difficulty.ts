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
 * The guide for 3-tier fights: each next tier is one step down (a level
 * harder), one step right (a difficulty harder) or one step diagonally down
 * and right. Never easier, never the same fight twice.
 */
export function isFightStep(
  from: { level: Level; difficulty: Difficulty },
  to: { level: Level; difficulty: Difficulty },
): boolean {
  const dl = to.level - from.level;
  const dd = DIFFICULTIES.indexOf(to.difficulty) - DIFFICULTIES.indexOf(from.difficulty);
  if (dl < 0 || dl > 1 || dd < 0 || dd > 1 || dl + dd === 0) return false;
  // Easy and Normal are the same fight on levels I and II.
  const same =
    fightUnits(from.level, from.difficulty).join() === fightUnits(to.level, to.difficulty).join();
  return !same;
}
