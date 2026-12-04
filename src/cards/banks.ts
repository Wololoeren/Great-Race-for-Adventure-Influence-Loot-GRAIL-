/**
 * The creature banks of Heroes III: The Board Game (Naval Battles
 * expansion), as GRAIL cards.
 *
 * Every bank card has three tiers: fight the bank's guards with 1, 2 or 4 of
 * them Stacked (one Stack token each, at random). The more Stacked guards,
 * the richer the loot, as in the board game. The guards and the kind of loot
 * follow the board game's bank cards (en.homm3bg.wiki/fields/creature_bank);
 * the amounts follow GRAIL's balance model (value.ts).
 */

export interface Bank {
  /** Card id: cardId(name). */
  id: string;
  name: string;
  /** Far (levels II–III) or Near (IV–V) map tiles in the board game. */
  tile: "far" | "near";
  /** The guards, short, for the card's ribbon. */
  guards: string;
  /** How hard the guards are to beat, on the fight scale of difficulty.ts
   * (a bronze unit is 1). */
  weight: number;
}

export const BANKS: Bank[] = [
  { id: "imp-cache", name: "Imp Cache", tile: "far", guards: "4 Familiars", weight: 3 },
  { id: "dragon-fly-hive", name: "Dragon Fly Hive", tile: "far", guards: "4 Dragon Flies", weight: 3 },
  { id: "dwarven-treasury", name: "Dwarven Treasury", tile: "far", guards: "4 Dwarves", weight: 4 },
  { id: "crypt", name: "Crypt", tile: "far", guards: "4 Undead", weight: 5 },
  { id: "medusa-stores", name: "Medusa Stores", tile: "far", guards: "4 Medusas", weight: 5 },
  { id: "shipwreck", name: "Shipwreck", tile: "far", guards: "4 Wraiths", weight: 5 },
  { id: "derelict-ship", name: "Derelict Ship", tile: "near", guards: "4 Water Elementals", weight: 7 },
  { id: "griffin-conservatory", name: "Griffin Conservatory", tile: "near", guards: "4 Griffins", weight: 7 },
  { id: "pyramid", name: "Pyramid", tile: "near", guards: "4 Golems", weight: 8 },
  { id: "cyclops-stockpile", name: "Cyclops Stockpile", tile: "near", guards: "4 Cyclopes", weight: 9 },
  { id: "naga-bank", name: "Naga Bank", tile: "near", guards: "4 Nagas", weight: 9 },
  { id: "dragon-utopia", name: "Dragon Utopia", tile: "near", guards: "4 Dragons", weight: 12 },
];

/** What one Stack token on a guard adds to the fight. */
export const STACKED_WEIGHT = 1.5;

/** Stacked guards per tier. */
export const STACKED = [1, 2, 4] as const;

export function bank(id: string): Bank {
  const b = BANKS.find((x) => x.id === id);
  if (!b) throw new Error(`Unknown creature bank ${id}`);
  return b;
}
