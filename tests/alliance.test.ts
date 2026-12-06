import { describe, expect, it } from "vitest";
import type { Difficulty } from "@/cards/types";
import { ALLIANCE_ARMY, armyText, availableFactions, drawAlliance } from "@/game/alliance";
import {
  allianceArmy,
  alliedBeaten,
  fightAlliance,
  fightHorde,
  finalBattle,
  hordeUnlocked,
  vpGoal,
} from "@/game/coop";
import { DEFAULT_SLOTS, endTurn, newGame, type GameState } from "@/game/engine";

const coop = (alliance?: string[], difficulties: Difficulty[] = ["easy", "normal"]): GameState =>
  newGame({
    mode: "coop",
    players: ["Ann", "Bo"],
    slots: DEFAULT_SLOTS,
    length: "short",
    rules: 0,
    difficulties,
    seed: "ALLY",
    golden: [],
    ...(alliance && { alliance: alliance as never }),
  });

describe("the Faction Alliance", () => {
  it("draws 3 of the factions owned and not played, or none: the Neutral Horde then", () => {
    const available = availableFactions(["Castle", "Tower", "Cove", "Inferno"], ["Tower"]);
    expect(available).toEqual(["Castle", "Inferno", "Cove"]);
    expect(drawAlliance("S", available)).toHaveLength(3);
    expect(drawAlliance("S", ["Castle", "Cove"])).toBeUndefined();
    expect(finalBattle(coop())).toBe("horde");
    expect(finalBattle(coop(["Castle", "Inferno", "Cove"]))).toBe("alliance");
  });

  it("sizes its armies by the hardest difficulty and the length", () => {
    expect(armyText(ALLIANCE_ARMY.easy.short)).toBe("Levels 1–3 as a Pack, level 4 as a Few");
    expect(armyText(ALLIANCE_ARMY.impossible.medium)).toBe("Levels 3–7 as a Pack, a Stack token on levels 3 and 4");
    expect(allianceArmy(coop(["Castle", "Inferno", "Cove"]))).toEqual({ pack: [1, 5] });
  });

  it("is fought for free once unlocked, one army a pick; all three beaten wins", () => {
    let g = coop(["Castle", "Inferno", "Cove"]);
    expect(fightAlliance(g, 0, true)).toBe(g);
    g.players[0].renown = vpGoal(g);
    expect(hordeUnlocked(g)).toBe(true);
    expect(fightHorde(g, 0)).toBe(g);
    g = fightAlliance(g, 1, true);
    expect(alliedBeaten(g)).toEqual([1]);
    // No golden cards: the fight ends the turn.
    expect(g.turn).toBe(1);
    // A beaten army is not fought again; a loss changes nothing.
    expect(fightAlliance(g, 1, true)).toBe(g);
    g = fightAlliance(g, 0, false);
    expect(alliedBeaten(g)).toEqual([1]);
    g = fightAlliance(g, 0, true);
    expect(g.over).toBe(false);
    g = fightAlliance(g, 2, true);
    expect(g.over).toBe(true);
    expect(g.coop!.won).toBe(true);
    expect(endTurn(g)).toBe(g);
  });
});
