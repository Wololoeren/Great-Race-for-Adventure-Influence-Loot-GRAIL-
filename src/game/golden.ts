import type { Resource, Reward } from "@/cards/types";
import { rngFor, sample } from "@/lib/rng";

/**
 * Coop's golden cards, beside the Table: the ones chosen at setup. (The
 * Neutral Horde beside them is the final battle, not a golden card; see
 * coop.ts.) Most are paid for with 5 gold, 3 building materials or 1
 * valuable (`GOLDEN_BASE`), and each use raises that price by as much again,
 * for that card and resource only. The strength cards (`test`) are won with
 * an Attack, Defense or Power strength test instead: three tiers, and every
 * win raises all three by `STRENGTH_STEP`.
 */

export type GoldenId =
  | "renown"
  | "maelstrom"
  | "bazaar"
  | "artifacts"
  | "spells"
  | "abilities"
  | "experience"
  | "attack"
  | "defense"
  | "power";

/** A strength golden card: three tiers of a strength test, easiest first. */
export interface StrengthTest {
  cost: "attack" | "defense" | "power";
  /** The tiers' numbers the first time. */
  base: readonly [number, number, number];
  /** What each tier gives. */
  rewards: readonly [Reward, Reward, Reward];
}

export interface Golden {
  id: GoldenId;
  name: string;
  /** The banner on its art. */
  type: string;
  /** A picture in public/locations. */
  art: string;
  /** What one use gives, counted in the player's rewards; null for the
   * Maelstrom, which changes the Table instead, and for the strength cards,
   * whose reward is by tier. */
  reward: Reward | null;
  /** The reward in card text. */
  text: string;
  /** A strength card: won with a test, not paid for. */
  test?: StrengthTest;
}

/** Every win at a strength golden card raises its three numbers this much. */
export const STRENGTH_STEP = 2;

const VP: StrengthTest["rewards"] = [
  { kind: "vp", n: 1 },
  { kind: "vp", n: 2 },
  { kind: "vp", n: 3 },
];

/** What a golden card costs the first time, in each resource. */
export const GOLDEN_BASE: Record<Resource, number> = { gold: 5, building: 3, valuable: 1 };

export const GOLDEN: Golden[] = [
  {
    id: "renown",
    name: "Altar of Renown",
    type: "Buy victory points",
    art: "grail",
    reward: { kind: "vp", n: 1 },
    text: "1 Victory point",
  },
  {
    id: "maelstrom",
    name: "Maelstrom",
    type: "Clear the Table",
    art: "whirlpool",
    reward: null,
    text: "Replace 2 cards on the Table",
  },
  {
    id: "bazaar",
    name: "Grand Bazaar",
    type: "Trade",
    art: "cards/harbour-market",
    reward: { kind: "trade" },
    text: "Visit a Trading Post :trade:",
  },
  {
    id: "artifacts",
    name: "Artifact Merchant",
    type: "Artifacts",
    art: "black_market",
    reward: { kind: "search", deck: "artifact", reveal: 2, times: 1 },
    text: "Search (2) :artifact: Artifacts",
  },
  {
    id: "spells",
    name: "Mage Guild",
    type: "Spells",
    art: "cards/mage-tower",
    reward: { kind: "search", deck: "spell", reveal: 3, times: 1 },
    text: "Search (3) Spells",
  },
  {
    id: "abilities",
    name: "War Academy",
    type: "Abilities",
    art: "cards/war-college",
    reward: { kind: "search", deck: "ability", reveal: 2, times: 1 },
    text: "Search (2) :skill: Abilities",
  },
  {
    id: "experience",
    name: "Library of Lore",
    type: "Experience",
    art: "library",
    reward: { kind: "exp", n: 1 },
    text: "1 :experience:",
  },
  {
    id: "attack",
    name: "Colosseum",
    type: "Attack strength",
    art: "cards/gladiator-pit",
    reward: null,
    text: "Victory points",
    test: { cost: "attack", base: [6, 9, 12], rewards: VP },
  },
  {
    id: "defense",
    name: "Bulwark",
    type: "Defense strength",
    art: "cards/shield-wall",
    reward: null,
    text: "Victory points",
    test: { cost: "defense", base: [3, 4, 5], rewards: VP },
  },
  {
    id: "power",
    name: "Arcane Nexus",
    type: "Power strength",
    art: "cards/mana-vortex",
    reward: null,
    text: "Victory points",
    test: { cost: "power", base: [3, 4, 5], rewards: VP },
  },
];

/** The Maelstrom replaces this many cards (fewer if the Table has fewer). */
export const MAELSTROM_CARDS = 2;

export const GOLDEN_IDS = GOLDEN.map((g) => g.id);

export function golden(id: GoldenId): Golden {
  return GOLDEN.find((g) => g.id === id)!;
}

/** `n` golden cards drawn at random for a game, the same for the same seed. */
export function randomGolden(seed: string, n: number): GoldenId[] {
  return sample(rngFor(seed, "golden"), GOLDEN_IDS, n);
}
