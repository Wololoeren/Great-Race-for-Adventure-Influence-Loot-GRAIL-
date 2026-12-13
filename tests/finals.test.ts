import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FIELD_TABLE, fightUnits } from "@/cards/difficulty";
import { ALLIANCE_ARMY } from "@/game/alliance";
import { NEUTRAL_UNITS } from "@/cards/units";
import {
  HORDE_FIGHTS,
  fightAlliance,
  fightGauntlet,
  fightHorde,
  fightWarlords,
  finalBattle,
  finalFights,
  gauntletWins,
  hordeUnlocked,
  vpGoal,
  warlordFront,
  warlordWins,
} from "@/game/coop";
import { DEFAULT_SLOTS, newGame, type GameState, type Settings } from "@/game/engine";
import {
  MAX_UNITS,
  WARLORD_FIGHTS,
  WARLORD_TARGET,
  drawWarlords,
  foeText,
  foeWeight,
  isMixed,
  standing,
  warlordPool,
  warlordText,
  warlordUnits,
  warlordWeight,
} from "@/game/finals";

const coop = (extra: Partial<Settings>, players = ["Ann", "Bo"]): GameState => {
  const g = newGame({
    mode: "coop",
    players,
    slots: DEFAULT_SLOTS,
    length: "short",
    rules: 0,
    difficulties: ["normal", "hard"],
    seed: "FINAL",
    golden: [],
    ...extra,
  });
  return g;
};

const unlock = (g: GameState) => {
  g.players[0].renown = vpGoal(g);
  return g;
};

describe("the Titans' Gauntlet", () => {
  it("is one free level VII fight per player, at the hardest difficulty", () => {
    let g = coop({ final: "gauntlet" }, ["Ann", "Bo", "Cy"]);
    expect(finalBattle(g)).toBe("gauntlet");
    expect(fightUnits(7, "hard")).toEqual(["golden", "azure", "azure"]);
    // Locked until the goal.
    expect(fightGauntlet(g, true)).toBe(g);
    g = unlock(g);
    expect(hordeUnlocked(g)).toBe(true);
    // Not the Horde's or the Alliance's.
    expect(fightHorde(g, 0)).toBe(g);
    expect(fightAlliance(g, "Castle", true)).toBe(g);
    g = fightGauntlet(g, false);
    expect(gauntletWins(g)).toBe(0);
    expect(g.log[0].text).toBe("Ann lost the VII Hard fight of the Titans' Gauntlet.");
    g = fightGauntlet(g, true);
    expect(g.log[0].text).toBe("Bo won the VII Hard fight of the Titans' Gauntlet: 2 fights left.");
    g = fightGauntlet(g, true);
    expect(g.over).toBe(false);
    g = fightGauntlet(g, true);
    expect(gauntletWins(g)).toBe(finalFights(g));
    expect(g.over).toBe(true);
    expect(g.coop!.won).toBe(true);
    expect(g.log[0].text).toBe("The Titans' Gauntlet is beaten: the party wins!");
  });
});

