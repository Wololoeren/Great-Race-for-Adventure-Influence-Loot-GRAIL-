import { asset } from "./assets";

/**
 * Art for the adventure locations, copied from the rulebook rewrite
 * (github.com/Heegu-sama/Homm3BG, assets/map-locations, CC BY-NC-SA 4.0).
 *
 * This is only the picture catalogue. The cards themselves (tiers, costs,
 * treasure, MRAs) get their own data model in Phase 2, see docs/PLAN.md §4,
 * and point at these ids for their art.
 *
 * The official Adventure deck also has Campfire, Corpse and Treasure Chest,
 * which have no location art in the rulebook repo yet.
 */

export type LocationKind = "event" | "combat";

export interface Location {
  id: string;
  name: string;
  /** The kind of Adventure card the official deck prints for it. */
  kind: LocationKind;
}

export const LOCATIONS: Location[] = [
  { id: "learning_stone", name: "Learning Stone", kind: "event" },
  { id: "magic_spring", name: "Magic Spring", kind: "event" },
  { id: "obelisk", name: "Obelisk", kind: "event" },
  { id: "pandoras_box", name: "Pandora's Box", kind: "event" },
  { id: "scholar", name: "Scholar", kind: "event" },
  { id: "shrine_of_magic_gesture", name: "Shrine of Magic Gesture", kind: "event" },
  { id: "spell_scroll", name: "Spell Scroll", kind: "event" },
  { id: "temple", name: "Temple", kind: "event" },
  { id: "trading_post", name: "Trading Post", kind: "event" },
  { id: "tree_of_knowledge", name: "Tree of Knowledge", kind: "event" },
  { id: "warriors_tomb", name: "Warrior's Tomb", kind: "event" },
  { id: "water_wheel", name: "Water Wheel", kind: "event" },
  { id: "windmill", name: "Windmill", kind: "event" },
  { id: "witch_hut", name: "Witch Hut", kind: "event" },
  { id: "crypt", name: "Crypt", kind: "combat" },
  { id: "cyclops_stockpile", name: "Cyclops Stockpile", kind: "combat" },
  { id: "dragon_utopia", name: "Dragon Utopia", kind: "combat" },
  { id: "dwarven_treasury", name: "Dwarven Treasury", kind: "combat" },
  { id: "imp_cache", name: "Imp Cache", kind: "combat" },
];

/** The /public path of a location's picture, without the Pages base path. */
export function locationPath(id: string): string {
  return `/locations/${id}.jpg`;
}

export function locationImage(id: string): string {
  return asset(locationPath(id));
}
