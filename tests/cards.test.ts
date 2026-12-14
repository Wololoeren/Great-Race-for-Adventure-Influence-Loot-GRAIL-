import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CARDS } from "@/cards/catalogue";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { BANKS } from "@/cards/banks";
import { fightUnits, isTileLadder } from "@/cards/difficulty";
import { maxExp } from "@/cards/shape";
import { NEUTRAL_UNITS } from "@/cards/units";
import { costText, isChoice, rewardText, rewardsText, treasureText } from "@/cards/text";
import { BALANCE_RANGE, costTarget, rewardsValue } from "@/cards/value";
import { GLYPHS } from "@/lib/glyphs";
import { locationPath } from "@/lib/locations";

/* Cards priced by hand, off the balance model: see the balance test. */
/* An azure unit at full price, nothing more: worth little in the model,
 * since the price is most of the unit, but it is the best unit there is. */
const AZURE_FULL = ["elemental-conflux", "creature-den"];
const SET_BY_HAND = [
  ...AZURE_FULL,
  "gnoll-den",
  "mentors-hall",
  "wyvern-cliffs",
  "tree-of-knowledge",
  "training-camp",
  "dendroid-thicket",
  "hill-fort",
  "war-machine-factory",
  "smithy",
  "pegasus-meadow",
  // Playtest: a unit for free (a golden one for 6 building materials) came
  // too early and too cheap, so it recruits at half price, golden for 8.
  "conscription-hall",
];
const tiers = CARDS.flatMap((card) => card.tiers.map((tier, i) => ({ card, tier, i })));
const label = (name: string, i: number) => `${name} tier ${i + 1}`;

