/**
 * The GRAIL card model.
 *
 * A card has 3 tiers. Each tier is a **cost** (what you must do) and the
 * **reward** you gain for it. The card also has one **treasure**: what it
 * gains for every turn (or round) it waits on the Table. Whoever picks the
 * card takes the treasure.
 *
 * See docs/RULES.md ("Card types") for how each cost and reward plays.
 */

export type Mode = "clash" | "coop";
export type Resource = "gold" | "building" | "valuable";
export type UnitTier = "bronze" | "silver" | "golden" | "azure";
export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Difficulty = "easy" | "normal" | "hard" | "impossible";

/** Card kinds a cost can ask you to discard from your Might & Magic hand. */
export type HandCard = "statistic" | "specialty" | "ability" | "artifact" | "spell" | "any";

/** Decks a reward can Search. */
export type SearchDeck = "artifact" | "spell" | "ability";
export type MagicSchool = "air" | "earth" | "fire" | "water";
export type ArtifactKind = "minor" | "major" | "relic";

/** What recruiting a unit costs: its full price, half or nothing. The
 * cards print half or free; a rule may move the price a step. */
export type Price = "full" | "half" | "free";

export type Cost =
  /** Fight neutral units on the Combat board: one cell of the difficulty table. */
  | { kind: "combat"; level: Level; difficulty: Difficulty }
  /** Attack strength: 2 or 3 units' Attack + 1 Attack die each, at least `power`. */
  | { kind: "attack"; units: 2 | 3; power: number }
  /** Defense strength: 2 or 3 units' Defense + 1 Attack die each, at least `power`. */
  | { kind: "defense"; units: 2 | 3; power: number }
  /** Power strength: Empower from cards discarded from hand + 1 Attack die. */
  | { kind: "power"; power: number }
  /** Pay resources. */
  | { kind: "pay"; res: Resource; n: number }
  /** Discard cards of a kind from your hand. */
  | { kind: "discard"; what: HandCard; n: number }
  /** Remove any cards in your hand or discard pile from the game. */
  | { kind: "remove"; n: 1 | 2 | 3 }
  /** Remove one named Ability card in your hand or discard pile from the
   * game. Every tier asks the same: they are choices, not steps. */
  | { kind: "removeAbility"; ability: string }
  /** Remove one of your units of this tier from your army. */
  | { kind: "sacrifice"; tier: Exclude<UnitTier, "azure"> }
  /** Fight a creature bank's guards (see banks.ts), `stacked` of them
   * carrying a Stack token. */
  | { kind: "bank"; bank: string; stacked: 1 | 2 | 4 };

