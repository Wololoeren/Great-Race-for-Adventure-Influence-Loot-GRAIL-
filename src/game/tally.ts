import type { TreasureKind } from "@/cards/text";
import type { Resource, Reward } from "@/cards/types";
import { isPriced, pickReward, type Loss, type Player } from "./engine";
import { golden, goldenReward, type GoldenId } from "./golden";

/**
 * What a player has gained over the game: every reward of every tier they
 * resolved, added up by kind (doubled when a rule in play doubled the tier
 * or the resource), 1 experience for every card resolved, and the treasure
 * piles they took. Dice count the dice resolved, not what they rolled.
 */

export interface TallyLine {
  key: string;
  n: number;
  /** In card text (":experience:" icons). */
  text: string;
}

const RES_GLYPH: Record<Resource, string> = { gold: ":gold:", building: ":building:", valuable: ":valuable:" };
const DECK_GLYPH = { artifact: ":artifact:", spell: ":magic:", ability: ":skill:" } as const;
const DECK_NAME = { artifact: "Artifact", spell: "Spell", ability: "Ability" } as const;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Experience for every card resolved, whatever its rewards. */
export const RESOLVED_EXP = 1;

/** How a reward is counted: the line it adds to, how much, and that line's text. */
function line(r: Reward): { key: string; n: number; text: (n: number) => string } {
  switch (r.kind) {
    case "resource":
      return { key: `res-${r.res}`, n: r.n, text: (n) => `${n} ${RES_GLYPH[r.res]}` };
    case "exp":
      return { key: "exp", n: r.n, text: (n) => `${n} :experience:` };
    case "vp":
      return { key: "vp", n: r.n, text: (n) => `${n} ${plural(n, "Victory point", "Victory points")}` };
    case "morale":
      return r.positive
        ? { key: "morale", n: r.n, text: (n) => `${n} :morale:` }
        : { key: "morale-neg", n: r.n, text: (n) => `${n} :morale_negative:` };
    case "draw":
      return { key: "draw", n: r.n, text: (n) => `${n} ${plural(n, "card", "cards")} drawn` };
    case "recall":
      return { key: "recall", n: r.n, text: (n) => `${n} discard-pile ${plural(n, "search", "searches")}` };
    case "search":
      // Each search takes one card into your hand.
      return {
        key: `search-${r.deck}`,
        n: r.times,
        text: (n) => `${n} ${DECK_GLYPH[r.deck]} ${DECK_NAME[r.deck]} ${plural(n, "card", "cards")}`,
      };
    case "expertSpell":
      return line({ kind: "search", deck: "spell", reveal: 1, times: 1 });
    case "sellArtifact":
      return line({ kind: "resource", res: "gold", n: r.gold });
    case "artifactShop":
      return { key: "artifactShop", n: 1, text: (n) => `${n} :artifact: Artifact shop ${plural(n, "visit", "visits")}` };
    case "dice":
      return {
        key: `dice-${r.die}`,
        n: r.keep,
        text: (n) => `${n} :${r.die}: ${r.die === "treasure" ? "Treasure" : "Resource"} ${plural(n, "die", "dice")} resolved`,
      };
    case "recruit":
      return r.reinforce
        ? { key: "reinforce", n: 1, text: (n) => `${n} :reinforce: ${plural(n, "reinforcement", "reinforcements")}` }
        : { key: "units", n: 1, text: (n) => `${n} :recruit: ${plural(n, "unit", "units")} recruited` };
    case "neutral":
    case "unit":
      return { key: "units", n: 1, text: (n) => `${n} :recruit: ${plural(n, "unit", "units")} recruited` };
    case "stack":
      return { key: "stack", n: r.n, text: (n) => `${n} Stack ${plural(n, "token", "tokens")}` };
    case "empowered":
      return { key: "empowered", n: r.n ?? 1, text: (n) => `${n} :skill: Empowered ${plural(n, "token", "tokens")}` };
    case "statistic":
      return { key: "statistic", n: r.n, text: (n) => `${n} Statistic ${plural(n, "card", "cards")} empowered` };
    case "trade":
      return { key: "trade", n: 1, text: (n) => `${n} :trade: Trading Post ${plural(n, "visit", "visits")}` };
    case "statCard":
      return r.how === "gain"
        ? { key: "statGain", n: 1, text: (n) => `${n} Statistic ${plural(n, "card", "cards")} gained` }
        : r.how === "empower"
          ? line({ kind: "statistic", n: 1 })
          : { key: "statEmpowered", n: 1, text: (n) => `${n} Empowered Statistic ${plural(n, "card", "cards")} gained` };
    case "warMachine":
      return { key: "warMachine", n: 1, text: (n) => `${n} War Machine Factory ${plural(n, "visit", "visits")}` };
    case "income":
      return line({ kind: "mine", res: r.res, steps: 1 });
    case "mine":
      return { key: `mine-${r.res}`, n: r.steps, text: (n) => `+${n} ${RES_GLYPH[r.res]} income ${plural(n, "step", "steps")}` };
    case "permanentLimit":
      return { key: "permanentLimit", n: r.n, text: (n) => `+${n} :permanent: Permanent card limit` };
    case "handLimit":
      return { key: "handLimit", n: 1, text: (n) => `+${n} :hand: Hand limit` };
    case "steal":
      // What you take counts as what you gained.
      return line({ kind: "resource", res: r.res, n: r.n * r.from });
    case "stealIncome":
      return line({ kind: "mine", res: r.res, steps: 1 });
    case "again":
      return { key: "again", n: 1, text: (n) => `${n} extra ${plural(n, "pick", "picks")} from the Table` };
  }
}

