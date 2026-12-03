import { costTarget } from "./value";
import { shapeRewards, type Shape } from "./shape";
import type { Card, Cost, Difficulty, Family, HandCard, Level, Mode, Resource, Treasure } from "./types";

/**
 * The GRAIL adventure deck: 200 cards.
 *
 * Each row names a card, its **shape** (the kind of reward it gives) and its
 * **cost ladder** (1 or 3 costs, easiest first). The balance model then fills
 * every tier with a reward worth about what its cost asks (see value.ts), so
 * changing a value there rebalances the whole deck at once.
 *
 * Names and pictures follow what the location does in Heroes III: a Gold
 * Mine gives gold, a Sawmill building materials, a Pyramid a spell.
 *
 * Every card here plays in every mode. Mode-only cards come later.
 */

/* ------------------------------------------------------------ cost ladders */

const DIFF: Record<string, Difficulty> = { E: "easy", N: "normal", H: "hard", I: "impossible" };
const LEVEL: Record<string, Level> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };

/** Fights by their cell in the difficulty table: fight("I-N", "I-H", "II-I"). */
export function fight(...cells: string[]): Cost[] {
  return cells.map((cell) => {
    const [l, d] = cell.split("-");
    const level = LEVEL[l];
    const difficulty = DIFF[d];
    if (!level || !difficulty) throw new Error(`Unknown fight ${cell}`);
    return { kind: "combat", level, difficulty };
  });
}
const atk = (...p: number[]): Cost[] => p.map((power) => ({ kind: "attack", units: 2, power }));
const atk3 = (...p: number[]): Cost[] => p.map((power) => ({ kind: "attack", units: 3, power }));
const pow = (...p: number[]): Cost[] => p.map((power) => ({ kind: "power", power }));
const pay = (res: Resource, ...n: number[]): Cost[] => n.map((k) => ({ kind: "pay", res, n: k }));
const disc = (what: HandCard, ...n: number[]): Cost[] => n.map((k) => ({ kind: "discard", what, n: k }));
const sac = (...tiers: ("bronze" | "silver" | "golden")[]): Cost[] =>
  (tiers.length ? tiers : (["bronze", "silver", "golden"] as const)).map((tier) => ({ kind: "sacrifice", tier }));

/** Fight ladders. Each step moves one level down, one difficulty right, or
 * both (the guide for picking a card's three fights). */
const F = {
  1: fight("I-N", "I-H", "II-I"),
  2: fight("I-N", "II-N", "III-N"),
  3: fight("II-E", "III-N", "IV-H"),
  4: fight("II-N", "III-N", "IV-N"),
  5: fight("III-E", "III-N", "IV-H"),
  6: fight("III-N", "IV-N", "V-N"),
  7: fight("IV-E", "IV-N", "V-H"),
  8: fight("IV-N", "V-N", "VI-N"),
  9: fight("V-E", "V-N", "VI-H"),
  10: fight("V-N", "VI-N", "VII-N"),
  11: fight("II-H", "III-H", "IV-I"),
  12: fight("I-H", "II-I", "III-I"),
  13: fight("II-N", "II-H", "III-H"),
  14: fight("III-N", "III-H", "IV-I"),
  15: fight("IV-N", "IV-H", "V-H"),
  17: fight("I-H", "I-I", "II-I"),
  18: fight("VI-E", "VI-N", "VII-N"),
} as const;

/* ------------------------------------------------------------------ shapes */

const S = {
  gold: { f: "gold" },
  building: { f: "building" },
  valuable: { f: "valuable" },
  mixed: { f: "mixed" },
  windmill: { f: "windmill" },
  resDice: { f: "resourceDice" },
  treasureDice: { f: "treasureDice" },
  exp: { f: "exp" },
  drawGold: { f: "draw", extra: "gold" },
  drawExpert: { f: "draw", extra: "expert" },
  drawExp: { f: "draw", extra: "exp" },
  drawMorale: { f: "draw", extra: "morale" },
  morale: { f: "morale" },
  moraleRisk: { f: "moraleRisk" },
  expert: { f: "expert" },
  recruitHalf: { f: "recruit", reinforce: false, price: "half" },
  recruitFree: { f: "recruit", reinforce: false, price: "free" },
  reinforceHalf: { f: "recruit", reinforce: true, price: "half" },
  reinforceFree: { f: "recruit", reinforce: true, price: "free" },
  neutral2: { f: "neutral", choices: 2 },
  neutral3: { f: "neutral", choices: 3 },
  neutral4: { f: "neutral", choices: 4 },
  stack: { f: "stack" },
  trade: { f: "trade" },
  handLimit: { f: "handLimit" },
  empowered: { f: "empowered" },
} satisfies Record<string, Shape>;