describe("the Warlords' Muster", () => {
  it("has 20 armies, each about as hard as a level VII Hard fight", () => {
    expect(WARLORD_FIGHTS).toHaveLength(20);
    expect(new Set(WARLORD_FIGHTS.map((f) => f.id)).size).toBe(20);
    for (const f of WARLORD_FIGHTS) {
      expect(warlordWeight(f), f.name).toBeGreaterThanOrEqual(WARLORD_TARGET * 0.9);
      expect(warlordWeight(f), f.name).toBeLessThanOrEqual(WARLORD_TARGET * 1.15);
    }
    const kinds = new Set(WARLORD_FIGHTS.flatMap((f) => f.foes.map((x) => (x.kind === "faction" ? (x.faction ? "of" : "any") : x.kind))));
    expect([...kinds].sort()).toEqual(["any", "named", "neutral", "of"]);
    expect(WARLORD_FIGHTS.some((f) => f.foes.some((x) => !!x.stacked))).toBe(true);
    // A Stack token on an azure unit is a whole fight on its own: an army
    // with one has nothing else.
    for (const f of WARLORD_FIGHTS) {
      for (const x of f.foes) {
        const azure = x.kind === "neutral" ? x.tier === "azure" : x.kind === "named" && NEUTRAL_UNITS[x.unit].tier === "azure";
        if (azure && x.stacked) expect(warlordUnits(f), f.name).toBe(1);
      }
    }
    expect(foeWeight({ kind: "neutral", tier: "azure", n: 1, stacked: 1 })).toBe(WARLORD_TARGET);
  });

  it("never asks one side of a fight for more than 5 units, the Battlefield's room", () => {
    for (const f of WARLORD_FIGHTS) expect(warlordUnits(f), f.name).toBeLessThanOrEqual(MAX_UNITS);
    // The other final battles and the Table's fights keep to it too.
    for (const byLength of Object.values(ALLIANCE_ARMY)) {
      for (const a of Object.values(byLength)) {
        expect(a.pack[1] - a.pack[0] + 1 + (a.few ? 1 : 0)).toBeLessThanOrEqual(MAX_UNITS);
      }
    }
    for (const row of Object.values(FIELD_TABLE)) {
      for (const units of Object.values(row)) expect(units.length).toBeLessThanOrEqual(MAX_UNITS);
    }
    expect(Math.max(...HORDE_FIGHTS.map((f) => f.units))).toBeLessThanOrEqual(MAX_UNITS);
  });

  it("writes its armies in card text", () => {
    const text = (id: string) => warlordText(WARLORD_FIGHTS.find((f) => f.id === id)!);
    expect(text("lone-terror")).toBe("1 :azure: with a Stack token");
    expect(text("holy-crusade")).toBe("Castle tier 5–6 Pack + Castle tier 7 Pack with a Stack token + 1 neutral :bronze:");
    expect(text("dragon-pact")).toBe("Rampart tier 7 Pack + neutral Crystal Dragons :azure: + 1 neutral :golden:");
    expect(text("rebel-champions")).toBe("An unused faction tier 6–7 Pack each with a Stack token + 1 neutral :silver:");
    // An all-neutral army needs no "neutral".
    expect(text("dragon-roost")).toBe("Crystal Dragons :azure: + 1 :azure: + 1 :golden:");
    // In an army with faction units, every neutral part says so.
    for (const f of WARLORD_FIGHTS.filter(isMixed)) {
      for (const foe of f.foes) if (foe.kind !== "faction") expect(foeText(foe, true), f.name).toMatch(/neutral /i);
      expect(warlordText(f).match(/neutral /gi)?.length, f.name).toBe(f.foes.filter((x) => x.kind !== "faction").length);
    }
    expect(text("heavens-wrath")).toBe("Archangels :golden: with a Stack token + 2 :golden: + 1 :azure:");
    expect(foeText({ kind: "faction", levels: [3, 7], side: "few" })).toBe("an unused faction tier 3–7 Few");
  });

  it("lists every army in the rules", () => {
    const rules = readFileSync("docs/RULES.md", "utf8");
    for (const f of WARLORD_FIGHTS) expect(rules).toContain(`| ${f.name} | ${warlordText(f)} |`);
  });

  it("leaves out the armies whose factions are not available", () => {
    const ids = (available: string[]) => warlordPool(available as never).map((f) => f.id);
    const none = ids([]);
    expect(none.every((id) => WARLORD_FIGHTS.find((f) => f.id === id)!.foes.every((x) => x.kind !== "faction"))).toBe(true);
    expect(none).toHaveLength(9);
    expect(ids(["Castle"])).toContain("holy-crusade");
    expect(ids(["Castle"])).toContain("renegade-legion");
    expect(ids(["Castle"])).not.toContain("lich-legion");
    expect(drawWarlords("S", ["Castle"]).sort()).toEqual(ids(["Castle"]).sort());
  });

  it("stands 3 armies at a time, one free fight per player; the last win wins", () => {
    let g = coop({ final: "warlords", warlords: drawWarlords("FINAL", []) });
    const [a, b, c, d] = g.settings.warlords!;
    expect(warlordFront(g).map((f) => f.id)).toEqual([a, b, c]);
    expect(fightWarlords(g, a, true)).toBe(g);
    g = unlock(g);
    // Only an army standing may be fought.
    expect(fightWarlords(g, d, true)).toBe(g);
    g = fightWarlords(g, b, false);
    expect(warlordWins(g)).toEqual([]);
    // 2 players: after the first win 1 is left, so the beaten one is not replaced.
    g = fightWarlords(g, b, true);
    expect(warlordWins(g)).toEqual([b]);
    expect(warlordFront(g).map((f) => f.id)).toEqual([a, c]);
    g = fightWarlords(g, c, true);
    expect(g.over).toBe(true);
    expect(g.coop!.won).toBe(true);
  });

  it("replaces a beaten army while 3 or more fights are left", () => {
    expect(standing(["a", "b", "c", "d", "e"], ["b"], 4, 3)).toEqual(["a", "c", "d"]);
    expect(standing(["a", "b", "c", "d", "e"], ["b", "d"], 4, 3)).toEqual(["a", "c"]);
    expect(standing(["a", "b", "c"], ["a", "b", "c"], 3, 3)).toEqual([]);
  });
});
