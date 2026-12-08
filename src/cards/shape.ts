import { fightUnits } from "./difficulty";
import { NEUTRAL_UNITS } from "./units";
import { BALANCE_RANGE, RES, costTarget, rewardValue, rewardsValue, searchValue } from "./value";
import type { Cost, Resource, Reward, SearchDeck, UnitTier } from "./types";

/**
 * Shapers turn a tier's cost into rewards that read naturally: "2
 * experience and 3 gold", not "11 gp of stuff".
 *
 * A card names its shape (what kind of reward it gives) and its cost ladder;
 * the shape fills each tier up to that tier's target value, topping up with
 * a few resources when the main reward comes in steps too coarse to land on
 * it. The result is ordinary card data.
 */

export type Shape =
  | { f: "gold" }
  | { f: "building" }
  | { f: "valuable" }
  | { f: "mixed" }
  /** One resource per tier: gold, then building materials, then valuables. */
  | { f: "windmill" }
  | { f: "resourceDice" }
  | { f: "treasureDice" }
  /** Experience: as much as the tier is worth, or `levels[tier]` set by
   * hand, the rest topped up. */
  | { f: "exp"; levels?: number[] }
  /** Search (`reveal`) a deck once, twice or three times. `curse` adds a
   * Negative Morale card and a richer reward. */
  | { f: "search"; deck: SearchDeck; reveal: number; curse?: boolean }
  | { f: "draw"; extra: "gold" | "recall" | "exp" | "morale" }
  | { f: "morale" }
  | { f: "moraleRisk" }
  /** Search (3) your discard pile, mixed with card draws: `lead` says which
   * a small tier gives. */
  | { f: "recall"; lead: "search" | "draw" }
  | { f: "recruit"; reinforce: boolean; price: "half" | "free" }
  /** Reveal `choices` neutral units, recruit 1. With `azureFull`, the hardest
   * tier is an azure unit at full price, and nothing more. */
  | { f: "neutral"; choices: number; azureFull?: boolean }
  /** Find a named neutral unit (see units.ts): one per tier, so the card
   * can climb bronze, silver, golden. An azure unit is never free. */
  | { f: "unit"; units: string[] }
  /** A Stack token on a bronze, then silver, then golden unit; `azure`: the
   * last tier is a golden or azure unit (only on the hardest cards). */
  | { f: "stack"; azure?: boolean }
  | { f: "trade" }
  /** A War Machine Factory visit, then `with`'s rewards for what the
   * tier has left to pay. */
  | { f: "warMachine"; with: Shape }
  | { f: "hoard"; reveal: number }
  /** A mine: tier I loots its stock (resources of its kind), tier II takes
   * the mine and tier III takes it with a little more. */
  | { f: "mine"; res: Resource; steps: 1 | 2 }
  | { f: "handLimit" }
  /** +1 Permanent card limit; with `two`, +2 on the hardest tier. */
  | { f: "permanentLimit"; two?: boolean }
  | { f: "empowered" }
  /** Swap 1 or 2 Statistic cards for their Empowered versions. */
  | { f: "statistic" }
  /** Rewards set by hand, one list per tier (creature banks, which follow
   * the board game's bank cards). Never topped up. */
  | { f: "fixed"; tiers: Reward[][] }
  /** Victory points: 1, 2, 3 by tier, or 2, 3, 4 on a rare card whose
   * challenges are a step harder (Far, Near, Centre). Never topped up. */
  | { f: "vp"; rare: boolean };

/** The resource a tier's cost pays, if any: its reward never gives it back. */
export type Paid = Resource | null;

const res = (r: Resource, n: number): Reward => ({ kind: "resource", res: r, n });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** One income step, paid at once when you take a mine. */
const STEP_NOW: Record<Resource, number> = { gold: 5, building: 2, valuable: 1 };

/** At most 4 dice in a roll; anything bigger is paid in resources instead. */
const MAX_KEEP = 3;
/** The board game has only 3 Treasure dice: roll 3, resolve 2 at most. */
export const TREASURE_DICE = 3;

/**
 * Experience moves the level track fast, so a tier gives at most 3. Only a
 * very hard fight against golden or azure units may give 4.
 */
export function maxExp(cost: Cost): number {
  if (cost.kind !== "combat") return 3;
  const big = fightUnits(cost.level, cost.difficulty).some((t) => t === "golden" || t === "azure");
  return big && costTarget(cost) >= 40 ? 4 : 3;
}

/** Top up with whatever resources are left: valuables for big change, then
 * gold, or building materials when the card is paid in gold. Never the
 * resource the card was paid in. Change under 1.5 gp is left out. */
function topUp(rest: number, paid: Paid): Reward[] {
  if (rest < 1.5) return [];
  if (rest >= RES.valuable + 2 && paid !== "valuable") {
    const v = Math.floor(rest / RES.valuable);
    return [res("valuable", v), ...topUp(rest - RES.valuable * v, paid)];
  }
  if (paid === "gold") return [res("building", Math.max(1, Math.round(rest / 2)))];
  return [res("gold", Math.round(rest))];
}

