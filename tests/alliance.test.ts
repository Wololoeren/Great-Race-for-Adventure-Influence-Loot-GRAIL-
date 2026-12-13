import { describe, expect, it } from "vitest";
import type { Difficulty } from "@/cards/types";
import { ALLIANCE_ARMY, armyText, availableFactions, chooseFinal, drawAlliance, type Faction } from "@/game/alliance";
import {
  allianceArmy,
  allianceFront,
  allianceWins,
  fightAlliance,
  fightHorde,
  finalBattle,
  hordeUnlocked,
  vpGoal,
} from "@/game/coop";
import { DEFAULT_SLOTS, endTurn, newGame, type GameState } from "@/game/engine";

const coop = (
  alliance?: string[],
  difficulties: Difficulty[] = ["easy", "normal"],
  players = ["Ann", "Bo"],
): GameState =>
  newGame({
    mode: "coop",
    players,
    slots: DEFAULT_SLOTS,
    length: "short",
    rules: 0,
    difficulties,
    seed: "ALLY",
    golden: [],
    ...(alliance && { alliance: alliance as never }),
  });

describe("the Faction Alliance", () => {
  it("draws from the factions owned and not played, with 3 or more, or none: the Neutral Horde then", () => {
    const available = availableFactions(["Castle", "Tower", "Cove", "Inferno"], ["Tower"]);
    expect(available).toEqual(["Castle", "Inferno", "Cove"]);
    expect([...drawAlliance("S", available)!].sort()).toEqual([...available].sort());
    expect(drawAlliance("S", ["Castle", "Cove"])).toBeUndefined();
    expect(finalBattle(coop())).toBe("horde");
    expect(finalBattle(coop(["Castle", "Inferno", "Cove"]))).toBe("alliance");
  });

  it("sizes its armies by the hardest difficulty and the length", () => {
    expect(armyText(ALLIANCE_ARMY.easy.short)).toBe("Levels 1–3 as a Pack, level 4 as a Few");
    expect(armyText(ALLIANCE_ARMY.impossible.medium)).toBe("Levels 3–7 as a Pack, a Stack token on levels 3 and 4");
    expect(allianceArmy(coop(["Castle", "Inferno", "Cove"]))).toEqual({ pack: [1, 5] });
  });

  it("lets the players choose the final battle, or draw it at random", () => {
    const all = availableFactions(["Castle", "Tower", "Cove", "Inferno"], []);
    expect(chooseFinal("S", "horde", all)).toEqual({ final: "horde" });
    expect(chooseFinal("S", "alliance", all).alliance).toHaveLength(4);
    expect(chooseFinal("S", "alliance", ["Castle", "Cove"])).toEqual({ final: "horde" });
    expect(chooseFinal("S", "gauntlet", all)).toEqual({ final: "gauntlet" });
    expect(chooseFinal("S", "warlords", all).warlords?.length).toBeGreaterThan(9);
    const drawn = new Set(Array.from({ length: 80 }, (_, i) => chooseFinal(`R${i}`, "random", all).final));
    expect([...drawn].sort()).toEqual(["alliance", "gauntlet", "horde", "warlords"]);
    // Too few factions for the Alliance: Random draws one of the other three.
    const few = new Set(Array.from({ length: 80 }, (_, i) => chooseFinal(`R${i}`, "random", ["Cove"]).final));
    expect([...few].sort()).toEqual(["gauntlet", "horde", "warlords"]);
  });

  it("is fought for free once unlocked, one army a pick; one win per player wins", () => {
    let g = coop(["Castle", "Inferno", "Cove"]);
    expect(fightAlliance(g, "Castle", true)).toBe(g);
    g.players[0].renown = vpGoal(g);
    expect(hordeUnlocked(g)).toBe(true);
    expect(fightHorde(g, 0)).toBe(g);
    // 2 players: 2 fights, from the 3 standing.
    g = fightAlliance(g, "Inferno", true);
    expect(allianceWins(g)).toEqual(["Inferno"]);
    expect(allianceFront(g)).toEqual(["Castle", "Cove"]);
    // No golden cards: the fight ends the turn.
    expect(g.turn).toBe(1);
    // A beaten army is not fought again; a loss changes nothing.
    expect(fightAlliance(g, "Inferno", true)).toBe(g);
    g = fightAlliance(g, "Castle", false);
    expect(allianceWins(g)).toEqual(["Inferno"]);
    g = fightAlliance(g, "Cove", true);
    expect(g.over).toBe(true);
    expect(g.coop!.won).toBe(true);
    expect(endTurn(g)).toBe(g);
  });

  it("replaces a beaten army while 3 or more fights are left, then lets them dwindle", () => {
    const order: Faction[] = ["Castle", "Inferno", "Cove", "Tower", "Rampart"];
    let g = coop(order, undefined, ["A", "B", "C", "D", "E"]);
    g.players[0].renown = vpGoal(g);
    expect(allianceFront(g)).toEqual(["Castle", "Inferno", "Cove"]);
    g = fightAlliance(g, "Inferno", true); // 4 left: Tower comes in
    expect(allianceFront(g)).toEqual(["Castle", "Cove", "Tower"]);
    g = fightAlliance(g, "Castle", true); // 3 left: Rampart comes in
    expect(allianceFront(g)).toEqual(["Cove", "Tower", "Rampart"]);
    g = fightAlliance(g, "Tower", true); // 2 left: no replacement
    expect(allianceFront(g)).toEqual(["Cove", "Rampart"]);
    g = fightAlliance(g, "Cove", true);
    expect(allianceFront(g)).toEqual(["Rampart"]);
    expect(g.over).toBe(false);
    g = fightAlliance(g, "Rampart", true);
    expect(g.over).toBe(true);
    expect(g.coop!.won).toBe(true);
  });

  it("brings a beaten faction back when no other is left", () => {
    let g = coop(["Castle", "Inferno", "Cove"], undefined, ["A", "B", "C", "D"]);
    g.players[0].renown = vpGoal(g);
    g = fightAlliance(g, "Inferno", true); // 3 left: only Inferno can come back
    expect(allianceFront(g)).toEqual(["Castle", "Cove", "Inferno"]);
  });

  it("reads a save from before, with the factions beaten by index", () => {
    const g = coop(["Castle", "Inferno", "Cove"]);
    const old = { ...g, coop: { ...g.coop!, allied: [1] } };
    expect(allianceWins(old)).toEqual(["Inferno"]);
    expect(allianceFront(old)).toEqual(["Castle", "Cove"]);
  });
});
