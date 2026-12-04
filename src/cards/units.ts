import type { UnitTier } from "./types";

/**
 * Unit worth, in gold. Neutral and faction units of a tier cost about the
 * same: bronze ≈ 5, silver ≈ 13, golden ≈ 20 (your estimate), azure ≈ 45
 * (the median of the azure units in Homm3BGSim's units_ark6.csv).
 */
export const UNIT_WORTH: Record<UnitTier, number> = { bronze: 5, silver: 13, golden: 20, azure: 45 };

export interface NeutralUnit {
  name: string;
  tier: UnitTier;
  /** Recruit cost in gold, from Homm3BGSim's units_ark6.csv. */
  cost: number;
}

/** Neutral units a card can send you to find by name. */
export const NEUTRAL_UNITS: Record<string, NeutralUnit> = {
  halflings: { name: "Halflings", tier: "bronze", cost: 5 },
  rogues: { name: "Rogues", tier: "bronze", cost: 5 },
  dragonFlies: { name: "Dragon Flies", tier: "bronze", cost: 7 },
  /** The Griffin Conservatory's prize: a bronze unit of the neutral deck. */
  griffins: { name: "Griffins", tier: "bronze", cost: 7 },
  sharpshooters: { name: "Sharpshooters", tier: "silver", cost: 10 },
  nomads: { name: "Nomads", tier: "silver", cost: 10 },
  mummies: { name: "Mummies", tier: "silver", cost: 8 },
  magi: { name: "Magi", tier: "silver", cost: 11 },
  genies: { name: "Genies", tier: "silver", cost: 11 },
  trolls: { name: "Trolls", tier: "golden", cost: 13 },
  enchanters: { name: "Enchanters", tier: "golden", cost: 16 },
  diamondGolems: { name: "Diamond Golems", tier: "golden", cost: 16 },
  archangels: { name: "Archangels", tier: "golden", cost: 29 },
  crystalDragons: { name: "Crystal Dragons", tier: "azure", cost: 46 },
};
