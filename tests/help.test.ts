import { describe, expect, it } from "vitest";
import { CARDS } from "@/cards/catalogue";
import { DEFAULT_SLOTS, DIFFICULTIES, newGame, resolve, type GameState } from "@/game/engine";
import { goldenSteps, nextSteps, resolveSteps, rewardSteps } from "@/game/help";
import { loadCostHelp } from "@/lib/rules";

const game = (mode: "clash" | "coop" = "clash"): GameState =>
  newGame({
    mode,
    players: ["Ann", "Bo", "Cy"],
    slots: DEFAULT_SLOTS,
    length: "short",
    rules: 0,
    difficulties: [...DIFFICULTIES],
    seed: "HELP",
  });

describe("Extra help steps", () => {
  it("pays, then gives the rewards in the order written, the experience, and the treasure last", () => {
    const g = game();
    const tree = CARDS.find((c) => c.name === "Tree of Knowledge")!;
    g.table[0] = { id: tree.id, pile: 2 };
    expect(resolveSteps(g, 0, 1)).toEqual([
      "Pay 10 :gold: gold to the bank.",
      expect.stringMatching(/^Gain 2 :experience: experience/),
      "Gain 1 :experience: experience for resolving the card.",
      "Take the treasure: 2 :building: building materials from the bank.",
    ]);
    // A failure: no reward, the treasure still taken.
    expect(resolveSteps(g, 0, null)).toEqual([
      "No reward and no experience.",
      "Take the treasure: 2 :building: building materials from the bank.",
    ]);
  });

  it("gives a Search that repeats one step each time", () => {
    expect(rewardSteps({ kind: "search", deck: "spell", reveal: 3, times: 2 })).toEqual([
      "Search the Spell deck: draw its top 3 cards, take 1 into your hand and put the others on its discard pile, in any order you like.",
      "Again: search the Spell deck: draw its top 3 cards, take 1 into your hand and put the others on its discard pile, in any order you like.",
    ]);
  });

  it("says what comes next: the next player, or a golden card still free", () => {
    const g = game();
    expect(nextSteps(resolve(g, 0, null), 0)[0]).toMatch(/^Your turn is over\. Bo's turn/);
    const c = game("coop");
    const after = resolve(c, 0, null);
    expect(nextSteps(after, 0)).toEqual(["You may still use a golden card.", "When you are done, tap End turn."]);
    expect(goldenSteps(c, "renown", { res: "valuable" })).toEqual([
      "Pay 1 :valuable: valuables to the bank.",
      "The party gains 1 victory point. The app counts it.",
    ]);
  });
});

describe("card help", () => {
  it("has the rules' explanation of every cost", () => {
    const help = loadCostHelp();
    for (const kind of ["combat", "attack", "defense", "power", "pay", "discard", "remove", "removeAbility", "sacrifice", "bank"] as const) {
      expect(help[kind], kind).toMatch(/<p>/);
    }
    expect(help.attack).toContain("Paralysis token");
  });
});
