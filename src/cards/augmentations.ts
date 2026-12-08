/**
 * Meta-rule augmentations (MRAs): rule cards with their own deck. At the
 * start of every round the players draw new rules, 1 to 4 as chosen at
 * setup, which stay in play until the round ends; their effects add up.
 * Two rules that would cancel out (two Table sizes, or the same strength
 * moved twice) are never in play together. With the standard Table of 4,
 * the slot cards keep the Table between 2 and 7 cards.
 */

import type { Resource } from "./types";

export type AugmentationEffect =
  /** The Table holds `n` more (or fewer) cards. */
  | { kind: "slots"; n: number }
  /** Treasure of this kind piles up twice as fast: one resource, or cards
   * (Searches and draws). */
  | { kind: "treasure"; of: "gold" | "building" | "valuable" | "cards" }
  /** Every reward of this resource on the cards is doubled. Not treasure,
   * dice, income steps or what is stolen. */
  | { kind: "reward"; res: Resource }
  /** The reward of this tier (0 easiest, 1 medium) of every card is doubled. */
  | { kind: "tier"; tier: 0 | 1 }
  /** Every Attack (or Power) strength cost is `n` higher. */
  | { kind: "strength"; cost: "attack" | "power"; n: 1 | -1 }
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
  "choose-card": "rule_choose",
  "extra-card": "rule_extra",
};

const A = (
  slug: string,
  name: string,
  effect: AugmentationEffect,
  text: string,
  badge: string,
  glyph?: string,
): Augmentation => ({ id: `rule:${slug}`, name, effect, text, badge, glyph, art: `cards/${ART[slug]}` });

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
    "At the end of the round, replace all cards on the Table. The treasure on them is lost.",
    "All",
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
      return "Treasure";
    case "reward":
      return "Rewards";
    case "tier":
      return "Blessing";
    case "strength":
      return a.effect.cost === "attack" ? "Attack strength" : "Power strength";
    case "replaceTable":
      return "Table";
    case "chooseCard":
      return "Scouting";
    case "extraCard":
      return "Movement";
  }
}
