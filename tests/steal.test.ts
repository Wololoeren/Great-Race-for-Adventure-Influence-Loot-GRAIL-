import { describe, expect, it } from "vitest";
import { CARDS } from "@/cards/catalogue";
import { rewardText } from "@/cards/text";
import { STEAL_SWING, rewardValue } from "@/cards/value";
import {
  DEFAULT_SLOTS,
  DIFFICULTIES,
  STEAL_CARDS,
  buildDeck,
  newGame,
  resolve,
  stealTargets,
  type GameState,
  type Settings,
} from "@/game/engine";
import { rewardTally } from "@/game/tally";

const settings = (over: Partial<Settings> = {}): Settings => ({
  players: ["Ann", "Bo", "Cy"],
  slots: DEFAULT_SLOTS,
  length: "short",
  rules: 0,
  difficulties: [...DIFFICULTIES],
  seed: "STEAL",
  ...over,
});

/** A game whose Table's first card is `id`. */
const withCard = (id: string, over: Partial<Settings> = {}): GameState => {
  const g = newGame(settings({ steal: true, ...over }));
  g.table[0] = { id, pile: 0 };
  return g;
};

describe("steal cards", () => {
  it("are 12 Clash cards, in the deck only when chosen", () => {
    expect(STEAL_CARDS).toHaveLength(12);
    expect(STEAL_CARDS.every((c) => c.modes.join() === "clash")).toBe(true);
    const ids = new Set(STEAL_CARDS.map((c) => c.id));
    const count = (s: Settings) => buildDeck(s).filter((id) => ids.has(id)).length;
    expect(count(settings())).toBe(0);
    expect(count(settings({ steal: true }))).toBe(12);
    expect(count(settings({ steal: true, mode: "coop" }))).toBe(0);
    // They are added on top: the fight cards stay as they were.
    expect(buildDeck(settings({ steal: true }))).toHaveLength(buildDeck(settings()).length + 12);
  });

  it("read as steals, worth more than the same gain", () => {
    expect(rewardText({ kind: "steal", res: "gold", n: 3, from: 1 })).toBe("Steal 3 :gold: from a player");
    expect(rewardText({ kind: "steal", res: "gold", n: 2, from: 2 })).toBe("Steal 2 :gold: from each of 2 players");
    expect(rewardText({ kind: "stealIncome", res: "gold" })).toBe("Steal 1 :gold: income step from a player");
    expect(rewardValue({ kind: "steal", res: "gold", n: 2, from: 2 })).toBeCloseTo(4 * STEAL_SWING);
    // A few take an income step, at a high cost.
    const income = CARDS.filter((c) => c.tiers.some((t) => t.reward.some((r) => r.kind === "stealIncome")));
    expect(income.map((c) => c.name).sort()).toEqual(["Claim Jumpers", "Corsairs", "Forged Deeds", "Saboteurs"]);
  });

  it("asks whom to steal from, and records what they lost", () => {
    const g = withCard("highwaymen");
    const c = STEAL_CARDS.find((x) => x.id === "highwaymen")!;
    expect(stealTargets(g, c, 0)).toBe(1);
    expect(stealTargets(g, c, 1)).toBe(2);
    expect(stealTargets(g, c, null)).toBe(0);
    // Nobody, yourself, or the same player twice: nothing happens.
    expect(resolve(g, 0, 1, [])).toBe(g);
    expect(resolve(g, 0, 1, [0, 1])).toBe(g);
    expect(resolve(g, 0, 1, [1, 1])).toBe(g);
    const next = resolve(g, 0, 1, [1, 2]);
    expect(next.players[1].lost).toEqual({ gold: 2 });
    expect(next.players[2].lost).toEqual({ gold: 2 });
    expect(next.players[0].picks[0].targets).toEqual([1, 2]);
    expect(next.log.find((e) => e.text.includes("stole"))?.text).toContain("stole 2 :gold: from Bo, and 2 :gold: from Cy");
    expect(rewardTally(next.players[0])).toEqual([
      { key: "exp", n: 1, text: "1 :experience:" },
      { key: "res-gold", n: 4, text: "4 :gold:" },
    ]);
    expect(rewardTally(next.players[1])).toEqual([{ key: "lost-gold", n: 2, text: "−2 :gold: stolen" }]);
    // A failed steal takes nothing and asks for nobody.
    expect(resolve(g, 0, null).players[1].lost).toBeUndefined();
  });

  it("takes both shares from the one rival in a 2-player game", () => {
    const g = withCard("highwaymen", { players: ["Ann", "Bo"] });
    const c = STEAL_CARDS.find((x) => x.id === "highwaymen")!;
    expect(stealTargets(g, c, 1)).toBe(1);
    expect(resolve(g, 0, 1, [1]).players[1].lost).toEqual({ gold: 4 });
  });

  it("steals an income step from one player", () => {
    const g = withCard("corsairs");
    const next = resolve(g, 0, 2, [2]);
    expect(next.players[2].lost).toEqual({ "income-gold": 1, gold: 6 });
    expect(rewardTally(next.players[0]).map((t) => t.text)).toEqual([
      "1 :experience:",
      "6 :gold:",
      "+1 :gold: income step",
    ]);
    expect(rewardTally(next.players[2]).map((t) => t.text)).toEqual(["−6 :gold: stolen", "−1 :gold: income step (stolen)"]);
  });
});