/** The order the lines are listed in. */
const ORDER = [
  "vp",
  "exp",
  "res-gold",
  "res-building",
  "res-valuable",
  "mine-gold",
  "mine-building",
  "mine-valuable",
  "dice-resource",
  "dice-treasure",
  "draw",
  "recall",
  "search-artifact",
  "search-spell",
  "search-ability",
  "morale",
  "morale-neg",
  "units",
  "reinforce",
  "stack",
  "empowered",
  "statGain",
  "statistic",
  "statEmpowered",
  "handLimit",
  "permanentLimit",
  "trade",
  "warMachine",
  "artifactShop",
  "again",
  "lost-gold",
  "lost-building",
  "lost-valuable",
  "lost-income-gold",
  "lost-income-building",
  "lost-income-valuable",
];

/** A treasure pile as the reward it is: resources, one Search of a deck
 * (as big as the pile), or cards drawn from your own deck. */
function treasureReward(kind: TreasureKind, n: number): Reward {
  if (kind === "gold" || kind === "building" || kind === "valuable") return { kind: "resource", res: kind, n };
  if (kind === "card") return { kind: "draw", n };
  return { kind: "search", deck: kind, reveal: n, times: 1 };
}

/** Everything the player gained, from rewards and treasure, added up. */
export function rewardTally(player: Player): TallyLine[] {
  const sums = new Map<string, { n: number; text: (n: number) => string }>();
  const add = (r: Reward, times = 1) => {
    const l = line(r);
    const sum = sums.get(l.key) ?? { n: 0, text: l.text };
    sum.n += l.n * times;
    sums.set(l.key, sum);
  };
  for (const pick of player.picks) {
    if (pick.tier === null) continue;
    // A doubled tier's recruits come once, a step cheaper (pickReward).
    for (const r of pickReward(pick)) add(r, pick.doubled && !isPriced(r) ? 2 : 1);
    // Every card resolved gives 1 experience, never doubled.
    add({ kind: "exp", n: RESOLVED_EXP });
  }
  for (const pick of player.picks) {
    if (pick.treasure > 0) add(treasureReward(pick.kind, pick.treasure));
    for (const [kind, n] of Object.entries(pick.carried ?? {}) as [TreasureKind, number][]) {
      if (n > 0) add(treasureReward(kind, n));
    }
  }
  // Coop: victory points bought at the Altar of Renown.
  if (player.renown) add({ kind: "vp", n: player.renown });
  // Coop: the other golden cards (the Maelstrom gives nothing to count).
  for (const [id, n] of Object.entries(player.golden ?? {}) as [GoldenId, number][]) {
    const r = golden(id).reward;
    if (r && n) add(r, n);
  }
  // Coop: golden cards with a reward per tier.
  for (const [id, ns] of Object.entries(player.goldenTiers ?? {}) as [GoldenId, number[]][]) {
    ns.forEach((n, tier) => {
      const r = goldenReward(id, tier);
      if (r && n) add(r, n);
    });
  }
  // Clash: what other players stole.
  for (const [what, n] of Object.entries(player.lost ?? {}) as [Loss, number][]) {
    if (!n) continue;
    const income = what.startsWith("income-");
    const res = what.replace("income-", "") as Resource;
    sums.set(`lost-${what}`, {
      n,
      text: (k) =>
        income
          ? `−${k} ${RES_GLYPH[res]} income ${plural(k, "step", "steps")} (stolen)`
          : `−${k} ${RES_GLYPH[res]} stolen`,
    });
  }
  return [...sums.entries()]
    .sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b))
    .map(([key, { n, text }]) => ({ key, n, text: text(n) }));
}
