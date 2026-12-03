import { fightUnits } from "./difficulty";
import { RES, costTarget, rewardValue, rewardsValue, searchValue } from "./value";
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
  | { f: "exp" }
  /** Search (`reveal`) a deck once, twice or three times. `curse` adds a
   * Negative Morale card and a richer reward. */
  | { f: "search"; deck: SearchDeck; reveal: number; curse?: boolean }
  | { f: "draw"; extra: "gold" | "expert" | "exp" | "morale" }
  | { f: "morale" }
  | { f: "moraleRisk" }
  | { f: "expert" }
  | { f: "recruit"; reinforce: boolean; price: "half" | "free" }
  | { f: "neutral"; choices: number }
  /** Find one named neutral unit (see units.ts). */
  | { f: "unit"; unit: string }
  | { f: "stack" }
  | { f: "trade" }
  | { f: "hoard"; reveal: number }
  | { f: "mine"; res: Resource; steps: 1 | 2 }
  | { f: "handLimit" }
  | { f: "empowered" };

/** The resource a tier's cost pays, if any: its reward never gives it back. */
export type Paid = Resource | null;

const res = (r: Resource, n: number): Reward => ({ kind: "resource", res: r, n });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** One income step, paid at once when you take a mine. */
const STEP_NOW: Record<Resource, number> = { gold: 5, building: 2, valuable: 1 };

/** At most 4 dice in a roll; anything bigger is paid in resources instead. */
const MAX_KEEP = 3;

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

/** How many times to Search so the tier lands near its target. */
function searchTimes(deck: SearchDeck, reveal: number, target: number): number {
  const one = searchValue(deck, reveal);
  return clamp(Math.floor((target * 1.15) / one), 1, 3);
}

export function shapeRewards(shape: Shape, cost: Cost, tier: number): Reward[] {
  const T = costTarget(cost);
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
      const keep = clamp(Math.round((T - 1.5) / 7), 1, MAX_KEEP);
      return fill([{ kind: "dice", die: "treasure", n: keep + 1, keep }], T, paid);
    }
    case "exp":
      return fill([exp(Math.floor(T / 5))], T, paid);
    case "search": {
      const gross = shape.curse ? T + 4 : T;
      const times = searchTimes(shape.deck, shape.reveal, gross);
      const main: Reward[] = [{ kind: "search", deck: shape.deck, reveal: shape.reveal, times }];
      const out = fill(main, gross, paid);
      return shape.curse ? [...out, { kind: "morale", positive: false, n: 1 }] : out;
    }
    case "draw": {
      const n = clamp(Math.round((T * 0.45) / 2.5), 1, 4);
      const main: Reward[] = [{ kind: "draw", n }];
      const rest = T - 2.5 * n;
      if (shape.extra === "expert" && rest >= 3) main.push({ kind: "expert", n: clamp(Math.round(rest / 4), 1, 2) });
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
      const main: Reward[] = [
        res("valuable", v),
        exp(Math.floor((gross - RES.valuable * v) / 2 / 5)),
      ];
      return [...fill(main, gross, paid), { kind: "morale", positive: false, n: bad }];
    }
    case "expert": {
      const n = clamp(Math.round((T * 0.6) / 4), 1, 3);
      const main: Reward[] = [{ kind: "expert", n }];
      const rest = T - 4 * n;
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
      // A ladder that reads as a climb: each step is a better unit or a better price.
      const ladder: [UnitTier, "half" | "free"][] = [
        ["bronze", "half"],
        ["bronze", "free"],
        ["silver", "free"],
        ["golden", "free"],
        ["azure", "free"],
      ];
      const options = ladder.map(
        ([t, price]): Reward => ({ kind: "neutral", tier: t, choices: shape.choices, price }),
      );
      return fill([bestUnder(options, T)], T, paid);
    }
    case "unit": {
      const options = (["half", "free"] as const).map((price): Reward => ({ kind: "unit", unit: shape.unit, price }));
      return fill([bestUnder(options, T)], T, paid);
    }
    case "stack": {
      // One token on a unit that climbs in tier.
      const options = (["bronze", "silver", "golden", "azure"] as UnitTier[]).map(
        (t): Reward => ({ kind: "stack", tier: t, n: 1 }),
      );
      return fill([bestUnder(options, T)], T, paid);
    }
    case "trade":
      return fill([{ kind: "trade" }], T, paid);
    case "hoard": {
      const main: Reward[] = [{ kind: "search", deck: "artifact", reveal: shape.reveal, times: 1 }];
      return fill(main, T, paid);
    }
    case "mine":
      // Exactly the income step and one step's worth at once; no top-up, so
      // the guard is chosen to fit.
      return [
        { kind: "mine", res: shape.res, steps: shape.steps },
        res(shape.res, STEP_NOW[shape.res]),
      ];
    case "handLimit":
      return fill([{ kind: "handLimit" }], T, paid);
    case "empowered":
      return fill([{ kind: "empowered" }], T, paid);
  }
}
