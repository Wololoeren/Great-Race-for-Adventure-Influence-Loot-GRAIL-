import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CARDS } from "@/cards/catalogue";
import { fightUnits, isFightStep } from "@/cards/difficulty";
import { maxExp } from "@/cards/shape";
import { costText, rewardsText, treasureText } from "@/cards/text";
import { BALANCE_RANGE, costTarget, rewardsValue } from "@/cards/value";
import { GLYPHS } from "@/lib/glyphs";
import { locationPath } from "@/lib/locations";

const tiers = CARDS.flatMap((card) => card.tiers.map((tier, i) => ({ card, tier, i })));
const label = (name: string, i: number) => `${name} tier ${i + 1}`;

describe("the adventure deck", () => {
  it("has 200 cards with unique ids", () => {
    expect(CARDS).toHaveLength(200);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(200);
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

  it("gives every card 1 or 3 tiers of one cost type, getting harder", () => {
    for (const c of CARDS) {
      expect([1, 3], c.name).toContain(c.tiers.length);
      expect(new Set(c.tiers.map((t) => t.cost.kind)).size, c.name).toBe(1);
      const targets = c.tiers.map((t) => costTarget(t.cost));
      for (let i = 1; i < targets.length; i++) expect(targets[i], c.name).toBeGreaterThan(targets[i - 1]);
    }
  });

  it("keeps mines, Hand limit and Empowered tokens single-tier; only Hand limit is permanent", () => {
    for (const c of CARDS.filter((c) => ["mine", "handLimit", "empowered"].includes(c.family))) {
      expect(c.tiers, c.name).toHaveLength(1);
    }
    for (const c of CARDS) expect(c.permanent, c.name).toBe(c.family === "handLimit");
  });

  it("guards every mine, which raises income and pays one step at once", () => {
    const now = { gold: 5, building: 2, valuable: 1 };
    for (const c of CARDS.filter((c) => c.family === "mine")) {
      expect(["combat", "attack", "power"], c.name).toContain(c.tiers[0].cost.kind);
      const [mine, ...rest] = c.tiers[0].reward;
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

  it("picks each next fight one step down, right or diagonally", () => {
    for (const c of CARDS) {
      const fights = c.tiers.map((t) => t.cost).filter((x) => x.kind === "combat");
      for (let i = 1; i < fights.length; i++) {
        const [a, b] = [fights[i - 1], fights[i]];
        if (a.kind === "combat" && b.kind === "combat") expect(isFightStep(a, b), label(c.name, i)).toBe(true);
      }
    }
  });
});

describe("balance", () => {
  it("pays every tier about what its cost asks", () => {
    const off = tiers
      .map(({ card, tier, i }) => ({ at: label(card.name, i), r: rewardsValue(tier.reward) / costTarget(tier.cost) }))
      .filter(({ r }) => !(r >= BALANCE_RANGE.min && r <= BALANCE_RANGE.max));
    expect(off).toEqual([]);
  });

  it("makes every next tier worth more", () => {
    for (const c of CARDS) {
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

  it("gives at most 1 Morale card of each kind, since a second one is lost", () => {
    for (const { card, tier, i } of tiers) {
      for (const r of tier.reward) if (r.kind === "morale") expect(r.n, label(card.name, i)).toBe(1);
    }
  });

  it("searches mostly 2 or 3 cards, sometimes 4 or 5, rarely 6", () => {
    const reveals = tiers.flatMap(({ tier }) =>
      tier.reward.flatMap((r) => (r.kind === "search" && r.reveal > 1 ? [r.reveal] : [])),
    );
    const share = (f: (n: number) => boolean) => reveals.filter(f).length / reveals.length;
    expect(share((n) => n <= 3)).toBeGreaterThanOrEqual(0.72);
    expect(share((n) => n === 4 || n === 5)).toBeLessThanOrEqual(0.25);
    expect(share((n) => n === 6)).toBeLessThanOrEqual(0.07);
  });

  it("backs every card draw with another reward", () => {
    for (const { card, tier, i } of tiers.filter(({ tier }) => tier.reward.some((r) => r.kind === "draw"))) {
      expect(tier.reward.length, label(card.name, i)).toBeGreaterThan(1);
    }
  });

  it("gives every card one treasure: a resource per turn, or a card per round", () => {
    for (const c of CARDS) {
      const r = c.treasure.reward;
      if (c.treasure.per === "turn") expect(r.kind === "resource" && r.n === 1, c.name).toBe(true);
      else expect(r.kind === "draw" || (r.kind === "search" && r.reveal === 1), c.name).toBe(true);
    }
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

  it("point at location art that exists", () => {
    for (const c of CARDS.filter((c) => c.art)) {
      expect(existsSync(join("public", locationPath(c.art!))), c.name).toBe(true);
    }
  });
});
