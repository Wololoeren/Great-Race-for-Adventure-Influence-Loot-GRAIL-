import type { Difficulty } from "@/cards/types";
import { rngFor, shuffle } from "@/lib/rng";
import type { Length } from "./engine";

/**
 * Coop's other final battle: the Faction Alliance. At setup the players say
 * which factions they own and which they play, and choose the final battle:
 * the Neutral Horde, the Faction Alliance, or one at random. The factions
 * left over are shuffled; three of them stand against the party at a time.
 * Each fight is free, against an army of that faction's units, as big as
 * the game's length and its hardest fight difficulty make it. The party
 * must win one fight per player. While three or more fights are left after
 * a win, the next faction drawn takes the beaten one's place.
 * Without three factions to spare, the final battle is the Neutral Horde.
 */

/** The factions of the board game and its expansions. */
export const FACTIONS = [
  "Castle",
  "Rampart",
  "Tower",
  "Inferno",
  "Necropolis",
  "Dungeon",
  "Stronghold",
  "Fortress",
  "Conflux",
  "Cove",
] as const;
export type Faction = (typeof FACTIONS)[number];

/** How many Alliance factions stand at a time. */
export const ALLIANCE_SIZE = 3;

/** An Alliance army: a faction's units of these levels as a Pack, one level
 * as a Few, and Stack tokens on some levels. */
export interface AllianceArmy {
  /** The levels taken as a Pack, from and to. */
  pack: [number, number];
  /** The level taken as a Few. */
  few?: number;
  /** The levels that carry a Stack token. */
  stacked?: number[];
}

/** The army of every Alliance faction, by the hardest difficulty chosen and
 * the game's length. */
export const ALLIANCE_ARMY: Record<Difficulty, Record<Length, AllianceArmy>> = {
  easy: { short: { pack: [1, 3], few: 4 }, medium: { pack: [1, 4], few: 5 }, long: { pack: [1, 5] } },
  normal: { short: { pack: [1, 5] }, medium: { pack: [2, 5], few: 6 }, long: { pack: [2, 6] } },
  hard: { short: { pack: [2, 6] }, medium: { pack: [3, 6], few: 7 }, long: { pack: [3, 7] } },
  impossible: {
    short: { pack: [3, 7] },
    medium: { pack: [3, 7], stacked: [3, 4] },
    long: { pack: [3, 7], stacked: [6, 7] },
  },
};

const and = (ns: number[]) => (ns.length === 1 ? `${ns[0]}` : `${ns.slice(0, -1).join(", ")} and ${ns.at(-1)}`);

/** An army as text: "Levels 1–3 as a Pack, level 4 as a Few". */
export function armyText(a: AllianceArmy): string {
  const [from, to] = a.pack;
  const parts = [`Levels ${from}–${to} as a Pack`];
  if (a.few) parts.push(`level ${a.few} as a Few`);
  if (a.stacked) parts.push(`a Stack token on levels ${and(a.stacked)}`);
  return parts.join(", ");
}

/** The factions free to join the Alliance: owned, and not played. */
export function availableFactions(owned: readonly Faction[], playing: readonly Faction[]): Faction[] {
  return FACTIONS.filter((f) => owned.includes(f) && !playing.includes(f));
}

/** The Alliance for a game: every available faction, shuffled from the
 * seed (the first ALLIANCE_SIZE stand first, the rest replace the beaten),
 * or none if fewer than ALLIANCE_SIZE are available (the Neutral Horde then). */
export function drawAlliance(seed: string, available: readonly Faction[]): Faction[] | undefined {
  if (available.length < ALLIANCE_SIZE) return undefined;
  return shuffle(rngFor(seed, "alliance"), available);
}

/** The final battle the players chose at setup. */
export type FinalChoice = "horde" | "alliance" | "random";

/** The Alliance for a game with this choice: drawn when the players chose
 * the Faction Alliance, or chose at random and the draw fell on it; none
 * (the Neutral Horde) otherwise, or with too few factions available. */
export function chooseFinal(seed: string, choice: FinalChoice, available: readonly Faction[]): Faction[] | undefined {
  const alliance = choice === "alliance" || (choice === "random" && rngFor(seed, "final")() < 0.5);
  return alliance ? drawAlliance(seed, available) : undefined;
}
