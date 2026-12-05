import { describe, expect, it } from "vitest";
import { card } from "@/cards/catalogue";
import { DEFAULT_SLOTS, DIFFICULTIES, newGame, resolve, type GameState } from "@/game/engine";
import { earnedFromCards, points } from "@/game/scoring";
import { rewardTally } from "@/game/tally";

const game = (): GameState =>
  newGame({
    players: ["Ann", "Bo"],
    slots: DEFAULT_SLOTS,
    length: "short",
    rules: 0,
    difficulties: [...DIFFICULTIES],
    seed: "TALLY",
  });

describe("Tree of Knowledge", () => {
  it("sells experience at 5 gold each, and nothing else", () => {
    const tree = card("tree-of-knowledge")!;
    expect(tree.tiers.map((t) => t.cost)).toEqual([5, 10, 15].map((n) => ({ kind: "pay", res: "gold", n })));
    expect(tree.tiers.map((t) => t.reward)).toEqual([1, 2, 3].map((n) => [{ kind: "exp", n }]));
  });
});

describe("the reward tally", () => {
  it("adds up every tier a player resolved, doubled when the rule doubled it, and skips failures", () => {
    const g = game();
    const pick = (cardId: string, tier: number | null, doubled = false) => ({
      round: 1,
      cardId,
      tier,
      treasure: 0,
      kind: "gold" as const,
      doubled,
    });
    g.players[0].picks = [
      pick("tree-of-knowledge", 2),
      pick("tree-of-knowledge", 0, true),
      pick("tree-of-knowledge", null),
      pick("obelisk", 1),
    ];
    const tally = rewardTally(g.players[0]);
    // Experience: 3, then 1 doubled, and 1 for each of the 3 cards resolved.
    expect(tally.map((t) => [t.key, t.n])).toEqual([
      ["vp", 2],
      ["exp", 3 + 2 + 3],
    ]);
    expect(tally[1].text).toBe("8 :experience:");
    expect(rewardTally(g.players[1])).toEqual([]);
  });

  it("adds the treasure piles taken: resources to resources, a Search pile to one card", () => {
    const g = game();
    g.players[0].picks = [
      { round: 1, cardId: "imp-cache", tier: 0, treasure: 4, kind: "gold", doubled: false },
      { round: 1, cardId: "shipwreck", tier: null, treasure: 5, kind: "artifact", doubled: false },
      { round: 2, cardId: "signal-fire", tier: null, treasure: 2, kind: "card", doubled: false },
    ];
    expect(rewardTally(g.players[0]).map((t) => [t.key, t.n])).toEqual([
      ["exp", 1],
      ["res-gold", 11 + 4],
      ["draw", 2],
      ["search-artifact", 1],
    ]);
    expect(earnedFromCards(g, "gold")).toEqual([15, 0]);
    expect(points({ ...g, over: true }).rows.goldEarned).toEqual([1, 0]);
  });
});

describe("the game log", () => {
  it("names the card resolved by id, so it can be shown", () => {
    const g = game();
    const id = g.table[0]!.id;
    const next = resolve(g, 0, 0);
    const entry = next.log.find((e) => e.text.includes("resolved"))!;
    expect(entry.cards).toEqual([id]);
    expect(entry.text).toContain(card(id)!.name);
  });
});