const mine = (res: Resource, steps: 1 | 2 = 1): Shape => ({ f: "mine", res, steps });
/** Search sizes are mostly 2 or 3; 4–5 now and then; 6 is rare. */
const artifacts = (reveal: number, curse = false): Shape => ({ f: "search", deck: "artifact", reveal, curse });
const spells = (reveal: number): Shape => ({ f: "search", deck: "spell", reveal });
const abilities = (reveal: number): Shape => ({ f: "search", deck: "ability", reveal });
const hoard = (reveal: number): Shape => ({ f: "hoard", reveal });
const unit = (id: string): Shape => ({ f: "unit", unit: id });

/* -------------------------------------------------------------------- rows */

/** name, shape, costs, art (a picture in public/locations) */
type Row = [name: string, shape: Shape, costs: Cost[], art?: string];

interface FamilyRows {
  family: Family;
  permanent?: boolean;
  rows: Row[];
}

const DECK: FamilyRows[] = [
  {
    // Not permanent cards: a mine raises an income track and pays one step
    // of it at once, like flagging a mine in the board game.
    family: "mine",
    rows: [
      ["Gold Mine", mine("gold"), fight("III-N"), "ore_gold_mine"],
      ["Abandoned Mine", mine("gold"), fight("III-E")],
      ["Water Wheel", mine("gold"), pow(5), "water_wheel"],
      ["Gold Vein", mine("gold"), atk(9)],
      ["Sawmill", mine("building"), fight("II-H"), "sawmill"],
      ["Ore Pit", mine("building"), atk(8)],
      ["Lumber Camp", mine("building"), atk3(11)],
      ["Great Quarry", mine("building", 2), fight("IV-H")],
      ["Timber Yard", mine("building", 2), pow(7)],
      ["Crystal Cavern", mine("valuable"), pow(6), "crystal_mine"],
      ["Gem Pond", mine("valuable"), fight("IV-N")],
      ["Alchemist's Lab", mine("valuable"), fight("III-H")],
      ["Sulfur Dune", mine("valuable"), atk3(12)],
    ],
  },
  {
    family: "handLimit",
    permanent: true,
    rows: [
      ["Library", S.handLimit, pow(5), "library"],
      ["Hall of Records", S.handLimit, fight("III-N")],
      ["Cartographer", S.handLimit, atk(9)],
      ["Seer's Hut", S.handLimit, pay("valuable", 3)],
      ["Scriptorium", S.handLimit, disc("artifact", 2)],
    ],
  },
  {
    family: "empowered",
    rows: [
      ["Star Axis", S.empowered, pow(5), "star_axis"],
      ["Arcane Altar", S.empowered, fight("IV-E")],
      ["Sage's Tower", S.empowered, disc("ability", 3)],
      ["Ivory Tower", S.empowered, atk3(12)],
      ["Mentor's Hall", S.empowered, sac("silver")],
    ],
  },
  {
    family: "unit",
    rows: [
      ["Halfling Burrow", unit("halflings"), pow(1, 2, 3)],
      ["Thieves' Guild", unit("rogues"), disc("any", 1, 2, 3)],
      ["Dragon Fly Hive", unit("dragonFlies"), F[1], "dragon_fly_hive"],
      ["Sharpshooters' Lodge", unit("sharpshooters"), atk(4, 7, 8)],
      ["Nomad Encampment", unit("nomads"), atk3(7, 10, 11)],
      ["Desert Tomb", unit("mummies"), pow(2, 3, 4)],
      ["Hall of the Magi", unit("magi"), pay("gold", 3, 8, 12)],
      ["Genie's Lamp", unit("genies"), disc("spell", 1, 3, 4)],
      ["Troll Bridge", unit("trolls"), atk(5, 7, 9)],
      ["Enchanters' Spire", unit("enchanters"), pay("building", 3, 5, 8)],
      ["Golem Factory", unit("diamondGolems"), F[13]],
      ["Griffin Conservatory", unit("archangels"), F[6], "griffin_conservatory"],
      ["Crystal Dragon Lair", unit("crystalDragons"), F[9]],
    ],
  },
  {
    // Anything can be inside, behind any guard.
    family: "pandora",
    rows: [
      ["Pandora's Box", S.gold, F[17], "pandoras_box"],
      ["Pandora's Box", S.exp, F[4], "pandoras_box"],
      ["Pandora's Box", spells(3), F[11], "pandoras_box"],
      ["Pandora's Box", S.treasureDice, F[3], "pandoras_box"],
      ["Pandora's Box", S.neutral3, F[7], "pandoras_box"],
      ["Pandora's Box", hoard(4), F[9], "pandoras_box"],
    ],
  },
  {
    family: "search",
    rows: [
      ["Warrior's Tomb", artifacts(3, true), F[3], "warriors_tomb"],
      ["Grave", artifacts(2, true), pow(2, 3, 4), "grave"],
      ["Sea Chest", artifacts(2), pay("gold", 5, 10, 15), "sea_chest"],
      ["Derelict Ship", artifacts(3), F[6], "derelict_ship"],
      ["Shipwreck", artifacts(4), F[11], "shipwreck"],
      ["Shipwreck Survivor", artifacts(2), atk(5, 8, 10), "shipwreck_survivor"],
      ["Black Market", artifacts(5), pay("gold", 6, 12, 18), "black_market"],
      ["Ruined Keep", artifacts(2), atk(5, 7, 9)],
      ["Relic Vault", artifacts(6), pow(4, 6, 8)],
      ["Buried Cache", artifacts(3), atk3(9, 11, 13)],
      ["Shrine of Magic Incantation", spells(2), disc("statistic", 1, 2, 3), "shrine_of_magic_incantation"],
      ["Shrine of Magic Gesture", spells(3), pow(2, 3, 4), "shrine_of_magic_gesture"],
      ["Shrine of Magic Thought", spells(4), pow(3, 5, 7), "shrine_of_magic_thought"],
      ["Spell Scroll", spells(2), pay("gold", 3, 6, 10), "spell_scroll"],
      ["Pyramid", spells(5), F[14], "pyramid"],
      ["Mage Guild Ruins", spells(3), F[2]],
      ["Arcane Well", spells(2), atk(4, 6, 8)],
      ["Wizard's Ruin", spells(3), F[12]],
      ["Arcane Archive", spells(2), disc("artifact", 1, 2, 3)],
      ["Mystic Pyre", spells(3), pay("valuable", 1, 2, 3)],
      ["Scholar", abilities(2), disc("spell", 1, 2, 3), "scholar"],
      ["Witch Hut", abilities(3), pay("gold", 4, 8, 12), "witch_hut"],
      ["University", abilities(3), pay("valuable", 1, 2, 4), "university"],
      ["Training Grounds", abilities(2), atk(6, 8, 10)],
      ["Hermit's Cave", abilities(3), F[5]],
      ["War College", abilities(5), atk3(10, 12, 14)],
      ["Owl Roost", abilities(2), pow(2, 3, 5)],
      ["Mentor's Grove", abilities(3), F[4]],
      ["Veterans' Lodge", abilities(2), sac()],
      ["Sage's Rest", abilities(6), disc("specialty", 2, 3, 4)],
    ],
  },
  {
    family: "resources",
    rows: [
      ["Jetsam", S.gold, atk(3, 5, 7), "jetsam"],
      ["Campfire", S.gold, disc("any", 1, 2, 3)],
      ["Bandit Hideout", S.gold, F[1]],
      ["Leprechaun's Trove", S.gold, pow(1, 3, 5)],
      ["Flotsam", S.building, atk(4, 6, 8), "flotsam"],
      ["Abandoned Quarry", S.building, F[13]],
      ["Wagon", S.building, pay("gold", 3, 6, 10)],
      ["Wood Elf Glade", S.building, disc("statistic", 1, 2, 3)],
      ["Ore Cart", S.building, atk3(7, 9, 11)],
      ["Mystical Garden", S.valuable, pow(3, 4, 5), "mystical_garden"],
      ["Gem Cache", S.valuable, F[4]],
      ["Sulfur Vent", S.valuable, atk(5, 8, 11)],
      ["Jeweller's Stall", S.valuable, pay("gold", 5, 10, 15)],
      ["Mercury Spring", S.valuable, sac()],
      ["Windmill", S.windmill, atk3(7, 10, 13), "windmill"],
      ["Imp Cache", S.mixed, F[2], "imp_cache"],
      ["Dwarven Treasury", S.mixed, F[7], "dwarven_treasury"],
      ["Cyclops Stockpile", S.mixed, atk(6, 8, 10), "cyclops_stockpile"],
      ["Medusa Stores", S.mixed, F[14], "medusa_stores"],
      ["Naga Bank", S.mixed, F[8], "naga_bank"],
      ["Sea Barrel", S.resDice, pay("building", 2, 4, 6), "sea_barrel"],
      ["Abandoned Wagon", S.resDice, disc("any", 1, 3, 5)],
      ["Windswept Ruins", S.resDice, atk(4, 7, 10)],
      ["Crypt", S.treasureDice, F[5], "crypt"],
      ["Dragon Utopia", S.treasureDice, F[10], "dragon_utopia"],
      ["Lost Barrow", S.treasureDice, pow(3, 4, 5)],
    ],
  },
  {
    family: "experience",
    rows: [
      ["Learning Stone", S.exp, F[1], "learning_stone"],
      ["Tree of Knowledge", S.exp, pay("gold", 5, 10, 15), "tree_of_knowledge"],
      ["Monolith", S.exp, atk(3, 5, 7)],
      ["Duelist's Ring", S.exp, atk(5, 7, 9)],
      ["Battlefield", S.exp, F[2]],
      ["Garrison Drill", S.exp, atk3(7, 9, 11)],
      ["Old Mentor", S.exp, disc("specialty", 1, 2, 3)],
      ["Hero's Statue", S.exp, pay("building", 2, 4, 6)],
      ["Ancient Tome", S.exp, disc("spell", 1, 2, 3)],
      ["Proving Grounds", S.exp, atk(6, 8, 10)],
      ["Knight's Barrow", S.exp, F[3]],
      ["Orc Warcamp", S.exp, F[13]],
      ["Ogre Fort", S.exp, F[11]],
      ["Giant's Causeway", S.exp, F[15]],
      ["Haunted Battlefield", S.exp, F[7]],
      ["Gnoll Den", S.exp, F[12]],
      ["Wyvern Nest", S.exp, F[14]],
      ["Lizard Swamp", S.exp, atk(4, 7, 10)],
      ["Hall of Heroes", S.exp, pow(3, 5, 7)],
      ["Battle Memorial", S.exp, sac()],
    ],
  },
  {
    family: "draw",
    rows: [
      ["Scout's Camp", S.drawGold, atk(3, 5, 7)],
      ["Messenger Post", S.drawGold, pay("building", 1, 3, 5)],
      ["Lookout Tower", S.drawGold, F[1]],
      ["Courier's Inn", S.drawGold, disc("any", 2, 3, 4)],
      ["Mage's Retreat", S.drawExpert, pow(2, 3, 4)],
      ["Sanctum", S.drawExpert, F[4]],
      ["Mirror Lake", S.drawExpert, disc("spell", 1, 2, 3)],
      ["Redwood Observatory", S.drawExp, pow(2, 4, 6), "redwood_observatory"],
      ["Signal Fire", S.drawExp, F[2]],
      ["Strategist's Tent", S.drawExp, atk3(8, 10, 13)],
      ["Explorer's Lodge", S.drawExp, pay("gold", 3, 6, 10)],
      ["Tavern", S.drawMorale, pay("gold", 4, 8, 12), "tavern"],
      ["Bard's Rest", S.drawMorale, pow(2, 3, 5)],
      ["Festival Grounds", S.drawMorale, F[17]],
    ],
  },
  {
    family: "morale",
    rows: [
      ["Temple", S.morale, pay("gold", 3, 6, 10), "temple"],
      ["Fountain of Youth", S.morale, pow(2, 3, 4), "fountain_of_youth"],
      ["Faerie Ring", S.morale, atk(4, 6, 8), "faerie_ring"],
      ["Mermaid", S.morale, atk(3, 5, 7), "mermaid"],
      ["Oasis", S.morale, disc("any", 1, 2, 3)],
      ["Rally Flag", S.morale, F[1]],
      ["Buoy", S.morale, atk3(7, 9, 11), "buoy"],
      ["Cursed Ground", S.moraleRisk, F[3]],
      ["Dark Altar", S.moraleRisk, disc("statistic", 1, 2, 3)],
      ["Sirens", S.moraleRisk, atk(5, 7, 9)],
      ["Black Tower", S.moraleRisk, pow(3, 4, 5)],
      ["Desecrated Shrine", S.moraleRisk, F[6]],
      ["Bone Pit", S.moraleRisk, atk(6, 9, 12)],
      ["Whirlpool", S.moraleRisk, F[13], "whirlpool"],
    ],
  },
  {
    family: "expert",
    rows: [
      ["Magic Spring", S.expert, pow(2, 3, 4), "magic_spring"],
      ["Mana Vortex", S.expert, pow(3, 5, 7)],
      ["Sanctuary", S.expert, F[2], "sanctuary"],
      ["Temple of the Sea", S.expert, disc("spell", 1, 2, 3), "temple_of_the_sea"],
      ["Hermit's Spring", S.expert, atk(4, 6, 8)],
      ["Mage Tower", S.expert, F[12]],
      ["Eye of the Magi", S.expert, disc("any", 1, 2, 3)],
      ["Wellspring", S.expert, pay("building", 2, 4, 6)],
      ["Crystal Lake", S.expert, atk3(7, 9, 11)],
      ["Arcane Font", S.expert, F[17]],
    ],
  },
  {
    family: "recruit",
    rows: [
      ["Refugee Camp", S.recruitHalf, pay("gold", 4, 8, 12)],
      ["Barracks", S.recruitHalf, atk(4, 6, 8)],
      ["Militia Muster", S.recruitHalf, disc("any", 2, 3, 4)],
      ["Recruiting Tent", S.recruitHalf, pow(2, 4, 6)],
      ["Garrison", S.recruitFree, F[2]],
      ["Conscription Hall", S.recruitFree, pay("building", 2, 4, 6)],
      ["Guard Post", S.recruitFree, F[4]],
      ["Prison", S.recruitFree, F[5], "prison"],
      ["Stables", S.reinforceHalf, atk(3, 5, 7), "stables"],
      ["Commander's Tent", S.reinforceHalf, pow(1, 3, 5)],
      ["Hill Fort", S.reinforceFree, pay("gold", 5, 10, 15), "hill_fort"],
      ["War Machine Factory", S.reinforceFree, pay("building", 1, 3, 5), "war_machine_factory"],
      ["Smithy", S.reinforceFree, pay("valuable", 1, 2, 3)],
      ["Training Camp", S.reinforceFree, F[13]],
    ],
  },
  {
    family: "neutral",
    rows: [
      ["Elemental Conflux", S.neutral3, F[6], "elemental_conflux"],
      ["Wandering Band", S.neutral2, pay("gold", 5, 10, 15)],
      ["Mercenary Outpost", S.neutral2, atk(5, 7, 9)],
      ["Creature Den", S.neutral3, F[4]],
      ["Beast Pens", S.neutral3, atk(6, 8, 10)],
      ["Mercenary Guild", S.neutral3, pay("building", 2, 4, 6)],
      ["Freelancer's Guild", S.neutral4, pay("gold", 4, 8, 12)],
      ["Summoning Circle", S.neutral4, pow(4, 6, 8)],
    ],
  },
  {
    family: "stack",
    rows: [
      ["Arena", S.stack, atk(5, 7, 9)],
      ["Mercenary Camp", S.stack, F[11]],
      ["Sentinel Tower", S.stack, F[3]],
      ["Fencing Hall", S.stack, atk(4, 6, 8)],
      ["Shield Wall", S.stack, disc("statistic", 1, 2, 3)],
      ["Swiftwind Shrine", S.stack, pow(2, 3, 4)],
      ["Healer's Hut", S.stack, pay("gold", 3, 6, 10)],
      ["Gladiator Pit", S.stack, F[7]],
      ["Armour Forge", S.stack, pay("building", 2, 4, 6)],
      ["Battle Standard", S.stack, disc("ability", 1, 2, 3)],
      ["Giant's Anvil", S.stack, F[8]],
      ["Dragon's Roost", S.stack, F[9]],
    ],
  },
  {
    family: "trade",
    rows: [
      ["Trading Post", S.trade, disc("any", 1, 2, 3), "trading_post"],
      ["Market of Time", S.trade, pow(2, 3, 5), "market_of_time"],
      ["Bazaar", S.trade, atk(3, 5, 7)],
      ["Harbour Market", S.trade, F[1]],
      ["Caravanserai", S.trade, pay("building", 1, 3, 5)],
      ["Marketplace", S.trade, pay("valuable", 1, 2, 3)],
    ],
  },
  {
    family: "hoard",
    rows: [
      ["Dragon Hoard", hoard(3), F[18]],
      ["Pirate Cove", hoard(2), atk(7, 9, 11)],
      ["Lost Treasury", hoard(4), pow(4, 6, 8)],
      ["Sunken Galleon", hoard(3), atk3(9, 12, 15)],
    ],
  },
];

