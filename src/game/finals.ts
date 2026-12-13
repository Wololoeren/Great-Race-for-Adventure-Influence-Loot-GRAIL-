import { UNIT_WEIGHT, fightWeight } from "@/cards/difficulty";
import type { UnitTier } from "@/cards/types";
import { NEUTRAL_UNITS, UNIT_WORTH } from "@/cards/units";
import { rngFor, shuffle } from "@/lib/rng";
import type { Faction } from "./alliance";

/**
 * Coop's final battles, chosen at setup (or drawn at random):
 * - the **Neutral Horde**: a stack of neutral units, fought down a few at a
 *   time (coop.ts);
 * - the **Faction Alliance**: one free fight per player against the armies
 *   of factions nobody plays, three standing at a time (alliance.ts);
 * - the **Titans' Gauntlet**: one free level VII fight per player, at the
 *   hardest difficulty chosen;
 * - the **Warlords' Muster**: one free fight per player against armies from
 *   a pool of 20 (`WARLORD_FIGHTS`), each about as hard as a level VII Hard
 *   fight and at most `MAX_UNITS` units, three standing at a time.
 */

export type FinalKind = "horde" | "alliance" | "gauntlet" | "warlords";

export const FINAL_KINDS: FinalKind[] = ["horde", "alliance", "gauntlet", "warlords"];

export const FINAL_NAME: Record<FinalKind, string> = {
  horde: "Neutral Horde",
  alliance: "Faction Alliance",
  gauntlet: "Titans' Gauntlet",
  warlords: "Warlords' Muster",
};

/** One part of a Warlords' army. */
export type Foe =
  /** `n` neutral units of a tier, from the neutral deck; `stacked` of them
   * with a Stack token. */
  | { kind: "neutral"; tier: UnitTier; n: number; stacked?: number }
  /** A neutral unit found by name in the neutral deck. */
  | { kind: "named"; unit: keyof typeof NEUTRAL_UNITS; stacked?: boolean }
  /** A faction's units of these tiers (1 the weakest, 7 the strongest),
   * from and to, on one side of their cards; without `faction`, an unused
   * faction: one nobody plays (the players choose which). */
  | { kind: "faction"; faction?: Faction; levels: [number, number]; side: "pack" | "few"; stacked?: number[] };

export interface WarlordFight {
  id: string;
  name: string;
  foes: Foe[];
}

const neutral = (tier: UnitTier, n: number, stacked?: number): Foe => ({ kind: "neutral", tier, n, stacked });
const named = (unit: keyof typeof NEUTRAL_UNITS, stacked?: boolean): Foe => ({ kind: "named", unit, stacked });
const units = (
  levels: [number, number],
  side: "pack" | "few",
  faction?: Faction,
  stacked?: number[],
): Foe => ({ kind: "faction", levels, side, faction, stacked });

/** The Warlords' pool: 20 armies, each about as hard as a level VII Hard
 * fight (see `warlordWeight`). */