describe("the adventure deck", () => {
  it("has 234 cards plus one per creature bank, 48 Victory point cards and 12 steal cards, with unique ids", () => {
    const special = ["bank", "victory", "steal"];
    expect(CARDS.filter((c) => !special.includes(c.family))).toHaveLength(234);
    expect(CARDS.filter((c) => c.family === "steal")).toHaveLength(12);
    expect(CARDS.filter((c) => c.family === "victory")).toHaveLength(48);
    // 8 of them are Coop's own Victory point fights.
    expect(CARDS.filter((c) => !c.modes.includes("clash")).map((c) => c.family)).toEqual(Array(8).fill("victory"));
    expect(CARDS.filter((c) => c.family === "bank").map((c) => c.id)).toEqual(BANKS.map((b) => b.id));
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
  });

  it("gives every card its own name, except the Pandora's Boxes", () => {
    const named = CARDS.filter((c) => c.family !== "pandora").map((c) => c.name);
    expect(new Set(named).size).toBe(named.length);
    expect(CARDS.filter((c) => c.family === "pandora").every((c) => c.name === "Pandora's Box")).toBe(true);
  });

  it("never prints the same card twice", () => {
    const bodies = CARDS.map((c) => JSON.stringify([c.tiers, c.treasure]));
    expect(new Set(bodies).size).toBe(CARDS.length);
  });

  it("gives every card 3 tiers of one cost type, getting harder", () => {
    for (const c of CARDS.filter((c) => !isChoice(c))) {
      // Always an easy and a hard choice, so the Table never offers only hard ones.
      expect(c.tiers, c.name).toHaveLength(3);
      expect(new Set(c.tiers.map((t) => t.cost.kind)).size, c.name).toBe(1);
      const targets = c.tiers.map((t) => costTarget(t.cost));
      for (let i = 1; i < targets.length; i++) expect(targets[i], c.name).toBeGreaterThan(targets[i - 1]);
    }
  });

  it("keeps only the limit cards; the Hand limit ones give +1 Hand limit on every tier", () => {
    for (const c of CARDS) expect(c.permanent, c.name).toBe(c.family === "handLimit" || c.family === "permanentLimit");
    for (const c of CARDS.filter((c) => c.family === "handLimit")) {
      expect(c.tiers.every((t) => t.reward[0].kind === "handLimit"), c.name).toBe(true);
    }
  });

  it("guards every mine, which raises income and pays one step at once", () => {
    const now = { gold: 5, building: 2, valuable: 1 };
    for (const c of CARDS.filter((c) => c.family === "mine")) {
      expect(["combat", "attack", "power"], c.name).toContain(c.tiers[0].cost.kind);
      // Tier I loots the mine's resources and tier II takes the mine; tier
      // III takes it with a little more.
      const res = c.tiers[1].reward[0].kind === "mine" ? c.tiers[1].reward[0].res : null;
      expect(c.tiers[0].reward.some((r) => r.kind === "mine"), c.name).toBe(false);
      expect(c.tiers[0].reward[0], c.name).toMatchObject({ kind: "resource", res });
      expect(c.tiers[2].reward[0], c.name).toEqual(c.tiers[1].reward[0]);
      const [mine, ...rest] = c.tiers[1].reward;
      expect(mine.kind, c.name).toBe("mine");
      if (mine.kind !== "mine") continue;
      if (mine.res !== "building") expect(mine.steps, c.name).toBe(1);
      expect(rest, c.name).toEqual([{ kind: "resource", res: mine.res, n: now[mine.res] }]);
    }
  });

  it("only gives income from mines", () => {
    for (const { card, tier, i } of tiers.filter(({ card }) => card.family !== "mine")) {
      expect(tier.reward.some((r) => r.kind === "mine"), label(card.name, i)).toBe(false);
    }
  });

  it("climbs three-tier fights one map tile at a time, at one difficulty", () => {
    const ladders = CARDS.filter((c) => c.tiers.length === 3 && c.tiers[0].cost.kind === "combat");
    for (const c of ladders) {
      const fights = c.tiers.flatMap((t) => (t.cost.kind === "combat" ? [t.cost] : []));
      expect(isTileLadder(fights), c.name).toBe(true);
    }
    // Most start with a level I fight; only a few rare ones start on a Far
    // tile (Victory point cards are counted on their own).
    const others = ladders.filter((c) => c.family !== "victory");
    const rare = others.filter((c) => c.tiers[0].cost.kind === "combat" && c.tiers[0].cost.level > 1);
    expect(rare.length).toBeLessThanOrEqual(others.length / 8);
  });

  it("starts every three-tier Attack or Defense strength card at 4 or less", () => {
    for (const c of CARDS.filter((c) => c.tiers.length === 3)) {
      const first = c.tiers[0].cost;
      if (first.kind === "attack" || first.kind === "defense") expect(first.power, c.name).toBeLessThanOrEqual(4);
    }
  });

  it("asks 2–4, 5–8 and 10–12 Defense of 3 units, 4 the rarest start", () => {
    const defense = CARDS.filter((c) => c.tiers[0].cost.kind === "defense");
    expect(defense).toHaveLength(10);
    // 12 is the most 3 units reach: Defense 3 each, and +1 on every die.
    const ranges = [[2, 4], [5, 8], [10, 12]];
    const first: number[] = [];
    for (const c of defense) {
      c.tiers.forEach(({ cost }, i) => {
        if (cost.kind !== "defense") throw new Error(c.name);
        expect(cost.units, c.name).toBe(3);
        expect(cost.power, label(c.name, i)).toBeGreaterThanOrEqual(ranges[i][0]);
        expect(cost.power, label(c.name, i)).toBeLessThanOrEqual(ranges[i][1]);
        if (i === 0) first.push(cost.power);
      });
    }
    const starts = (n: number) => first.filter((p) => p === n).length;
    expect(starts(4)).toBeLessThan(Math.min(starts(2), starts(3)));
    expect(costText({ kind: "defense", units: 3, power: 8 })).toBe("Defense strength 8 with 3 units");
  });

  it("climbs named units in tier, and never gives an azure unit for free or before the last tier", () => {
    const order = ["bronze", "silver", "golden", "azure"];
    for (const c of CARDS.filter((c) => c.family === "unit")) {
      const found = c.tiers.map((t) => t.reward.find((r) => r.kind === "unit"));
      const tiers = found.map((r) => (r?.kind === "unit" ? order.indexOf(NEUTRAL_UNITS[r.unit].tier) : -1));
      for (let i = 1; i < tiers.length; i++) expect(tiers[i], label(c.name, i)).toBeGreaterThan(tiers[i - 1]);
    }
    for (const { card, tier, i } of tiers) {
      for (const r of tier.reward) {
        if (r.kind === "unit" && NEUTRAL_UNITS[r.unit].tier === "azure") {
          expect(r.price, label(card.name, i)).not.toBe("free");
          expect(i, label(card.name, i)).toBe(card.tiers.length - 1);
        }
        if (r.kind === "neutral" && r.tier === "azure") {
          expect(r.price, label(card.name, i)).not.toBe("free");
          expect(i, label(card.name, i)).toBe(2);
        }
      }
    }
  });

  it("climbs Stack tokens bronze, silver, golden, and makes the golden one hard to get", () => {
    for (const c of CARDS) {
      const stacks = c.tiers.map((t) => t.reward.find((r) => r.kind === "stack"));
      // Coop's Victory point fights give one as a spoil (counted on their own).
      if (!stacks.some(Boolean) || c.family === "victory") continue;
      expect(c.family, c.name).toBe("stack");
      expect(stacks.map((r) => (r?.kind === "stack" ? r.tier : null)), c.name).toEqual(["bronze", "silver", "golden"]);
      // A golden token asks at least a Near-tile fight at Easy, or as hard.
      expect(costTarget(c.tiers[2].cost), c.name).toBeGreaterThanOrEqual(24);
      // "Golden or azure" only at the end of a Far, Near, Centre fight ladder.
      const last = stacks[2];
      if (last?.kind === "stack" && last.orAzure) {
        const cost = c.tiers[2].cost;
        expect(cost.kind === "combat" && cost.level >= 6, c.name).toBe(true);
      }
    }
  });

  it("gives 1, 2, 3 Victory points, or 2, 3, 4 for a step harder", () => {
    for (const c of CARDS.filter((c) => c.family === "victory")) {
      const vp = c.tiers.map((t) => t.reward.reduce((n, r) => n + (r.kind === "vp" ? r.n : 0), 0));
      const targets = c.tiers.map((t) => costTarget(t.cost));
      const rare = vp[0] === 2;
      expect(vp, c.name).toEqual(rare ? [2, 3, 4] : [1, 2, 3]);
      if (c.modes.includes("clash")) {
        expect(c.tiers.every((t) => t.reward.length === 1), c.name).toBe(true);
      } else {
        // Coop's Victory point fights: a spoil on top for the hardest fight.
        expect(c.tiers.map((t) => t.reward.length), c.name).toEqual([1, 1, 2]);
        expect(c.tiers.every((t) => t.cost.kind === "combat"), c.name).toBe(true);
      }
      if (rare) {
        // Starts on a Far tile or as hard, ends on the Centre tile or as hard.
        expect(targets[0], c.name).toBeGreaterThanOrEqual(13);
        expect(targets[2], c.name).toBeGreaterThanOrEqual(39);
      } else {
        // Starts with a level I fight or as easy; ends on a Near tile or as easy.
        expect(targets[0], c.name).toBeLessThanOrEqual(16.5);
        expect(targets[2], c.name).toBeLessThanOrEqual(55);
      }
    }
  });

  it("has 5 cards that remove 1, 2 or 3 cards, and 6 that trade one named Ability for one of 3 choices", () => {
    const remove = CARDS.filter((c) => c.family === "remove");
    expect(remove).toHaveLength(5);
    for (const c of remove) expect(c.tiers.map((t) => t.cost), c.name).toEqual([1, 2, 3].map((n) => ({ kind: "remove", n })));
    const trades = CARDS.filter(isChoice);
    expect(trades.map((c) => (c.tiers[0].cost.kind === "removeAbility" ? c.tiers[0].cost.ability : ""))).toEqual([
      "Wisdom",
      "Eagle Eye",
      "Diplomacy",
      "Ballistics",
      "Pathfinding",
      "Logistics",
    ]);
    for (const c of trades) {
      expect(c.tiers, c.name).toHaveLength(3);
      for (const t of c.tiers) expect(t.cost, c.name).toEqual(c.tiers[0].cost);
    }
    expect(trades[0].tiers.map((t) => rewardsText(t.reward))).toEqual([
      "Search (6) :skill: Abilities",
      "Search (6) Spells, 2 :gold:",
      "Search (6) :artifact: Artifacts",
    ]);
  });

  it("raises the Permanent card limit from 3 cards, by 2 on one tier only", () => {
    const cards = CARDS.filter((c) => c.tiers.some((t) => t.reward.some((r) => r.kind === "permanentLimit")));
    expect(cards).toHaveLength(3);
    const steps = cards.flatMap((c) => c.tiers.flatMap((t) => t.reward.flatMap((r) => (r.kind === "permanentLimit" ? [r.n] : []))));
    expect(steps).toHaveLength(9);
    expect(steps.filter((n) => n === 2)).toHaveLength(1);
  });

  it("sends you to a War Machine Factory from 4 cards, one of each cost type, mixed with other rewards", () => {
    const cards = CARDS.filter((c) => c.tiers.some((t) => t.reward.some((r) => r.kind === "warMachine")));
    expect(cards).toHaveLength(4);
    expect(new Set(cards.map((c) => c.tiers[0].cost.kind)).size).toBe(4);
    for (const c of cards) for (const t of c.tiers) expect(t.reward.length, c.name).toBeGreaterThan(1);
  });

  it("fights each creature bank with 1, 2 and 4 Stacked guards", () => {
    for (const c of CARDS.filter((c) => c.family === "bank")) {
      expect(c.tiers.map((t) => (t.cost.kind === "bank" ? t.cost.stacked : 0)), c.name).toEqual([1, 2, 4]);
      expect(c.art, c.name).toBeTruthy();
    }
  });
});

