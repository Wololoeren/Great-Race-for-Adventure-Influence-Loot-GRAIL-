/**
 * Meta-rule augmentations (MRAs): rule cards with their own deck. At the
 * start of every round the players draw new rules, 1 to 4 as chosen at
 * setup, which stay in play until the round ends; their effects add up.
 * Two rules that would cancel out (two Table sizes, or the same strength
 * moved twice) are never in play together. With the standard Table of 4,
 * the slot cards keep the Table between 2 and 7 cards.
 */

import type { Resource } from "./types";

/** The kinds of card a rule can double or halve the rewards of: by cost. */
export type RewardCost = "combat" | "attack" | "defense" | "power" | "pay";

/** A kind of treasure a rule names: one resource, or cards (Searches and draws). */
export type TreasureOf = "gold" | "building" | "valuable" | "cards";

export type AugmentationEffect =
  /** The Table holds `n` more (or fewer) cards. */
  | { kind: "slots"; n: number }
  /** Treasure of this kind piles up twice as fast: one resource, or cards
   * (Searches and draws). */
  | { kind: "treasure"; of: TreasureOf }
  /** At the end of the round, every card on the Table with treasure of this
   * kind gains it `times` more times, as if its rate came round again. */
  | { kind: "cache"; of: TreasureOf; times: number }
  /** Every reward of this resource on the cards is doubled. Not treasure,
   * dice, income steps or what is stolen. */
  | { kind: "reward"; res: Resource }
  /** The reward of this tier (0 easiest, 1 medium) of every card is doubled. */
  | { kind: "tier"; tier: 0 | 1 }
  /** Every Attack (or Power) strength cost is `n` higher. */
  | { kind: "strength"; cost: "attack" | "power"; n: 1 | -1 }
  /** Cards stay on the Table until the round ends: each player may resolve
   * each card once (as in Improved fairness). */
  | { kind: "standing" }
  /** Every tier of a Combat card gives `n` Stack tokens more. */
  | { kind: "combatStack"; n: 1 | 2 }
  /** The easiest tier of every three-tier card is closed. */
  | { kind: "closeTier" }
  /** The rewards of every tier with this cost are doubled (done twice) or
   * halved (amounts, rounded down, at least 1). Never the treasure. */
  | { kind: "costReward"; cost: RewardCost; double: boolean }
  /** At the end of the round, the whole Table is discarded and dealt anew. */
  | { kind: "replaceTable" }
  /** Fill each empty slot by drawing 2 cards: place one, discard the other. */
  | { kind: "chooseCard" }
  /** Pay 5 gold, 1 valuable or 3 building materials to resolve a second card in a turn. */
  | { kind: "extraCard" };

export interface Augmentation {
  /** Starts with "rule:", so the deck can hold cards and rules side by side. */
  id: string;
  name: string;
  /** The rule, in card text (":gold:" icons). */
  text: string;
  effect: AugmentationEffect;
  /** The big mark on the card face, with an optional icon. */
  badge: string;
  glyph?: string;
  /** Its picture in public/locations (scripts/make-card-art.py). */
  art: string;
}

/** Each rule card's picture, by its id after "rule:". */
const ART: Record<string, string> = {
  "slots+1": "rule_more_1",
  "slots+2": "rule_more_2",
  "slots+3": "rule_more_3",
  "slots-1": "rule_less_1",
  "slots-2": "rule_less_2",
  "rich-gold": "rule_gold",
  "rich-building": "rule_building",
  "rich-valuable": "rule_valuable",
  "rich-cards": "rule_cards",
  "double-gold": "rule_double_gold",
  "double-building": "rule_double_building",
  "double-valuable": "rule_double_valuable",
  "easy-double": "rule_tier_1",
  "medium-double": "rule_tier_2",
  "attack+1": "rule_attack_up",
  "attack-1": "rule_attack_down",
  "power+1": "rule_power_up",
  "power-1": "rule_power_down",
  "replace-table": "rule_replace",
  "shared-spoils": "rule_standing",
  "choose-card": "rule_choose",
  "combat-stack-1": "rule_stack_1",
  "combat-stack-2": "rule_stack_2",
  "close-tier": "rule_close",
  "combat-double": "rule_combat_up",
  "combat-half": "rule_combat_down",
  "attack-double": "rule_attackrew_up",
  "attack-half": "rule_attackrew_down",
  "defense-double": "rule_defense_up",
  "defense-half": "rule_defense_down",
  "power-double": "rule_powerrew_up",
  "power-half": "rule_powerrew_down",
  "pay-double": "rule_pay_up",
  "pay-half": "rule_pay_down",
  "extra-card": "rule_extra",
  "cache-gold": "rule_cache_gold",
  "cache-building": "rule_cache_building",
  "cache-valuable": "rule_cache_valuable",
  "cache-cards": "rule_cache_cards",
};

