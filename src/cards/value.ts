import { STACKED_WEIGHT, bank } from "./banks";
import { fightWeight } from "./difficulty";
import { NEUTRAL_UNITS, UNIT_WORTH } from "./units";
import type { Cost, HandCard, Resource, Reward, SearchDeck, UnitTier } from "./types";

/**
 * The balance model, in gold-equivalents ("gp").
 *
 * Anchors:
 * - 1 :building: ≈ 2 gold, 1 :valuable: ≈ 6 gold;
 * - the official Tree of Knowledge trades 10 gold for 2 experience, so
 *   1 :experience: ≈ 5 gold;
 * - a unit is worth its recruit cost: bronze ≈ 5, silver ≈ 13, golden ≈ 20,
 *   azure ≈ 45 (see units.ts), and a Stack token on a unit about the same;
 * - an income step pays 5 gold, 2 building materials or 1 valuable per
 *   Resource round.
 *
 * Every number here is a playtest dial. Change a value and the balance test
 * reports every card that drifts out of line.
 */

export const RES: Record<Resource, number> = { gold: 1, building: 2, valuable: 6 };

/** Search (n): seeing more cards is worth more, and Search (6) a lot more. */
const SEARCH: Record<SearchDeck, Record<number, number>> = {
  artifact: { 1: 5, 2: 7, 3: 8.5, 4: 10, 5: 11.5, 6: 15 },
  spell: { 1: 4, 2: 6, 3: 7, 4: 8.5, 5: 10, 6: 13 },
  ability: { 1: 5, 2: 7, 3: 8.5, 4: 10, 5: 11.5, 6: 15 },
};
export const searchValue = (deck: SearchDeck, reveal: number) => SEARCH[deck][reveal] ?? NaN;

const REINFORCE = { bronze: 3, silver: 6, golden: 10 } as const;
/** A Stack token: about the unit's worth, but a golden unit's token is a big
 * prize, so it asks for a hard cost. "Golden or azure" adds a little. */
const STACK: Record<UnitTier, number> = { bronze: 5, silver: 13, golden: 30, azure: 45 };
const STACK_OR_AZURE = 40;
const PRICE = { full: 0.15, half: 0.5, free: 1 } as const;
/** An income step, counted as about three Resource rounds of income. */
const INCOME_STEP: Record<Resource, number> = { gold: 15, building: 12, valuable: 18 };
/** A steal is worth more than the same gain: a rival loses it too. */
export const STEAL_SWING = 1.4;
/** Picking the exact unit you want beats a random one of its tier. */
const NAMED_BONUS = 1.1;

export function rewardValue(r: Reward): number {
  switch (r.kind) {
    case "resource":
      return RES[r.res] * r.n;
    case "dice":
      return r.die === "resource"
        ? r.keep * 5 + (r.n - r.keep) * 1
        : r.keep * 7 + (r.n - r.keep) * 1.5;
    case "exp":
      return 5 * r.n;
    case "search":
      return searchValue(r.deck, r.reveal) * r.times;
    // Golden cards only: rough figures, outside the balance test.
    case "expertSpell":
      // A Spell of your choice of School, and an Expert one.
      return searchValue("spell", 5);
    case "sellArtifact":
      // The gold, less the Artifact given up (one you chose not to keep).
      return r.gold - 2;
    case "artifactShop":
      // The Artifacts are paid for: the choice is the prize.
      return 6;
    case "draw":
      return 2.5 * r.n;
    case "morale":
      return (r.positive ? 4 : -4) * r.n;
    case "recall":
      return 4 * r.n;
    case "recruit":
      return (r.reinforce ? REINFORCE[r.tier] : UNIT_WORTH[r.tier]) * PRICE[r.price];
    case "neutral":
      return UNIT_WORTH[r.tier] * PRICE[r.price] * (1 + 0.08 * (r.choices - 2));
    case "unit":
      return (
        NEUTRAL_UNITS[r.unit].cost * PRICE[r.price] * NAMED_BONUS +
        (r.stacked ? UNIT_WORTH[NEUTRAL_UNITS[r.unit].tier] : 0)
      );
    case "stack":
      // "any": a rule's bonus token, outside the balance test; priced as
      // silver, as is a bronze-or-silver one.
      return (r.orAzure ? STACK_OR_AZURE : STACK[r.tier === "any" || r.orSilver ? "silver" : r.tier]) * r.n;
    case "empowered":
      return 20 * (r.n ?? 1);
    case "statistic":
      return 15 * r.n;
    case "statCard":
      // Golden cards only: rough figures, outside the balance test.
      return r.how === "gain" ? 8 : r.how === "empower" ? 15 : 20;
    case "trade":
      return 4;
    case "warMachine":
      // One war machine at the low price: a small saving, once.
      return 4;
    case "mine":
      return INCOME_STEP[r.res] * r.steps;
    case "income":
      return INCOME_STEP[r.res];
    case "handLimit":
      return 20;
    case "permanentLimit":
      // A second War Machine or School of Magic beside the first: strong.
      return 25 * r.n;
    case "steal":
      return RES[r.res] * r.n * r.from * STEAL_SWING;
    case "stealIncome":
      return INCOME_STEP[r.res] * STEAL_SWING;
    case "again":
      // It makes the cards drawn playable, which the draw's value already
      // assumes; the second card is paid for as usual.
      return 0;
    case "vp":
      // Not traded for anything else, so outside the balance model: a
      // rough figure for reports only.
      return 12 * r.n;
  }
}

