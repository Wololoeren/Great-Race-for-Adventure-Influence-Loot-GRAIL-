import factionsJson from "@/data/factions.json";
import heroesJson from "@/data/heroes.json";
import type { Faction, Hero } from "./types";

/**
 * The factions and heroes players choose from at setup. Scraped from the
 * community card database by scripts/build-catalogue.mjs (shared with the
 * Multiplayer Drafter) and committed, so the app never depends on a third-party
 * site at deploy time.
 */

export const FACTIONS: Faction[] = factionsJson.factions;
export const HEROES: Hero[] = heroesJson.heroes as Hero[];

const FACTION_BY_ID = new Map(FACTIONS.map((f) => [f.id, f]));
const HERO_BY_ID = new Map(HEROES.map((h) => [h.id, h]));

export function faction(id: string): Faction | undefined {
  return FACTION_BY_ID.get(id);
}

export function hero(id: string): Hero | undefined {
  return HERO_BY_ID.get(id);
}

export function heroesOf(factionId: string): Hero[] {
  return HEROES.filter((h) => h.factionId === factionId);
}

/** Everything Archon printed, and nothing fan-made. */
export const OFFICIAL_FACTIONS: Faction[] = FACTIONS.filter((f) => !f.unofficial);