export type Reward =
  | { kind: "resource"; res: Resource; n: number }
  /** Roll `n` dice and resolve `keep` of them (you choose which). */
  | { kind: "dice"; die: "resource" | "treasure"; n: number; keep: number }
  | { kind: "exp"; n: number }
  /** Search (`reveal`) the deck, `times` times. Reveal 1 is a plain draw.
   * `pile: "discard"`: the deck's discard pile instead. */
  | { kind: "search"; deck: SearchDeck; reveal: number; times: number; pile?: "discard" }
  /** Search the Spell deck for its first Expert Spell of a School of Magic
   * (a golden card's reward). */
  | { kind: "expertSpell"; school: MagicSchool }
  /** Sell an Artifact card from your hand for `gold` (a golden card's reward). */
  | { kind: "sellArtifact"; gold: number }
  /** Reveal `reveal` Artifact cards and buy any of them, at a price for each
   * kind of Artifact (a golden card's reward). */
  | { kind: "artifactShop"; reveal: number; prices: Record<ArtifactKind, number> }
  /** Draw cards from your Might & Magic deck. */
  | { kind: "draw"; n: number }
  /** Gain (positive) or lose Morale: a Morale token, as in the rulebook,
   * or a Morale card for players who opt in to the Morale decks. */
  | { kind: "morale"; positive: boolean; n: number }
  /** Search (3) your discard pile, `n` times: look at 3 cards of it and take
   * one into your hand. */
  | { kind: "recall"; n: number }
  /** Recruit (or reinforce) one of your faction's units of this tier. */
  | { kind: "recruit"; tier: Exclude<UnitTier, "azure">; price: Price; reinforce: boolean }
  /** Recruit one neutral unit of this tier, from `choices` revealed. */
  | { kind: "neutral"; tier: UnitTier; choices: number; price: Price }
  /** Search the neutral deck for one named unit and recruit it, with a
   * Stack token on it if `stacked`. */
  | { kind: "unit"; unit: string; price: Price; stacked?: boolean }
  /** Put Stack tokens on one of your units of this tier. */
  /** Stack tokens on a unit of this tier in your army; `orAzure`: a golden
   * or an azure unit; `orSilver`: a bronze or a silver unit. */
  | { kind: "stack"; tier: UnitTier | "any"; n: number; orAzure?: boolean; orSilver?: boolean }
  /** An Empowered Ability token: swap an Ability card for its Empowered version. */
  | { kind: "empowered"; n?: number }
  /** Swap `n` of your Statistic cards for their Empowered versions. */
  | { kind: "statistic"; n: 1 | 2 }
  /** A Statistic card: gain one, empower one from your hand (remove it,
   * gain it back Empowered), or gain an Empowered one. */
  | { kind: "statCard"; how: "gain" | "empower" | "empowered" }
  /** Visit a trading post: trade at the Trade Table, send resources, sell hand cards. */
  | { kind: "trade" }
  /** Visit a War Machine Factory: buy 1 war machine at its lower price. */
  | { kind: "warMachine" }
  /** Raise an income track `steps` steps (1 step: 5 gold, 2 building
   * materials or 1 valuable per Resource round). */
  | { kind: "mine"; res: Resource; steps: 1 | 2 }
  /** Raise an income track 1 step, with nothing paid at once (a golden
   * card's reward, not a mine). */
  | { kind: "income"; res: Resource }
  /** Permanent: +1 Hand limit. */
  | { kind: "handLimit" }
  /** +`n` Permanent card limit: the Permanent cards you may have in play
   * at once (1, by the rulebook). */
  | { kind: "permanentLimit"; n: 1 | 2 }
  /** Victory points, counted at the end of the game. */
  | { kind: "vp"; n: number }
  /** Clash: take `n` of a resource from each of `from` other players (from
   * your one rival twice over, with 2 players). They lose what they have,
   * if less. */
  | { kind: "steal"; res: Resource; n: number; from: 1 | 2 }
  /** Clash: lower another player's income track of a resource 1 step, and
   * raise yours 1 step. */
  | { kind: "stealIncome"; res: Resource }
  /** Pick another card from the Table this turn, so the cards just drawn
   * can be played. Given to every tier whose only reward is cards from your
   * own deck. */
  | { kind: "again" };

export interface CardTier {
  cost: Cost;
  reward: Reward[];
}

/** What a card gains while it waits on the Table: resources every turn, or
 * cards (an Artifact, a Spell, a card from your deck) every round. */
export interface Treasure {
  reward: Reward;
  per: "turn" | "round";
}

export type Family =
  | "mine"
  | "handLimit"
  | "permanentLimit"
  | "remove"
  | "ability"
  | "empowered"
  | "statistic"
  | "search"
  | "resources"
  | "experience"
  | "draw"
  | "morale"
  | "recall"
  | "recruit"
  | "neutral"
  | "unit"
  | "pandora"
  | "stack"
  | "trade"
  | "hoard"
  | "bank"
  | "victory"
  /** Clash only, and only when the players choose them at setup. */
  | "steal";

export interface Card {
  id: string;
  name: string;
  family: Family;
  /** Its picture in public/locations: a location from the rulebook, or
   * cards/<id> for art made for the card (scripts/make-card-art.py). */
  art: string;
  /** 3 tiers, easiest first (or 3 choices at one cost: `isChoice`). */
  tiers: CardTier[];
  /** Gained while the card waits on the Table. */
  treasure: Treasure;
  /** Lasts for the rest of the game (Hand limit, Permanent card limit). */
  permanent: boolean;
  modes: Mode[];
  /** Copies in the deck. Tuned in playtests. */
  copies: number;
}
