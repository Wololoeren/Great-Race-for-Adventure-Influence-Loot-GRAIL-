import { describe, expect, it } from "vitest";
import type { Difficulty } from "@/cards/types";
import {
  buyRenown,
  fightHorde,
  hordeFights,
  hordeResult,
  hordeStack,
  hordeUnlocked,
  partyVp,
  renownPrice,
  goldenReady,
  goalFor,
  goldenInPlay,
  goldenPrice,
  maelstromCount,
  payGolden,
  vpGoal,
} from "@/game/coop";
import { GOLDEN_IDS, randomGolden } from "@/game/golden";
import { DEFAULT_SLOTS, DIFFICULTIES, newGame, resolve, type GameState } from "@/game/engine";
import { rewardTally } from "@/game/tally";

const coop = (players = 3, difficulties: Difficulty[] = [...DIFFICULTIES]): GameState =>
  newGame({
    mode: "coop",
    players: Array.from({ length: players }, (_, i) => `P${i + 1}`),
    slots: DEFAULT_SLOTS,
    length: "short",
    rules: 0,
    difficulties,
    seed: "PARTY",
  });

/** The player whose turn it is fails the first card on the Table: the turn passes. */
const pass = (g: GameState) => resolve(g, g.table.findIndex((t) => t !== null), null);

/** A Coop game whose party has reached its goal. */
const unlocked = (players = 3, difficulties?: Difficulty[]): GameState => {
  const g = coop(players, difficulties);
  g.players[0].renown = vpGoal(g);
  return g;
};

describe("the Altar of Renown", () => {
  it("sells 1 victory point; each use raises that price by its base", () => {
    let g = coop();
    expect(["gold", "building", "valuable"].map((r) => renownPrice(g, r as "gold"))).toEqual([5, 3, 1]);
    g = buyRenown(g, "valuable");
    expect(renownPrice(g, "valuable")).toBe(2);
    expect(renownPrice(g, "gold")).toBe(5);
    g = buyRenown(pass(g), "valuable");
    g = buyRenown(pass(g), "gold");
    expect(renownPrice(g, "valuable")).toBe(3);
    expect(renownPrice(g, "gold")).toBe(10);
    expect(partyVp(g)).toBe(3);
    expect(g.players.map((p) => p.renown ?? 0)).toEqual([1, 1, 1]);
    expect(rewardTally(g.players[0])).toEqual([{ key: "vp", n: 1, text: "1 Victory point" }]);
  });

  it("is used once a turn, on top of the card picked from the Table, and takes no slot", () => {
    const g = coop();
    const next = buyRenown(g, "gold");
    // Still the same player's turn, the Table untouched: they go on to pick a card.
    expect(next.turn).toBe(0);
    expect(next.table).toEqual(g.table);
    expect(goldenReady(next)).toBe(false);
    expect(buyRenown(next, "valuable")).toBe(next);
    // The card from the Table ends the turn as usual; the next player may use one again.
    const after = pass(next);
    expect(after.turn).toBe(1);
    expect(goldenReady(after)).toBe(true);
  });

  it("is not in Clash", () => {
    const g = newGame({ ...coop().settings, mode: "clash" });
    expect(buyRenown(g, "gold")).toBe(g);
    expect(hordeUnlocked(g)).toBe(false);
  });
});

describe("the final battle: the Neutral Horde", () => {
  it("unlocks at the rounds less 3, times the players, halved", () => {
    // Short: 10 rounds. 2 players: 7 points; 4 players: 14.
    expect(goalFor("short", 2)).toBe(7);
    expect(goalFor("medium", 3)).toBe(15);
    // Rounded up: (16 - 3) x 3 / 2 = 19.5.
    expect(goalFor("long", 3)).toBe(20);
    const g = coop(4);
    expect(vpGoal(g)).toBe(14);
    expect(hordeUnlocked(g)).toBe(false);
    g.players[1].renown = 13;
    expect(hordeUnlocked(g)).toBe(false);
    g.players[2].renown = 1;
    expect(hordeUnlocked(g)).toBe(true);
  });

  it("stacks the length's higher fight level, then the lower, then the higher... of the hardest difficulty", () => {
    // Short: levels V and IV.
    const g = unlocked(3, ["easy", "hard"]);
    expect(hordeFights(g)).toEqual([
      { level: 5, difficulty: "hard" },
      { level: 4, difficulty: "hard" },
      { level: 5, difficulty: "hard" },
    ]);
    // Hard V: 2 silver, 2 golden; Hard IV: 3 silver.
    const stack = hordeStack(g);
    expect(stack).toHaveLength(4 + 3 + 4);
    expect(stack.filter((t) => t === "golden")).toHaveLength(4);
    // Medium: VI and V; Long: VII and VI.
    for (const [length, levels] of [
      ["medium", [6, 5, 6]],
      ["long", [7, 6, 7]],
    ] as const) {
      const h: GameState = { ...g, settings: { ...g.settings, length } };
      expect(hordeFights(h).map((f) => f.level)).toEqual(levels);
    }
  });

  it("draws 5, 4 or 3 units for 1, 2 or 3 valuables; a win removes them, a loss shuffles them back", () => {
    let g = unlocked(3);
    const size = hordeStack(g).length;
    g = fightHorde(g, 0);
    expect(g.coop!.drawn).toBe(5);
    // Nothing else happens while the battle is fought.
    expect(resolve(g, 0, 0)).toBe(g);
    expect(buyRenown(g, "gold")).toBe(g);
    g = hordeResult(g, false);
    expect(hordeStack(g)).toHaveLength(size);
    // The fight was the player's pick for the turn: the turn passes.
    expect(g.turn).toBe(1);
    // A golden card first, then the fight, in one turn.
    g = buyRenown(g, "gold");
    g = hordeResult(fightHorde(g, 2), true);
    expect(hordeStack(g)).toHaveLength(size - 3);
    expect(g.turn).toBe(2);
  });

  it("is beaten when its stack is empty: the party wins at once", () => {
    let g = unlocked(2, ["easy"]);
    // Easy V (4 units) and Easy IV (3 units): 7 units.
    expect(hordeStack(g)).toHaveLength(7);
    g = hordeResult(fightHorde(g, 0), true);
    expect(g.over).toBe(false);
    g = hordeResult(fightHorde(pass(g), 0), true);
    expect(g.coop!.won).toBe(true);
    expect(g.over).toBe(true);
  });
});