export const WARLORD_FIGHTS: WarlordFight[] = [
  { id: "dragon-roost", name: "Dragon Roost", foes: [named("crystalDragons"), neutral("azure", 1), neutral("golden", 1)] },
  { id: "heavens-wrath", name: "Heaven's Wrath", foes: [named("archangels", true), neutral("golden", 2), neutral("azure", 1)] },
  {
    id: "golem-foundry",
    name: "Golem Foundry",
    foes: [named("diamondGolems", true), named("enchanters"), neutral("golden", 2), neutral("azure", 1)],
  },
  {
    id: "wandering-horde",
    name: "Wandering Horde",
    foes: [neutral("silver", 2), neutral("golden", 1), neutral("golden", 1, 1), neutral("azure", 1)],
  },
  {
    id: "desert-caravan",
    name: "Desert Caravan",
    foes: [named("nomads", true), named("genies", true), neutral("golden", 2), neutral("azure", 1)],
  },
  {
    id: "iron-phalanx",
    name: "Iron Phalanx",
    foes: [neutral("silver", 2, 2), neutral("golden", 2), neutral("azure", 1)],
  },
  {
    id: "mage-cabal",
    name: "Mage Cabal",
    foes: [named("magi"), named("enchanters", true), named("genies"), neutral("golden", 1, 1), neutral("azure", 1)],
  },
  {
    id: "bandit-kings",
    name: "Bandit Kings",
    foes: [named("sharpshooters", true), named("trolls", true), neutral("golden", 2), neutral("azure", 1)],
  },
  { id: "lone-terror", name: "Lone Terror", foes: [neutral("azure", 1, 1)] },
  { id: "renegade-legion", name: "Renegade Legion", foes: [units([3, 7], "pack")] },
  { id: "mercenary-pact", name: "Mercenary Pact", foes: [units([5, 7], "pack"), neutral("golden", 1)] },
  { id: "border-lords", name: "Border Lords", foes: [units([4, 7], "few"), neutral("azure", 1)] },
  { id: "exiled-warband", name: "Exiled Warband", foes: [units([4, 6], "pack"), neutral("azure", 1)] },
  { id: "rebel-champions", name: "Rebel Champions", foes: [units([6, 7], "pack", undefined, [6, 7]), neutral("silver", 1)] },
  { id: "lich-legion", name: "Lich Legion", foes: [units([4, 7], "pack", "Necropolis"), named("mummies")] },
  {
    id: "holy-crusade",
    name: "Holy Crusade",
    foes: [units([5, 6], "pack", "Castle"), units([7, 7], "pack", "Castle", [7]), neutral("bronze", 1)],
  },
  {
    id: "dungeon-overlord",
    name: "Dungeon Overlord",
    foes: [units([7, 7], "pack", "Dungeon", [7]), neutral("azure", 1), neutral("bronze", 1)],
  },
  { id: "infernal-host", name: "Infernal Host", foes: [units([4, 7], "pack", "Inferno"), neutral("silver", 1)] },
  { id: "behemoth-warlord", name: "Behemoth Warlord", foes: [units([6, 7], "pack", "Stronghold"), neutral("golden", 2)] },
  { id: "dragon-pact", name: "Dragon Pact", foes: [units([7, 7], "pack", "Rampart"), named("crystalDragons"), neutral("golden", 1)] },
];

export function warlordFight(id: string): WarlordFight | undefined {
  return WARLORD_FIGHTS.find((f) => f.id === id);
}

/** The most units one side of a fight can field: the Battlefield has room
 * for no more. */
export const MAX_UNITS = 5;

/** How many unit cards a part of an army takes: one per unit, one per
 * faction level. */
export function foeUnits(foe: Foe): number {
  return foe.kind === "neutral" ? foe.n : foe.kind === "named" ? 1 : foe.levels[1] - foe.levels[0] + 1;
}

export function warlordUnits(fight: WarlordFight): number {
  return fight.foes.reduce((sum, f) => sum + foeUnits(f), 0);
}

/** The level VII Hard fight the Warlords' armies are measured against. */
export const WARLORD_TARGET = fightWeight(7, "hard");

/** A faction unit's weight by level (1 to 7) on its Few side, on the
 * neutral units' scale (bronze 1, silver 2, golden 4, azure 10); a Pack is
 * `PACK` times that. Levels 3–7 as a Pack, the Alliance's Hard army in a
 * Long game, come out close to a level VII Hard fight. */
const FEW = [0, 1, 1, 1.5, 2, 2.5, 4, 6];
const PACK = 1.6;
/** A Stack token adds about a third to its unit. */
const STACKED = 1.35;
/** But a Stack token on an azure unit makes it far harder to beat: alone,
 * it is about a level VII Hard fight (the Lone Terror), so no army adds
 * anything to one. */
const STACKED_AZURE = 2.4;
const stackOn = (tier: UnitTier) => (tier === "azure" ? STACKED_AZURE : STACKED);

const range = ([from, to]: [number, number]) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** How hard a part of an army is to beat, on `UNIT_WEIGHT`'s scale. A named
 * unit weighs as its tier, by its cost against its tier's worth. */
