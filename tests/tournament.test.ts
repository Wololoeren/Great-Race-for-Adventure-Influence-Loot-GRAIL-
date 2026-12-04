import { describe, expect, it } from "vitest";
import { DEFAULT_SLOTS, DIFFICULTIES, MAX_PLAYERS, MIN_PLAYERS, newGame, type GameState } from "@/game/engine";
import { points } from "@/game/scoring";
import { BATTLE_VP, battles, finished, formatFor, seeds, setWinner, sidePlayer, wins } from "@/game/tournament";

const game = (n: number, seed = "CUP"): GameState => ({
  ...newGame({
    players: Array.from({ length: n }, (_, i) => `P${i + 1}`),
    slots: DEFAULT_SLOTS,
    length: "short",
    rules: 0,
    difficulties: [...DIFFICULTIES],
    seed,
  }),
  over: true,
});

/** Every player's first-round battles, before any winner is known. */
const fights = (g: GameState) => {
  const count = g.players.map(() => 0);
  for (const b of battles(g)) {
    for (const s of [b.a, b.b]) {
      const p = sidePlayer(g, s);
      if (p !== null) count[p] += 1;
    }
  }
  return count;
};

describe("the Clash tournament", () => {
  it("plays a full knockout with 4 or 8 players, a ring with any other count", () => {
    for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) {
      const g = game(n);
      expect([...seeds(g)].sort()).toEqual(g.players.map((_, i) => i));
      if (formatFor(n) === "knockout") {
        expect(battles(g)).toHaveLength(n - 1);
        expect(battles(g).at(-1)!.stage).toBe("Final");
      } else {
        // Everybody fights exactly twice.
        expect(fights(g)).toEqual(g.players.map(() => 2));
      }
    }
    expect([4, 8].map(formatFor)).toEqual(["knockout", "knockout"]);
    expect([2, 3, 5, 6, 7].map(formatFor).every((f) => f === "ring")).toBe(true);
  });

  it("sends knockout winners on, so the champion of 8 fights 3 battles", () => {
    let g = game(8);
    const all = battles(g);
    expect(sidePlayer(g, all[4].a)).toBeNull();
    // The first-named side wins every battle.
    for (const b of all) g = setWinner(g, b.index, sidePlayer(g, b.a)!);
    expect(finished(g)).toBe(true);
    const champion = sidePlayer(g, all[6].a)!;
    expect(wins(g)[champion]).toBe(3);
    expect(wins(g).reduce((a, b) => a + b, 0)).toBe(7);
    expect(points(g).rows.battles[champion]).toBe(3 * BATTLE_VP);
  });

  it("clears later results when an earlier knockout result changes", () => {
    let g = game(4);
    const [semi1, , final] = battles(g);
    const a = sidePlayer(g, semi1.a)!;
    const b = sidePlayer(g, semi1.b)!;
    g = setWinner(g, 0, a);
    g = setWinner(g, 1, sidePlayer(g, battles(g)[1].a)!);
    g = setWinner(g, 2, a);
    expect(wins(g)[a]).toBe(2);
    g = setWinner(g, 0, b);
    expect(g.battles![final.index]).toBeNull();
    expect(wins(g)[a]).toBe(0);
    expect(wins(g)[b]).toBe(1);
  });

  it("orders the ring so the first battles share no player", () => {
    const g = game(6);
    const firstThree = battles(g)
      .slice(0, 3)
      .flatMap((b) => [sidePlayer(g, b.a), sidePlayer(g, b.b)]);
    expect(new Set(firstThree).size).toBe(6);
  });
});