describe("balance", () => {
  it("pays every tier about what its cost asks", () => {
    // Victory points are not traded for anything, so they sit outside the
    // model; creature banks pay what the board game's bank cards pay.
    const off = tiers
      // Set by hand, off the model: the banks, Tree of Knowledge at the
      // board game's own rate (5 gold for 1 experience), the unit ladders
      // (bronze, silver, golden, nothing more) and others at playtest prices.
      .filter(({ card }) => card.family !== "victory" && card.family !== "bank" && !SET_BY_HAND.includes(card.id))
      .map(({ card, tier, i }) => ({ at: label(card.name, i), r: rewardsValue(tier.reward) / costTarget(tier.cost) }))
      .filter(({ r }) => !(r >= BALANCE_RANGE.min && r <= BALANCE_RANGE.max));
    expect(off).toEqual([]);
  });

  it("makes every next tier worth more", () => {
    for (const c of CARDS.filter((c) => !AZURE_FULL.includes(c.id) && !isChoice(c))) {
      const values = c.tiers.map((t) => rewardsValue(t.reward));
      for (let i = 1; i < values.length; i++) expect(values[i], label(c.name, i)).toBeGreaterThan(values[i - 1]);
    }
  });

  it("never pays back the resource a card costs", () => {
    for (const c of CARDS) {
      const paid = new Set(c.tiers.flatMap((t) => (t.cost.kind === "pay" ? [t.cost.res] : [])));
      const t = c.treasure.reward;
      if (t.kind === "resource") expect(paid.has(t.res), `${c.name} treasure`).toBe(false);
      c.tiers.forEach((tier, i) => {
        if (tier.cost.kind !== "pay") return;
        const res = tier.cost.res;
        const back = tier.reward.filter((r) => r.kind === "resource" && r.res === res);
        expect(back, label(c.name, i)).toEqual([]);
      });
    }
  });

  it("gives at most 3 experience, and 4 only for beating golden or azure units", () => {
    for (const { card, tier, i } of tiers) {
      const exp = tier.reward.reduce((n, r) => n + (r.kind === "exp" ? r.n : 0), 0);
      expect(exp, label(card.name, i)).toBeLessThanOrEqual(maxExp(tier.cost));
      if (exp > 3) {
        const c = tier.cost;
        expect(c.kind, label(card.name, i)).toBe("combat");
        if (c.kind === "combat") {
          expect(fightUnits(c.level, c.difficulty).some((u) => u === "golden" || u === "azure")).toBe(true);
        }
      }
    }
  });

  it("gives at most 1 Morale token of each kind, since you may only hold one", () => {
    for (const { card, tier, i } of tiers) {
      for (const r of tier.reward) if (r.kind === "morale") expect(r.n, label(card.name, i)).toBe(1);
    }
  });

  it("searches mostly 2 or 3 cards, sometimes 4 or 5, rarely 6", () => {
    // Creature banks search as their board game cards do, so they are left out.
    const reveals = tiers.filter(({ card }) => card.family !== "bank").flatMap(({ tier }) =>
      tier.reward.flatMap((r) => (r.kind === "search" && r.reveal > 1 ? [r.reveal] : [])),
    );
    const share = (f: (n: number) => boolean) => reveals.filter(f).length / reveals.length;
    expect(share((n) => n <= 3)).toBeGreaterThanOrEqual(0.72);
    expect(share((n) => n === 4 || n === 5)).toBeLessThanOrEqual(0.25);
    expect(share((n) => n === 6)).toBeLessThanOrEqual(0.07);
  });

  it("backs every card draw with another reward", () => {
    // Discard pile cards may give a plain "Draw 2 cards" in place of a search.
    const draws = tiers.filter(({ card, tier }) => card.family !== "recall" && tier.reward.some((r) => r.kind === "draw"));
    for (const { card, tier, i } of draws) {
      expect(tier.reward.length, label(card.name, i)).toBeGreaterThan(1);
    }
  });

  it("never asks for more than 3 Specialty cards, the most a Hero can have", () => {
    for (const { card, tier, i } of tiers) {
      if (tier.cost.kind === "discard" && tier.cost.what === "specialty") {
        expect(tier.cost.n, label(card.name, i)).toBeLessThanOrEqual(3);
      }
    }
  });

  it("gives back no Expert tokens: they return at the end of every round", () => {
    const icons = tiers.flatMap(({ tier }) => tier.reward.map((r) => rewardText(r)));
    expect(icons.filter((t) => t.includes(":expert:"))).toEqual([]);
  });

  it("gives every card one treasure: a resource or a growing Search per turn, or a card per round", () => {
    for (const c of CARDS) {
      const r = c.treasure.reward;
      if (c.treasure.per === "turn") {
        const ok = (r.kind === "resource" && r.n === 1) || (r.kind === "search" && r.reveal === 1 && r.times === 1);
        expect(ok, c.name).toBe(true);
      } else expect(r.kind, c.name).toBe("draw");
    }
    expect(treasureText(CARDS.find((c) => c.id === "shrine-of-magic-gesture")!.treasure)).toBe("Search (+1) Spells / turn");
  });
});

describe("card faces", () => {
  it("only use icons that exist", () => {
    const text = [
      ...tiers.map(({ tier }) => `${costText(tier.cost)} ${rewardsText(tier.reward)}`),
      ...CARDS.map((c) => treasureText(c.treasure)),
    ].join(" ");
    const used = new Set([...text.matchAll(/:([a-z_]+):/g)].map((m) => m[1]));
    expect([...used].filter((t) => !GLYPHS[t])).toEqual([]);
  });

  it("all have a picture that exists", () => {
    for (const c of [...CARDS, ...AUGMENTATIONS]) {
      expect(existsSync(join("public", locationPath(c.art))), c.name).toBe(true);
    }
  });
});