export function rewardsValue(rs: Reward[]): number {
  return rs.reduce((sum, r) => sum + rewardValue(r), 0);
}

/* ------------------------------------------------------------- targets */

/** What a tier should pay, by its cost. */

const ATTACK2: Record<number, number> = {
  3: 4, 4: 5, 5: 7, 6: 9, 7: 12, 8: 16, 9: 21, 10: 27, 11: 34, 12: 42, 13: 50,
};
/** Defense strength with 3 units. A unit's Defense is 0 to 3 (its Attack
 * goes to 8), so each point is worth more than a point of Attack: 3 units
 * reach 12 at the very best, without Stack tokens. */
const DEFENSE3: Record<number, number> = {
  1: 4, 2: 5, 3: 6.5, 4: 8, 5: 10, 6: 13, 7: 16, 8: 20, 9: 24, 10: 28, 11: 34, 12: 40, 13: 46, 14: 52,
};
const POWER: Record<number, number> = { 1: 3, 2: 6, 3: 9, 4: 13, 5: 18, 6: 24, 7: 31, 8: 39 };
const HAND_CARD: Record<HandCard, number> = {
  statistic: 3,
  spell: 3,
  ability: 5,
  specialty: 5,
  artifact: 7,
  any: 2.5,
};

/** Paying is a conversion, so it earns a 30% premium plus a little for the turn spent. */
const premium = (paid: number) => 1.3 * paid + 2;

export function costTarget(c: Cost): number {
  switch (c.kind) {
    case "combat":
      return 6 + 3.5 * fightWeight(c.level, c.difficulty);
    case "attack": {
      // A third unit adds its Attack and a die: about 3 more strength. But
      // early on you may only have 2 units, so a 3-unit test is never worth
      // less than a 2-unit test of 4.
      const t = c.units === 3 ? Math.max(c.power - 3, Math.min(c.power, 4)) : c.power;
      return ATTACK2[t] ?? NaN;
    }
    case "defense":
      // One unit fewer is about one point less to reach.
      return DEFENSE3[c.units === 3 ? c.power : c.power + 1] ?? NaN;
    case "power":
      return POWER[c.power] ?? NaN;
    case "pay":
      return premium(RES[c.res] * c.n);
    case "discard":
      return premium(HAND_CARD[c.what] * c.n);
    case "remove":
      // Thinning your deck of weak cards is half the reward already, so
      // the card only adds a little.
      return 3 + 2 * c.n;
    case "removeAbility":
      // One Ability card, but exactly that one: few players have it, so
      // the card pays well when they do.
      return 15;
    case "sacrifice":
      return premium(UNIT_WORTH[c.tier]);
    case "bank":
      return 6 + 3.5 * (bank(c.bank).weight + STACKED_WEIGHT * c.stacked);
  }
}

/** A tier is fair when its reward is within this share of its target. */
export const BALANCE_RANGE = { min: 0.75, max: 1.3 } as const;
