/**
 * The faction and hero shapes, as the Multiplayer Drafter stores them.
 *
 * src/data/factions.json and heroes.json are the Drafter's files, rebuilt by
 * the same scripts/build-catalogue.mjs, so a hero code or a roster fix can be
 * carried between the two apps as a plain file copy.
 */

export interface Faction {
  id: string;
  name: string;
  /** Which box it comes in: "core-game", "tower-expansion", … */
  set: string;
  /** Banner tint; the only thing telling two factions apart at a glance. */
  color: string;
  crest: string;
  /** A full URL: the official factions point at the community database, a
   * fan expansion at its own repository. */
  wiki: string;
  /** Fan-made rather than printed by Archon. */
  unofficial?: boolean;
}

export interface Hero {
  id: string;
  wiki: string;
  name: string;
  factionId: string;
  /** The card's might/magic icon, which is the authority. It does not always
   * agree with the class name (Torosar is a might Wizard). */
  klass: "might" | "magic";
  className: string;
  /** Shared by the same person's cards in different factions (Tarnum has six). */
  identity: string;
  /** The hero on the other side of the same physical card, if known. */
  pairedWith?: string;
  ability: string;
  specialty: string;
  set: string;
}
