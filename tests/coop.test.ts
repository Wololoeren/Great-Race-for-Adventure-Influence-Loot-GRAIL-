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
  vpGoal,
} from "@/game/coop";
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

describe("the Neutral Horde", () => {
  it("unlocks at the rounds less 3, times the players, halved", () => {
    // Short: 9 rounds. 2 players: 6 points; 4 players: 12.
    expect(goalFor("short", 2)).toBe(6);
    expect(goalFor("medium", 3)).toBe(15);
    // Rounded up: (16 - 3) x 3 / 2 = 19.5.
    expect(goalFor("long", 3)).toBe(20);
    const g = coop(4);
    expect(vpGoal(g)).toBe(12);
    expect(hordeUnlocked(g)).toBe(false);
    g.players[1].renown = 11;
    expect(hordeUnlocked(g)).toBe(false);
    g.players[2].renown = 1;
    expect(hordeUnlocked(g)).toBe(true);
  });

  it("stacks a level VII fight, then VI, then VII... of the hardest difficulty chosen", () => {
    const g = unlocked(3, ["easy", "hard"]);
    expect(hordeFights(g)).toEqual([
      { level: 7, difficulty: "hard" },
      { level: 6, difficulty: "hard" },
      { level: 7, difficulty: "hard" },
    ]);
    // Hard VII: golden, azure, azure; Hard VI: silver, silver, 3 golden.
    const stack = hordeStack(g);
    expect(stack).toHaveLength(3 + 5 + 3);
    expect(stack.filter((t) => t === "azure")).toHaveLength(4);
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
    // The fight was the player's golden card: they still pick from the Table.
    expect(g.turn).toBe(0);
    expect(fightHorde(g, 0)).toBe(g);
    g = hordeResult(fightHorde(pass(g), 2), true);
    expect(hordeStack(g)).toHaveLength(size - 3);
    expect(g.turn).toBe(1);
  });

  it("is beaten when its stack is empty: the party wins at once", () => {
    let g = unlocked(2, ["easy"]);
    // Easy VII (1 azure) and Easy VI (5 units): 6 units.
    expect(hordeStack(g)).toHaveLength(6);
    g = hordeResult(fightHorde(g, 0), true);
    expect(g.over).toBe(false);
    g = hordeResult(fightHorde(pass(g), 0), true);
    expect(g.coop!.won).toBe(true);
    expect(g.over).toBe(true);
  });
});