const A = (
  slug: string,
  name: string,
  effect: AugmentationEffect,
  text: string,
  badge: string,
  glyph?: string,
): Augmentation => ({ id: `rule:${slug}`, name, effect, text, badge, glyph, art: `cards/${ART[slug]}` });

/** The cards a cost rule names, in card text. */
const COST_CARDS: Record<RewardCost, [string, string | undefined]> = {
  combat: ["Combat card (a fight)", undefined],
  attack: [":attack: Attack strength card", "attack"],
  defense: ["Defense strength card", undefined],
  power: [":empower: Power strength card", "empower"],
  pay: [":pay: Pay card", "pay"],
};

/** How many more times a cache rule's treasure comes round. */
const CACHE = 3;

const cacheRule = (of: TreasureOf, name: string, what: string, glyph: string) =>
  A(
    `cache-${of}`,
    name,
    { kind: "cache", of, times: CACHE },
    `At the end of the round, every card on the Table with ${what} treasure gains its treasure ${CACHE} more times.`,
    `+${CACHE}`,
    glyph,
  );

const costRule = (slug: string, name: string, cost: RewardCost, double: boolean) =>
  A(
    `${cost}-${double ? "double" : "half"}`,
    name,
    { kind: "costReward", cost, double },
    double
      ? `The reward of every ${COST_CARDS[cost][0]} is doubled: do it twice. Not the treasure.`
      : `The reward of every ${COST_CARDS[cost][0]} is halved: every amount, rounded down but at least 1. Not the treasure.`,
    double ? "×2" : "½",
    COST_CARDS[cost][1],
  );

