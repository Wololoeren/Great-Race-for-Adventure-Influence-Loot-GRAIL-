import { describe, expect, it } from "vitest";
import { CARDS } from "@/cards/catalogue";
import { DEFAULT_SLOTS, DIFFICULTIES, newGame, parseSave, type GameState } from "@/game/engine";
import { points, setScore, vpFromCards } from "@/game/scoring";

const game = (): GameState =>
  newGame({
    players: ["Ann", "Bo", "Cy"],
    slots: DEFAULT_SLOTS,
    length: "short",
    augmentations: false,
    difficulties: [...DIFFICULTIES],
    seed: "SCORE",
  });

const vpCard = CARDS.find((c) => c.family === "victory" && c.tiers[0].reward.some((r) => r.kind === "vp" && r.n === 1))!;

describe("end-game scoring", () => {
  it("counts Victory point cards from the tiers resolved, doubled when the rule doubled them", () => {
    const g = game();
    g.players[0].picks = [
      { round: 1, cardId: vpCard.id, tier: 2, treasure: 0, kind: "gold", doubled: false },
      { round: 2, cardId: vpCard.id, tier: 0, treasure: 0, kind: "gold", doubled: true },
    ];
    g.players[1].picks = [{ round: 1, cardId: vpCard.id, tier: null, treasure: 0, kind: "gold", doubled: false }];
    expect(vpFromCards(g)).toEqual([3 + 2, 0, 0]);
  });

  it("gives 1 point per level and building, and 1 point to the most, ties included", () => {
    let g = game();
    g = setScore(g, "heroLevel", 0, 4);
    g = setScore(g, "heroLevel", 1, 3);
    g = setScore(g, "buildings", 2, 5);
    g = setScore(g, "goldHeld", 0, 12);
    g = setScore(g, "goldHeld", 1, 12);
    g = setScore(g, "goldHeld", 2, 7);
    g = setScore(g, "valuableEarned", 2, 9);
    const { rows, total } = points(g);
    expect(rows.heroLevel).toEqual([4, 3, 0]);
    expect(rows.goldHeld).toEqual([1, 1, 0]);
    expect(rows.valuableEarned).toEqual([0, 0, 1]);
    // Nobody earned any building materials: nobody scores the row.
    expect(rows.buildingEarned).toEqual([0, 0, 0]);
    expect(total).toEqual([5, 4, 6]);
  });

  it("lets the players correct the Victory point cards, and clear a cell", () => {
    let g = game();
    g.players[0].picks = [{ round: 1, cardId: vpCard.id, tier: 1, treasure: 0, kind: "gold", doubled: false }];
    expect(points(g).rows.vpCards).toEqual([2, 0, 0]);
    g = setScore(g, "vpCards", 0, 5);
    expect(points(g).rows.vpCards).toEqual([5, 0, 0]);
    g = setScore(g, "vpCards", 0, null);
    expect(points(g).rows.vpCards).toEqual([2, 0, 0]);
    expect(setScore(g, "buildings", 1, -3).scores?.buildings).toEqual([null, 0, null]);
  });

  it("saves the table with the game", () => {
    const g = setScore(game(), "buildings", 1, 6);
    expect(parseSave(JSON.stringify(g))?.scores?.buildings).toEqual([null, 6, null]);
  });
});
