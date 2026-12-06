import type { Resource, Reward } from "@/cards/types";
import { rngFor, sample } from "@/lib/rng";

/**
 * Coop's golden cards, beside the Table: the ones chosen at setup. (The
 * Neutral Horde beside them is the final battle, not a golden card; see
 * coop.ts.) Each is paid for with
 * 5 gold, 3 building materials or 1 valuable (`GOLDEN_BASE`), and each use
 * raises that price by as much again, for that card and resource only.
 */

export type GoldenId = "renown" | "maelstrom" | "bazaar" | "artifacts" | "spells" | "abilities";

export interface Golden {
  id: GoldenId;
  name: string;
  /** The banner on its art. */
  type: string;
  /** A picture in public/locations. */
  art: string;
  /** What one use gives, counted in the player's rewards; null for the
   * Maelstrom, which changes the Table instead. */
  reward: Reward | null;
  /** The reward in card text. */
  text: string;
}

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
