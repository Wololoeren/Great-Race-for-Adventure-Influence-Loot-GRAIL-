/**
 * Meta-rule augmentations (MRAs): cards in the adventure deck that change a
 * rule of the game instead of going on the Table.
 *
 * When one is flipped it becomes the **rule in play** and the app flips
 * another card into the slot. Only one rule is in play at a time: the next
 * MRA flipped replaces it. With the standard Table of 4, the slot cards keep
 * the Table between 2 and 7 cards.
 */

export type AugmentationEffect =
  /** The Table holds `n` more (or fewer) cards. */
  | { kind: "slots"; n: number }
  /** Treasure of this rate piles up twice as fast: resources per turn, cards per round. */
  | { kind: "treasure"; per: "turn" | "round" }
  /** The reward of this tier (0 easiest, 1 medium) of every three-tier card is doubled. */
  | { kind: "tier"; tier: 0 | 1 }
  /** Every Attack (or Power) strength cost is `n` higher. */
  | { kind: "strength"; cost: "attack" | "power"; n: 1 | -1 };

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
}

const A = (
  slug: string,
  name: string,
  effect: AugmentationEffect,
  text: string,
  badge: string,
  glyph?: string,
): Augmentation => ({ id: `rule:${slug}`, name, effect, text, badge, glyph });

export const AUGMENTATIONS: Augmentation[] = [
  A("slots+1", "Scouts' Report", { kind: "slots", n: 1 }, "The Table holds 1 more card.", "+1"),
  A("slots+2", "Crossroads", { kind: "slots", n: 2 }, "The Table holds 2 more cards.", "+2"),
  A("slots+3", "Grand Expedition", { kind: "slots", n: 3 }, "The Table holds 3 more cards.", "+3"),
  A("slots-1", "Fog of War", { kind: "slots", n: -1 }, "The Table holds 1 card less.", "−1"),
  A("slots-2", "Mountain Pass", { kind: "slots", n: -2 }, "The Table holds 2 cards less.", "−2"),
  A(
    "rich-resources",
    "Gold Rush",
    { kind: "treasure", per: "turn" },
    "Resource treasure piles up twice as fast: +2 every turn.",
    "×2",
    "resource",
  ),
  A(
    "rich-cards",
    "Treasure Trove",
    { kind: "treasure", per: "round" },
    "Card treasure piles up twice as fast: +2 every round.",
    "×2",
    "artifact",
  ),
  A(
    "easy-double",
    "Fortune's Favour",
    { kind: "tier", tier: 0 },
    "The easiest tier of every three-tier card gives double its reward.",
    "×2 I",
  ),
  A(
    "medium-double",
    "Hero's Blessing",
    { kind: "tier", tier: 1 },
    "The middle tier of every three-tier card gives double its reward.",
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
    case "tier":
      return "Blessing";
    case "strength":
      return a.effect.cost === "attack" ? "Attack strength" : "Power strength";
  }
}