/** Cards with more than one copy in the deck: the staples. Tuned in playtests. */
const COPIES: Record<string, number> = {};

/* --------------------------------------------------------------- treasure */

/**
 * What a card gains while it waits, one kind per card:
 * - cards that search a deck gain a card from it every round;
 * - card draw cards gain a card from your deck every round;
 * - everything else gains a resource every turn: 1 gold, 1 building
 *   material on mid-sized cards, 1 valuable on the big ones. Never the
 *   resource the card asks you to pay.
 */
function treasureFor(shape: Shape, family: Family, costs: Cost[]): Treasure {
  if (shape.f === "search") return { per: "round", reward: { kind: "search", deck: shape.deck, reveal: 1, times: 1 } };
  if (shape.f === "hoard") return { per: "round", reward: { kind: "search", deck: "artifact", reveal: 1, times: 1 } };
  if (family === "draw") return { per: "round", reward: { kind: "draw", n: 1 } };
  const mean = costs.reduce((s, c) => s + costTarget(c), 0) / costs.length;
  const paid = new Set(costs.flatMap((c) => (c.kind === "pay" ? [c.res] : [])));
  const order: Resource[] =
    mean >= 30 ? ["valuable", "building", "gold"] : mean >= 15 ? ["building", "gold"] : ["gold", "building"];
  const res = order.find((r) => !paid.has(r)) ?? "gold";
  return { per: "turn", reward: { kind: "resource", res, n: 1 } };
}

/* ----------------------------------------------------------------- builder */

export function cardId(name: string): string {
  return name
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const ALL_MODES: Mode[] = ["clash", "coop"];

function build(family: Family, permanent: boolean, [name, shape, costs, art]: Row, id: string): Card {
  return {
    id,
    name,
    family,
    art,
    permanent,
    modes: ALL_MODES,
    copies: COPIES[id] ?? 1,
    treasure: treasureFor(shape, family, costs),
    tiers: costs.map((cost, i) => ({ cost, reward: shapeRewards(shape, cost, i) })),
  };
}

/** Ids are the name; cards that share a name (Pandora's Box) get a number. */
export const CARDS: Card[] = (() => {
  const seen = new Map<string, number>();
  return DECK.flatMap(({ family, permanent = false, rows }) =>
    rows.map((row) => {
      const base = cardId(row[0]);
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      return build(family, permanent, row, n === 1 ? base : `${base}-${n}`);
    }),
  );
})();

export const FAMILY_ORDER: Family[] = DECK.map((d) => d.family);

export function card(id: string): Card | undefined {
  return CARDS.find((c) => c.id === id);
}