export function foeWeight(foe: Foe): number {
  switch (foe.kind) {
    case "neutral":
      return UNIT_WEIGHT[foe.tier] * (foe.n + (stackOn(foe.tier) - 1) * (foe.stacked ?? 0));
    case "named": {
      const u = NEUTRAL_UNITS[foe.unit];
      return UNIT_WEIGHT[u.tier] * (u.cost / UNIT_WORTH[u.tier]) * (foe.stacked ? stackOn(u.tier) : 1);
    }
    case "faction":
      return range(foe.levels).reduce(
        (sum, l) => sum + FEW[l] * (foe.side === "pack" ? PACK : 1) * (foe.stacked?.includes(l) ? STACKED : 1),
        0,
      );
  }
}

export function warlordWeight(fight: WarlordFight): number {
  return fight.foes.reduce((sum, f) => sum + foeWeight(f), 0);
}

const and = (ns: number[]) => (ns.length === 1 ? `${ns[0]}` : `${ns.slice(0, -1).join(", ")} and ${ns.at(-1)}`);

/** A part of an army in card text: "2 :golden:", "Archangels :golden:
 * with a Stack token", "Castle tier 5–6 Pack". `neutral`: say that neutral
 * units are neutral (in an army with faction units too, where a :golden:
 * could be read as one of the faction's). */
export function foeText(foe: Foe, neutral = false): string {
  const n = neutral ? "neutral " : "";
  switch (foe.kind) {
    case "neutral": {
      const s = foe.stacked ?? 0;
      const tokens = s === 0 ? "" : s === foe.n ? (s === 1 ? " with a Stack token" : " each with a Stack token") : ` (${s} with a Stack token)`;
      return `${foe.n} ${n}:${foe.tier}:${tokens}`;
    }
    case "named": {
      const u = NEUTRAL_UNITS[foe.unit];
      return `${n}${u.name} :${u.tier}:${foe.stacked ? " with a Stack token" : ""}`;
    }
    case "faction": {
      const [from, to] = foe.levels;
      const tiers = from === to ? `${from}` : `${from}–${to}`;
      const all = foe.stacked?.length === to - from + 1;
      const tokens = !foe.stacked
        ? ""
        : all
          ? from === to
            ? " with a Stack token"
            : " each with a Stack token"
          : ` (a Stack token on tier ${and(foe.stacked)})`;
      return `${foe.faction ?? "an unused faction"} tier ${tiers} ${foe.side === "pack" ? "Pack" : "Few"}${tokens}`;
    }
  }
}

/** The army has faction units and neutral ones. */
export function isMixed(fight: WarlordFight): boolean {
  const faction = fight.foes.filter((f) => f.kind === "faction").length;
  return faction > 0 && faction < fight.foes.length;
}

/** A whole army in card text; in a mixed army, every neutral part says so. */
export function warlordText(fight: WarlordFight): string {
  const text = fight.foes.map((f) => foeText(f, isMixed(fight))).join(" + ");
  return text[0].toUpperCase() + text.slice(1);
}

/** The fights a game can use: those whose factions are available (owned and
 * not played), and those of "a faction nobody plays" if any is. */
export function warlordPool(available: readonly Faction[]): WarlordFight[] {
  return WARLORD_FIGHTS.filter((f) =>
    f.foes.every((foe) => foe.kind !== "faction" || (foe.faction ? available.includes(foe.faction) : available.length > 0)),
  );
}

/** The Warlords' armies for a game, shuffled from the seed: the first three
 * stand first, the rest replace the beaten. */
export function drawWarlords(seed: string, available: readonly Faction[]): string[] {
  return shuffle(
    rngFor(seed, "warlords"),
    warlordPool(available).map((f) => f.id),
  );
}

/**
 * Who stands now, of an order of armies drawn at setup: the first `size`.
 * After each win, while `size` or more fights are left, the next one drawn
 * takes the beaten one's place (one beaten before comes back if no other
 * is left); after that the beaten are not replaced. None once `total` are
 * won.
 */
export function standing<T>(order: readonly T[], wins: readonly T[], total: number, size: number): T[] {
  let front = order.slice(0, size);
  let next = front.length;
  wins.forEach((beaten, k) => {
    front = front.filter((f) => f !== beaten);
    if (total - (k + 1) < size || order.length === 0) return;
    for (let tries = 0; tries < order.length; tries++) {
      const f = order[next++ % order.length];
      if (!front.includes(f) && f !== beaten) return void front.push(f);
    }
    front.push(beaten);
  });
  return wins.length >= total ? [] : front;
}