describe("the golden cards chosen at setup", () => {
  const all = (): GameState => {
    const g = coop();
    g.settings.golden = [...GOLDEN_IDS];
    return g;
  };

  it("are the ones chosen, the Altar alone in older saves", () => {
    expect(goldenInPlay(coop())).toEqual(["renown"]);
    expect(goldenInPlay(all())).toEqual(["renown", "maelstrom", "bazaar", "artifacts", "spells", "abilities"]);
    const g = coop();
    g.settings.golden = ["spells"];
    expect(payGolden(g, "renown", "gold")).toBe(g);
    expect(payGolden(g, "spells", "gold")).not.toBe(g);
  });

  it("each keep their own prices, rising like the Altar's", () => {
    let g = payGolden(all(), "bazaar", "gold");
    expect(goldenPrice(g, "bazaar", "gold")).toBe(10);
    expect(goldenPrice(g, "artifacts", "gold")).toBe(5);
    expect(goldenPrice(g, "renown", "gold")).toBe(5);
    g = payGolden(pass(g), "artifacts", "building");
    expect(goldenPrice(g, "artifacts", "building")).toBe(6);
    expect(g.log[0].text).toBe("P2 paid 3 :building: at the Artifact Merchant: Search (2) :artifact: Artifacts.");
  });

  it("share the once-a-turn rule with the Altar and the Horde", () => {
    const g = payGolden(all(), "spells", "valuable");
    expect(goldenReady(g)).toBe(false);
    expect(payGolden(g, "renown", "gold")).toBe(g);
    expect(g.turn).toBe(0);
  });

  it("count their rewards in the player's tally", () => {
    let g = payGolden(all(), "bazaar", "gold");
    do g = pass(g);
    while (g.turn !== 0);
    g = payGolden(g, "spells", "gold");
    expect(rewardTally(g.players[0]).map((l) => l.text)).toEqual(
      expect.arrayContaining(["1 :magic: Spell card", "1 :trade: Trading Post visit"]),
    );
  });

  it("the Maelstrom replaces 2 Table cards: both are discarded, then refilled from the deck", () => {
    const g = all();
    g.table[1]!.pile = 3;
    const gone = [g.table[1]!.id, g.table[3]!.id];
    // It needs 2 different cards on the Table.
    expect(payGolden(g, "maelstrom", "gold")).toBe(g);
    expect(payGolden(g, "maelstrom", "gold", [1])).toBe(g);
    expect(payGolden(g, "maelstrom", "gold", [1, 1])).toBe(g);
    const next = payGolden(g, "maelstrom", "gold", [1, 3]);
    expect(next.discard).toEqual(expect.arrayContaining(gone));
    expect(next.table[1]).toEqual({ id: g.deck[0], pile: 0 });
    expect(next.table[3]).toEqual({ id: g.deck[1], pile: 0 });
    expect(next.table.filter((t) => t !== null)).toHaveLength(g.table.length);
    expect(next.turn).toBe(0);
    expect(next.log[0].cards).toEqual([...gone, g.deck[0], g.deck[1]]);
    expect(rewardTally(next.players[0])).toEqual([]);
    // A Table of 1 card: the Maelstrom replaces that one.
    const small = all();
    small.table = [small.table[0]];
    expect(maelstromCount(small)).toBe(1);
    expect(payGolden(small, "maelstrom", "gold", [0]).table[0]!.id).toBe(small.deck[0]);
  });

  it("can be drawn at random for a game, the same for the same seed", () => {
    expect(randomGolden("SEED", 3)).toHaveLength(3);
    expect(new Set(randomGolden("SEED", 6))).toEqual(new Set(GOLDEN_IDS));
    expect(randomGolden("SEED", 3)).toEqual(randomGolden("SEED", 3));
    expect(randomGolden("SEED", 0)).toEqual([]);
  });
});