/** Adds up repeated resources: "2 :valuable:", not "1 :valuable: and 1 :valuable:". */
function merge(rewards: Reward[]): Reward[] {
  const out: Reward[] = [];
  for (const r of rewards) {
    const same = r.kind === "resource" && out.find((o) => o.kind === "resource" && o.res === r.res);
    if (same && same.kind === "resource" && r.kind === "resource") same.n += r.n;
    else out.push({ ...r });
  }
  return out;
}

function fill(main: Reward[], target: number, paid: Paid): Reward[] {
  return merge([...main, ...topUp(target - rewardsValue(main), paid)]);
}

/** The best single reward from `options` that does not overshoot `target`
 * by more than 15%. Falls back to the cheapest. */
function bestUnder(options: Reward[], target: number): Reward {
  const fits = options.filter((o) => rewardValue(o) <= target * 1.15);
  if (fits.length === 0) return options.reduce((a, b) => (rewardValue(a) <= rewardValue(b) ? a : b));
  return fits.reduce((a, b) => (rewardValue(a) >= rewardValue(b) ? a : b));
}

/** The Search size to use: a plain draw (reveal 1) when even one Search of
 * this size would pay far more than a cheap tier asks. */
function revealFor(deck: SearchDeck, reveal: number, target: number): number {
  return searchValue(deck, reveal) > target * BALANCE_RANGE.max ? 1 : reveal;
}

/** How many times to Search so the tier lands near its target. */
function searchTimes(deck: SearchDeck, reveal: number, target: number): number {
  const one = searchValue(deck, reveal);
  return clamp(Math.floor((target * 1.15) / one), 1, 3);
}

/** A tier's rewards: what `shape` makes of the tier's cost. `T` is what the
 * tier should pay, the cost's target unless a wrapping shape took a share. */