export const AUGMENTATIONS: Augmentation[] = [
  A("slots+1", "Scouts' Report", { kind: "slots", n: 1 }, "The Table holds 1 more card.", "+1"),
  A("slots+2", "Crossroads", { kind: "slots", n: 2 }, "The Table holds 2 more cards.", "+2"),
  A("slots+3", "Grand Expedition", { kind: "slots", n: 3 }, "The Table holds 3 more cards.", "+3"),
  A("slots-1", "Fog of War", { kind: "slots", n: -1 }, "The Table holds 1 card less.", "−1"),
  A("slots-2", "Mountain Pass", { kind: "slots", n: -2 }, "The Table holds 2 cards less.", "−2"),
  A(
    "rich-gold",
    "Gold Rush",
    { kind: "treasure", of: "gold" },
    ":gold: Gold treasure piles up twice as fast: +2 every turn.",
    "×2",
    "gold",
  ),
  A(
    "rich-building",
    "Quarry Boom",
    { kind: "treasure", of: "building" },
    ":building: Building material treasure piles up twice as fast: +2 every turn.",
    "×2",
    "building",
  ),
  A(
    "rich-valuable",
    "Gem Fever",
    { kind: "treasure", of: "valuable" },
    ":valuable: Valuable treasure piles up twice as fast: +2 every turn.",
    "×2",
    "valuable",
  ),
  A(
    "rich-cards",
    "Treasure Trove",
    { kind: "treasure", of: "cards" },
    "Card treasure piles up twice as fast: Searches grow by 2 every turn, draws by 2 every round.",
    "×2",
    "artifact",
  ),
  cacheRule("gold", "Tax Collector", ":gold: gold", "gold"),
  cacheRule("building", "Timber Drive", ":building: building material", "building"),
  cacheRule("valuable", "Gem Harvest", ":valuable: valuable", "valuable"),
  cacheRule("cards", "Lost Caravan", "card", "artifact"),
  A(
    "double-gold",
    "King's Bounty",
    { kind: "reward", res: "gold" },
    "Every :gold: gold reward is doubled. The cards on the Table show the doubled amounts.",
    "×2",
    "gold",
  ),
  A(
    "double-building",
    "Masons' Guild",
    { kind: "reward", res: "building" },
    "Every :building: building material reward is doubled. The cards on the Table show the doubled amounts.",
    "×2",
    "building",
  ),
  A(
    "double-valuable",
    "Jeweller's Eye",
    { kind: "reward", res: "valuable" },
    "Every :valuable: valuable reward is doubled. The cards on the Table show the doubled amounts.",
    "×2",
    "valuable",
  ),
  A(
    "easy-double",
    "Fortune's Favour",
    { kind: "tier", tier: 0 },
    "The easiest tier of every card gives double its reward.",
    "×2 I",
  ),
  A(
    "medium-double",
    "Hero's Blessing",
    { kind: "tier", tier: 1 },
    "The middle tier of every card gives double its reward.",
    "×2 II",
  ),
  A(
    "attack+1",
    "Fortified Garrisons",
    { kind: "strength", cost: "attack", n: 1 },
    "Every :attack: Attack strength cost is 1 higher.",
    "+1",
    "attack",
  ),
  A(
    "attack-1",
    "Battle Cry",
    { kind: "strength", cost: "attack", n: -1 },
    "Every :attack: Attack strength cost is 1 lower.",
    "−1",
    "attack",
  ),
  A(
    "power+1",
    "Magic Ward",
    { kind: "strength", cost: "power", n: 1 },
    "Every :empower: Power strength cost is 1 higher.",
    "+1",
    "empower",
  ),
  A(
    "power-1",
    "Ley Lines",
    { kind: "strength", cost: "power", n: -1 },
    "Every :empower: Power strength cost is 1 lower.",
    "−1",
    "empower",
  ),
  A(
    "replace-table",
    "Winds of Change",
    { kind: "replaceTable" },
    "At the end of the round, replace all cards on the Table. The treasure on them goes to the new cards in their slots.",
    "All",
  ),
  A(
    "shared-spoils",
    "Shared Spoils",
    { kind: "standing" },
    "Cards stay on the Table until the round ends. Each player may resolve each card once, and takes its treasure in full.",
    "Stay",
  ),
  A(
    "choose-card",
    "Seer's Choice",
    { kind: "chooseCard" },
    "When you fill the Table, draw 2 cards for each empty slot: place one and discard the other.",
    "2 → 1",
  ),
  A(
    "extra-card",
    "Forced March",
    { kind: "extraCard" },
    "Once per turn, you may pay 5 :gold:, 1 :valuable: or 3 :building: to resolve 1 more card.",
    "+1",
  ),
  A(
    "combat-stack-1",
    "Veteran Ranks",
    { kind: "combatStack", n: 1 },
    "Every tier of a Combat card (a fight) also gives a Stack token, on any unit in your army.",
    "+1",
  ),
  A(
    "combat-stack-2",
    "Legion's Muster",
    { kind: "combatStack", n: 2 },
    "Every tier of a Combat card (a fight) also gives 2 Stack tokens, on any units in your army.",
    "+2",
  ),
  A(
    "close-tier",
    "Trial by Fire",
    { kind: "closeTier" },
    "The easiest tier of every card is closed: resolve a harder tier, or fail.",
    "✕ I",
  ),
  costRule("combat-double", "Spoils of War", "combat", true),
  costRule("combat-half", "Scorched Earth", "combat", false),
  costRule("attack-double", "Bloodlust", "attack", true),
  costRule("attack-half", "Battle Fatigue", "attack", false),
  costRule("defense-double", "Stalwart Hearts", "defense", true),
  costRule("defense-half", "Broken Shields", "defense", false),
  costRule("power-double", "Arcane Surge", "power", true),
  costRule("power-half", "Mana Drought", "power", false),
  costRule("pay-double", "Merchant's Boon", "pay", true),
  costRule("pay-half", "Heavy Tariffs", "pay", false),
];

const BY_ID = new Map(AUGMENTATIONS.map((a) => [a.id, a]));

export function augmentation(id: string): Augmentation | undefined {
  return BY_ID.get(id);
}

export const isAugmentation = (id: string) => id.startsWith("rule:");

/** What kind of rule a card is, for the label under its name. */
export function augmentationKind(a: Augmentation): string {
  switch (a.effect.kind) {
    case "slots":
      return "Table size";
    case "treasure":
    case "cache":
      return "Treasure";
    case "reward":
      return "Rewards";
    case "tier":
      return "Blessing";
    case "closeTier":
      return "Challenge";
    case "combatStack":
      return "Combat";
    case "costReward":
      return "Rewards";
    case "strength":
      return a.effect.cost === "attack" ? "Attack strength" : "Power strength";
    case "replaceTable":
    case "standing":
      return "Table";
    case "chooseCard":
      return "Scouting";
    case "extraCard":
      return "Movement";
  }
}
