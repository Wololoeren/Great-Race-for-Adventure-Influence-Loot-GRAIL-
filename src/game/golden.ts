import { rewardText } from "@/cards/text";
import type { Card, Cost, Resource, Reward } from "@/cards/types";
import { rngFor, sample } from "@/lib/rng";

/**
 * Coop's golden cards, beside the Table: the ones chosen at setup. (The
 * Neutral Horde beside them is the final battle, not a golden card; see
 * coop.ts.)
 *
 * There are ten rewards, and each comes in four costs:
 * - **Pay:** 5 gold, 3 building materials or 1 valuable (`GOLDEN_BASE`); each
 *   use raises that price by as much again, for that card and resource only.
 * - **Attack, Defense or Power strength:** a test of three tiers
 *   (`STRENGTH_BASE`), each giving the same reward; each win raises that tier
 *   by `STRENGTH_STEP`, for that card only. The tiers are three ways to pay,
 *   like the three resources.
 *
 * Most give the same reward on every tier. The Artifact Merchant, Mage
 * Guild, War Academy, Alchemical Shop, Imperial Treasury and Pillar of
 * Prowess give one reward per tier (`tiers`): the price paid, or the tier
 * won, picks which.
 *
 * The ids of the Mage Guild ("spells") and the War Academy ("abilities")
 * come from their first rewards; they stay, so saved games still load.
 */

export type GoldenKind =
  | "renown"
  | "maelstrom"
  | "bazaar"
  | "artifacts"
  | "spells"
  | "abilities"
  | "alchemy"
  | "experience"
  | "income"
  | "statistics";
export type StrengthCost = "attack" | "defense" | "power";
export type GoldenCost = "pay" | StrengthCost;

/** A golden card: its reward's id, with the strength after it for a
 * strength version ("renown-attack"); the paid version is the reward alone. */
export type GoldenId = GoldenKind | `${GoldenKind}-${StrengthCost}`;

export interface Golden {
  id: GoldenId;
  kind: GoldenKind;
  cost: GoldenCost;
  name: string;
  /** The name with its cost, where the paid one has the same name. */
  label: string;
  /** A picture in public/locations. */
  art: string;
  /** What one use gives, counted in the player's rewards; null for the
   * Altar (victory points, counted apart) and the Maelstrom (it changes the
   * Table). */
  reward: Reward | null;
  /** A reward for each tier instead (gold, building materials, valuables
   * for a paid one; tier I, II, III for a strength one). */
  tiers?: readonly [Reward, Reward, Reward];
  /** The reward in card text. */
  text: string;
}

/** What a paid golden card costs the first time, in each resource. */
export const GOLDEN_BASE: Record<Resource, number> = { gold: 5, building: 3, valuable: 1 };

/** A strength golden card's three tiers the first time, easiest first. */
export const STRENGTH_BASE: Record<StrengthCost, readonly [number, number, number]> = {
  attack: [6, 9, 12],
  defense: [3, 4, 5],
  power: [3, 4, 5],
};

/** Every win at a strength golden card's tier raises that tier this much. */
export const STRENGTH_STEP = 2;

/** Attack and Defense golden tests use this many units. */
export const STRENGTH_UNITS = 2;

export const STRENGTH_COSTS: StrengthCost[] = ["attack", "defense", "power"];
export const COST_NAME: Record<GoldenCost, string> = {
  pay: "Pay",
  attack: "Attack",
  defense: "Defense",
  power: "Power",
};