export function shapeRewards(shape: Shape, cost: Cost, tier: number, T = costTarget(cost)): Reward[] {
  const paid: Paid = cost.kind === "pay" ? cost.res : null;
  const exp = (n: number): Reward => ({ kind: "exp", n: clamp(n, 1, maxExp(cost)) });
  switch (shape.f) {
    case "gold":
      return paid === "gold" ? fill([], T, paid) : [res("gold", Math.max(1, Math.round(T)))];
    case "building":
      return fill([res("building", Math.max(1, Math.floor(T / RES.building)))], T, paid);
    case "valuable":
      return fill([res("valuable", Math.max(1, Math.floor(T / RES.valuable)))], T, paid);
    case "mixed": {
      const v = Math.floor((T * 0.4) / RES.valuable);
      const b = Math.max(1, Math.floor(((T - RES.valuable * v) * 0.5) / RES.building));
      const main = [res("building", b), ...(v > 0 ? [res("valuable", v)] : [])];
      return fill(main, T, paid);
    }
    case "windmill": {
      const r = (["gold", "building", "valuable"] as const)[tier] ?? "valuable";
      return [res(r, Math.max(1, Math.round(T / RES[r])))];
    }
    case "resourceDice": {
      const keep = clamp(Math.round((T - 1) / 5), 1, MAX_KEEP);
      return fill([{ kind: "dice", die: "resource", n: keep + 1, keep }], T, paid);
    }
    case "treasureDice": {
      const keep = clamp(Math.round((T - 1.5) / 7), 1, TREASURE_DICE - 1);
      return fill([{ kind: "dice", die: "treasure", n: keep + 1, keep }], T, paid);
    }
    case "exp":
      return fill([exp(shape.levels?.[tier] ?? Math.floor(T / 5))], T, paid);
    case "search": {
      const gross = shape.curse ? T + 4 : T;
      const reveal = revealFor(shape.deck, shape.reveal, gross);
      const times = searchTimes(shape.deck, reveal, gross);
      const main: Reward[] = [{ kind: "search", deck: shape.deck, reveal, times }];
      const out = fill(main, gross, paid);
      return shape.curse ? [...out, { kind: "morale", positive: false, n: 1 }] : out;
    }
    case "draw": {
      const n = clamp(Math.round((T * 0.45) / 2.5), 1, 4);
      const main: Reward[] = [{ kind: "draw", n }];
      const rest = T - 2.5 * n;
      if (shape.extra === "recall" && rest >= 3) main.push({ kind: "recall", n: clamp(Math.round(rest / 4), 1, 2) });
      if (shape.extra === "exp" && rest >= 4) main.push(exp(Math.floor(rest / 5)));
      if (shape.extra === "morale" && rest >= 3) main.push({ kind: "morale", positive: true, n: 1 });
      return fill(main, T, paid);
    }
    case "morale": {
      // Morale is one card at most: a second one on top of Positive Morale is lost.
      const main: Reward[] = [{ kind: "morale", positive: true, n: 1 }];
      const rest = T - 4;
      if (rest >= 5) main.push(exp(Math.floor(rest / 5)));
      return fill(main, T, paid);
    }
    case "moraleRisk": {
      // A rich reward with a price: a Negative Morale card on top.
      const bad = 1;
      const gross = T + 4 * bad;
      const v = Math.max(1, Math.floor((gross * 0.5) / RES.valuable));
      const e = Math.floor((gross - RES.valuable * v) / 2 / 5);
      const main: Reward[] = [res("valuable", v), ...(e > 0 ? [exp(e)] : [])];
      return [...fill(main, gross, paid), { kind: "morale", positive: false, n: bad }];
    }
    case "recall": {
      // One search of the discard pile is worth about 2 cards drawn: a small
      // tier gives one or the other, a middle one searches twice, a big one
      // searches once and draws 4.
      const n = clamp(Math.round((T * 0.6) / 4), 1, 3);
      const recall = (k: number): Reward => ({ kind: "recall", n: k });
      const draw = (k: number): Reward => ({ kind: "draw", n: k });
      const main: Reward[] =
        n === 1 ? [shape.lead === "draw" ? draw(2) : recall(1)] : n === 2 ? [recall(2)] : [recall(1), draw(4)];
      const rest = T - rewardsValue(main);
      if (rest >= 5) main.push(exp(Math.floor(rest / 5)));
      return fill(main, T, paid);
    }
    case "recruit": {
      // One price per card, so its tiers climb in unit tier: bronze, silver, golden.
      const options: Reward[] = (["bronze", "silver", "golden"] as const).map(
        (t): Reward => ({ kind: "recruit", tier: t, price: shape.price, reinforce: shape.reinforce }),
      );
      return fill([bestUnder(options, T)], T, paid);
    }
    case "neutral": {
      if (tier === 2 && shape.azureFull) {
        return [{ kind: "neutral", tier: "azure", choices: shape.choices, price: "full" }];
      }
      // A ladder that reads as a climb: each step is a better unit or a better price.
      const ladder: [UnitTier, "half" | "free"][] = [
        ["bronze", "half"],
        ["bronze", "free"],
        ["silver", "free"],
        ["golden", "free"],
        // An azure unit is never free, and only ever in the hardest tier.
        ...(tier === 2 ? [["azure", "half"] as [UnitTier, "half"]] : []),
      ];
      const options = ladder.map(
        ([t, price]): Reward => ({ kind: "neutral", tier: t, choices: shape.choices, price }),
      );
      return fill([bestUnder(options, T)], T, paid);
    }
    case "unit": {
      const unit = shape.units[tier] ?? shape.units[shape.units.length - 1];
      const prices = NEUTRAL_UNITS[unit].tier === "azure" ? (["half"] as const) : (["half", "free"] as const);
      const options = prices.map((price): Reward => ({ kind: "unit", unit, price }));
      return fill([bestUnder(options, T)], T, paid);
    }
    case "stack": {
      // One token on a unit that climbs in tier: bronze, silver, golden.
      const tierOf: UnitTier[] = ["bronze", "silver", "golden"];
      const token: Reward = { kind: "stack", tier: tierOf[tier], n: 1, ...(tier === 2 && shape.azure && { orAzure: true }) };
      return fill([token], T, paid);
    }
    case "trade":
      return fill([{ kind: "trade" }], T, paid);
    case "warMachine": {
      const visit: Reward = { kind: "warMachine" };
      return [...shapeRewards(shape.with, cost, tier, T - rewardValue(visit)), visit];
    }
    case "hoard": {
      const reveal = revealFor("artifact", shape.reveal, T);
      const main: Reward[] = [{ kind: "search", deck: "artifact", reveal, times: 1 }];
      return fill(main, T, paid);
    }
    case "mine": {
      // Tier II is exactly the income step and one step's worth at once, so
      // its cost is chosen to fit; tier I gives only resources, tier III tops up.
      const mine: Reward[] = [
        { kind: "mine", res: shape.res, steps: shape.steps },
        res(shape.res, STEP_NOW[shape.res]),
      ];
      if (tier === 1) return mine;
      if (tier === 0) return shapeRewards({ f: shape.res }, cost, tier, T);
      return fill(mine, T, paid);
    }
    case "permanentLimit":
      return fill([{ kind: "permanentLimit", n: shape.two && tier === 2 ? 2 : 1 }], T, paid);
    case "handLimit":
      return fill([{ kind: "handLimit" }], T, paid);
    case "empowered":
      return fill([{ kind: "empowered" }], T, paid);
    case "statistic": {
      const options = ([1, 2] as const).map((n): Reward => ({ kind: "statistic", n }));
      return fill([bestUnder(options, T)], T, paid);
    }
    case "vp":
      return [{ kind: "vp", n: tier + 1 + (shape.rare ? 1 : 0) }];
    case "fixed":
      return shape.tiers[tier].map((r) => ({ ...r }));
  }
}