const KINDS: Omit<Golden, "id" | "cost" | "label">[] = [
  { kind: "renown", name: "Altar of Renown", art: "grail", reward: null, text: "1 Victory point" },
  { kind: "maelstrom", name: "Maelstrom", art: "whirlpool", reward: null, text: "Replace 2 cards on the Table" },
  {
    kind: "bazaar",
    name: "Grand Bazaar",
    art: "cards/harbour-market",
    reward: { kind: "trade" },
    text: "Visit a Trading Post :trade:",
  },
  {
    kind: "artifacts",
    name: "Artifact Merchant",
    art: "black_market",
    reward: null,
    tiers: [
      { kind: "sellArtifact", gold: 5 },
      { kind: "artifactShop", reveal: 4, prices: { minor: 3, major: 5, relic: 7 } },
      { kind: "search", deck: "artifact", reveal: 5, times: 1, pile: "discard" },
    ],
    text: "Tier I: sell an :artifact: Artifact from your hand for 5 :gold:. Tier II: reveal 4 :artifact: and buy any of them, a Minor one for 3 :gold:, a Major one for 5 :gold:, a Relic for 7 :gold:. Tier III: Search (5) the :artifact: Artifact discard pile",
  },
  {
    kind: "spells",
    name: "Mage Guild",
    art: "cards/mage-tower",
    reward: null,
    tiers: [
      { kind: "expertSpell", school: "water" },
      { kind: "expertSpell", school: "earth" },
      { kind: "expertSpell", school: "air" },
    ],
    text: "The first Expert Spell in the Spell deck: Water on tier I, Earth on tier II, Air on tier III",
  },
  {
    kind: "abilities",
    name: "War Academy",
    art: "cards/war-college",
    reward: null,
    tiers: [
      { kind: "neutral", tier: "bronze", choices: 2, price: "half" },
      { kind: "neutral", tier: "silver", choices: 2, price: "half" },
      { kind: "neutral", tier: "golden", choices: 2, price: "half" },
    ],
    text: "Recruit a neutral unit at half price: :bronze: on tier I, :silver: on tier II, :golden: on tier III",
  },
  {
    kind: "alchemy",
    name: "Alchemical Shop",
    art: "cards/alchemists-lab",
    reward: null,
    tiers: [
      { kind: "search", deck: "spell", reveal: 3, times: 1 },
      { kind: "search", deck: "artifact", reveal: 2, times: 1 },
      { kind: "search", deck: "ability", reveal: 2, times: 1 },
    ],
    text: "Search (3) Spells on tier I, Search (2) :artifact: Artifacts on tier II, Search (2) :skill: Abilities on tier III",
  },
  { kind: "experience", name: "Library of Lore", art: "library", reward: { kind: "exp", n: 1 }, text: "1 :experience:" },
  {
    kind: "income",
    name: "Imperial Treasury",
    art: "cards/royal-charter",
    reward: null,
    tiers: [
      { kind: "income", res: "gold" },
      { kind: "income", res: "building" },
      { kind: "income", res: "valuable" },
    ],
    text: "Income +1 step: :gold: on tier I, :building: on tier II, :valuable: on tier III",
  },
  {
    kind: "statistics",
    name: "Pillar of Prowess",
    art: "cards/hall-of-legends",
    reward: null,
    tiers: [
      { kind: "statCard", how: "gain" },
      { kind: "statCard", how: "empower" },
      { kind: "statCard", how: "empowered" },
    ],
    text: "A Statistic card: gain one on tier I, empower one from your hand on tier II, gain an Empowered one on tier III",
  },
];

export const GOLDEN: Golden[] = KINDS.flatMap((k) => [
  { ...k, id: k.kind, cost: "pay" as const, label: k.name },
  ...STRENGTH_COSTS.map((cost) => ({
    ...k,
    id: `${k.kind}-${cost}` as GoldenId,
    cost,
    label: `${k.name} (${COST_NAME[cost]})`,
  })),
]);

/** The Maelstrom replaces this many cards (fewer if the Table has fewer). */
export const MAELSTROM_CARDS = 2;

export const GOLDEN_IDS = GOLDEN.map((g) => g.id);

export function golden(id: GoldenId): Golden {
  return GOLDEN.find((g) => g.id === id)!;
}

/** What a golden card gives at a tier (for a paid one, the tier of the
 * resource paid): that tier's reward, or the card's one reward. */
export function goldenReward(id: GoldenId, tier: number): Reward | null {
  const g = golden(id);
  return g.tiers ? g.tiers[tier] : g.reward;
}

/** That reward in card text. */
export function goldenText(id: GoldenId, tier: number): string {
  const g = golden(id);
  return g.tiers ? rewardText(g.tiers[tier]) : g.text;
}

/** A paid golden card's three prices, in tier order. */
export const RESOURCES: Resource[] = ["gold", "building", "valuable"];

/** A golden card's three tiers the first time: its prices in gold, building
 * materials and valuables, or its strength tests. */
export function goldenBase(id: GoldenId): number[] {
  const { cost } = golden(id);
  return cost === "pay" ? RESOURCES.map((r) => GOLDEN_BASE[r]) : [...STRENGTH_BASE[cost]];
}

/** A golden card as a card, to draw it like the Table's: its tiers cost
 * `numbers` (the three prices, or the three tests), each giving the card's
 * reward (or its own). Without numbers, as it starts the game. */
export function goldenAsCard(id: GoldenId, numbers: number[] = goldenBase(id)): Card {
  const g = golden(id);
  const cost = g.cost;
  const costs = numbers.map(
    (n, i): Cost =>
      cost === "pay"
        ? { kind: "pay", res: RESOURCES[i], n }
        : cost === "power"
          ? { kind: "power", power: n }
          : { kind: cost, units: STRENGTH_UNITS, power: n },
  );
  return {
    id,
    name: g.name,
    family: "victory",
    art: g.art,
    tiers: costs.map((c, i) => {
      const r = goldenReward(id, i);
      return { cost: c, reward: r ? [r] : [] };
    }),
    treasure: { reward: { kind: "resource", res: "gold", n: 1 }, per: "turn" },
    permanent: false,
    modes: ["coop"],
    copies: 0,
  };
}

/** The line under a golden card's tiers: how its price rises. */
export function goldenFooter(id: GoldenId): string {
  return golden(id).cost === "pay"
    ? `Each use raises that price by ${RESOURCES.map((r) => `${GOLDEN_BASE[r]} :${r}:`).join(", ")}`
    : `Each win raises that tier by ${STRENGTH_STEP}`;
}

/** `n` golden cards drawn at random for a game, the same for the same seed. */
export function randomGolden(seed: string, n: number): GoldenId[] {
  return sample(rngFor(seed, "golden"), GOLDEN_IDS, n);
}
