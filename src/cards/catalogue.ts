import { STACKED } from "./banks";
import { costTarget } from "./value";
import { shapeRewards, type Shape } from "./shape";
import type { Card, Cost, Difficulty, Family, HandCard, Level, Mode, Resource, Reward, SearchDeck, Treasure } from "./types";

/**
 * The GRAIL adventure deck: 220 cards, plus one card per creature bank and
 * 40 Victory point cards.
 *
 * Each row names a card, its **shape** (the kind of reward it gives) and its
 * **cost ladder** (3 costs, easiest first). The balance model then fills
 * every tier with a reward worth about what its cost asks (see value.ts), so
 * changing a value there rebalances the whole deck at once.
 *
 * Names and pictures follow what the location does in Heroes III: a Gold
 * Mine gives gold, a Sawmill building materials, a Pyramid a spell.
 *
 * Every card here plays in every mode, except the 12 steal cards: Clash
 * only, and only when the players choose them at setup.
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
/* Defense strength, always with 3 units: a unit's Defense is 0 to 3, so 2
 * units never reach a tier III. Tier I asks 2 to 4 (4 is rare), tier II 5
 * to 8, tier III 10 to 12: 3 units reach 12 at best, before Stack tokens. */
const def3 = (...p: number[]): Cost[] => p.map((power) => ({ kind: "defense", units: 3, power }));
const pow = (...p: number[]): Cost[] => p.map((power) => ({ kind: "power", power }));
const pay = (res: Resource, ...n: number[]): Cost[] => n.map((k) => ({ kind: "pay", res, n: k }));
const disc = (what: HandCard, ...n: number[]): Cost[] => n.map((k) => ({ kind: "discard", what, n: k }));
const REMOVE: Cost[] = ([1, 2, 3] as const).map((n) => ({ kind: "remove", n }));
/* Three choices for one named Ability card. */
const trade = (ability: string): Cost[] => [0, 1, 2].map(() => ({ kind: "removeAbility", ability }));
const sac = (...tiers: ("bronze" | "silver" | "golden")[]): Cost[] =>
  (tiers.length ? tiers : (["bronze", "silver", "golden"] as const)).map((tier) => ({ kind: "sacrifice", tier }));

const ROMAN_OF = ["", "I", "II", "III", "IV", "V", "VI", "VII"];

/** A fight ladder: one difficulty for the whole card, one level per tier. */
const tiles = (d: "E" | "N" | "H" | "I", ...levels: number[]): Cost[] =>
  fight(...levels.map((l) => `${ROMAN_OF[l]}-${d}`));

/** Fight ladders (see isTileLadder in difficulty.ts): a level I fight, then
 * a Far tile (II or III), then a Near tile (IV or V), all at the card's
 * difficulty. The rare ones (8, 9, 10, 18, 19, 20) climb Far, Near, Centre. */
const F = {
  1: tiles("E", 1, 2, 4),
  2: tiles("N", 1, 2, 4),
  3: tiles("E", 1, 3, 5),
  4: tiles("N", 1, 3, 4),
  5: tiles("N", 1, 3, 5),
  6: tiles("H", 1, 2, 4),
  7: tiles("H", 1, 3, 5),
  8: tiles("N", 2, 4, 6),
  9: tiles("H", 2, 4, 6),
  10: tiles("N", 3, 5, 7),
  11: tiles("H", 1, 3, 4),
  12: tiles("I", 1, 2, 4),
  13: tiles("E", 1, 2, 5),
  14: tiles("H", 1, 2, 5),
  15: tiles("I", 1, 3, 5),
  16: tiles("I", 1, 3, 4),
  17: tiles("N", 1, 2, 5),
  18: tiles("H", 3, 5, 7),
  19: tiles("I", 2, 4, 6),
  20: tiles("I", 3, 5, 7),
} as const;

/** A creature bank's three fights: 1, 2 and 4 Stacked guards. */
const bankFights = (bank: string): Cost[] => STACKED.map((stacked) => ({ kind: "bank", bank, stacked }));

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
  drawRecall: { f: "draw", extra: "recall" },
  drawExp: { f: "draw", extra: "exp" },
  drawMorale: { f: "draw", extra: "morale" },
  morale: { f: "morale" },
  moraleRisk: { f: "moraleRisk" },
  recall: { f: "recall", lead: "search" },
  recallDraw: { f: "recall", lead: "draw" },
  recruitHalf: { f: "recruit", reinforce: false, price: "half" },
  recruitFree: { f: "recruit", reinforce: false, price: "free" },
  reinforceHalf: { f: "recruit", reinforce: true, price: "half" },
  neutral2: { f: "neutral", choices: 2 },
  neutral3: { f: "neutral", choices: 3 },
  /* Its hardest tier: an azure unit at full price, nothing more. */
  neutral3Azure: { f: "neutral", choices: 3, azureFull: true },
  neutral4: { f: "neutral", choices: 4 },
  stack: { f: "stack" },
  stackAzure: { f: "stack", azure: true },
  trade: { f: "trade" },
  handLimit: { f: "handLimit" },
  permanentLimit: { f: "permanentLimit" },
  permanentLimit2: { f: "permanentLimit", two: true },
  empowered: { f: "empowered" },
  statistic: { f: "statistic" },
  vp: { f: "vp", rare: false },
  vpRare: { f: "vp", rare: true },
} satisfies Record<string, Shape>;

/** A mine: loot its stock, take it, or take it with more. */
const mine = (res: Resource, steps: 1 | 2 = 1): Shape => ({ f: "mine", res, steps });
/** Search sizes are mostly 2 or 3; 4–5 now and then; 6 is rare. */
const artifacts = (reveal: number, curse = false): Shape => ({ f: "search", deck: "artifact", reveal, curse });
const spells = (reveal: number): Shape => ({ f: "search", deck: "spell", reveal });
const abilities = (reveal: number): Shape => ({ f: "search", deck: "ability", reveal });
const hoard = (reveal: number): Shape => ({ f: "hoard", reveal });
/** Named units, one per tier: bronze, silver, golden (or azure, last). */
const units = (...ids: string[]): Shape => ({ f: "unit", units: ids });
/* A War Machine Factory visit on top of a card's usual rewards (four cards
 * only, one of each cost type: pay, fight, Defense and Power). */
const warMachine = (shape: Shape): Shape => ({ f: "warMachine", with: shape });
/* A creature bank's rewards, one list per tier (1, 2 and 4 Stacked guards). */
const bankLoot = (...tiers: Reward[][]): Shape => ({ f: "fixed", tiers });
/* Rewards set by hand, never topped up. */
const fixed = bankLoot;
const xp = (n: number): Reward => ({ kind: "exp", n });
const vp = (n: number): Reward => ({ kind: "vp", n });
/* A Victory point fight: 1, 2 and 3 Victory points, and a spoil on top for
 * the hardest fight. */
const vpFight = (spoil: Reward): Shape => fixed([vp(1)], [vp(2)], [vp(3), spoil]);
type Metal = "bronze" | "silver" | "golden";
const reinforce = (tier: Metal): Reward => ({ kind: "recruit", tier, price: "free", reinforce: true });
/* Reveal `choices` neutral units of a tier, recruit 1 at half price. */
const neutralHalf = (tier: Metal, choices: number): Reward => ({ kind: "neutral", tier, choices, price: "half" });
const recruitHalf = (tier: Metal): Reward => ({ kind: "recruit", tier, price: "half", reinforce: false });
/* A unit of each tier, nothing more: a free reinforcement, or a recruit at half price. */
const REINFORCE_LADDER = fixed([reinforce("bronze")], [reinforce("silver")], [reinforce("golden")]);
const RECRUIT_HALF_LADDER = fixed([recruitHalf("bronze")], [recruitHalf("silver")], [recruitHalf("golden")]);
const gold = (n: number): Reward => ({ kind: "resource", res: "gold", n });
const bm = (n: number): Reward => ({ kind: "resource", res: "building", n });
const val = (n: number): Reward => ({ kind: "resource", res: "valuable", n });
const morale: Reward = { kind: "morale", positive: true, n: 1 };
const find = (unit: string, stacked = false): Reward => ({ kind: "unit", unit, price: "free", ...(stacked && { stacked }) });
const search = (deck: SearchDeck, reveal: number, times = 1): Reward => ({ kind: "search", deck, reveal, times });
const draw = (n: number): Reward => ({ kind: "draw", n });
const treasureDice = (n: number, keep: number): Reward => ({ kind: "dice", die: "treasure", n, keep });
/* Steal `n` of a resource from 1 player, or from each of 2; an income step. */
const steal = (res: Resource, n: number, from: 1 | 2 = 1): Reward => ({ kind: "steal", res, n, from });
const stealIncome = (res: Resource): Reward => ({ kind: "stealIncome", res });

/* -------------------------------------------------------------------- rows */

/** name, shape, costs, art (a picture in public/locations). Without one,
 * the card uses its own picture, public/locations/cards/<id>.jpg, made by
 * scripts/make-card-art.py. */
type Row = [name: string, shape: Shape, costs: Cost[], art?: string];

interface FamilyRows {
  family: Family;
  permanent?: boolean;
  /** The modes that use these cards; every mode if left out. */
  modes?: Mode[];
  rows: Row[];
}

const DECK: FamilyRows[] = [
  {
    // Not permanent cards: a mine raises an income track and pays one step
    // of it at once, like flagging a mine in the board game.
    family: "mine",
    rows: [
      ["Gold Mine", mine("gold"), tiles("N", 1, 3, 5), "ore_gold_mine"],
      ["Abandoned Mine", mine("gold"), tiles("E", 1, 3, 5)],
      ["Water Wheel", mine("gold"), pow(2, 5, 7), "water_wheel"],
      ["Gold Vein", mine("gold"), atk(4, 9, 11)],
      ["Sawmill", mine("building"), tiles("H", 1, 2, 4), "sawmill"],
      ["Ore Pit", mine("building"), atk(4, 8, 10)],
      ["Lumber Camp", mine("building"), atk3(4, 11, 13)],
      ["Great Quarry", mine("building", 2), tiles("I", 1, 3, 4)],
      ["Timber Yard", mine("building", 2), pow(3, 7, 8)],
      ["Crystal Cavern", mine("valuable"), pow(2, 6, 7), "crystal_mine"],
      ["Gem Pond", mine("valuable"), tiles("H", 1, 3, 5)],
      ["Alchemist's Lab", mine("valuable"), tiles("I", 1, 2, 4)],
      ["Sulfur Dune", mine("valuable"), atk3(4, 12, 14)],
    ],
  },
  {
    family: "handLimit",
    permanent: true,
    rows: [
      ["Library", S.handLimit, pow(5, 6, 7), "library"],
      ["Hall of Records", S.handLimit, tiles("I", 1, 3, 5)],
      ["Cartographer", S.handLimit, pay("gold", 12, 16, 20)],
      ["Seer's Hut", S.handLimit, pay("valuable", 2, 3, 4)],
      ["Scriptorium", S.handLimit, disc("artifact", 2, 3, 4)],
    ],
  },
  {
    // Permanent cards (War Machines, Schools of Magic) are 1 in play by the
    // rulebook. +2 is very rare: one tier of one card.
    family: "permanentLimit",
    permanent: true,
    rows: [
      ["Grand Armoury", S.permanentLimit, pay("gold", 16, 20, 25)],
      ["School of the Elements", S.permanentLimit, pow(6, 7, 8)],
      ["Titan's Workshop", S.permanentLimit2, F[10]],
    ],
  },
  {
    // Remove 1, 2 or 3 cards from the game: a thinner deck is half the
    // reward, so the cards add only a little.
    family: "remove",
    rows: [
      ["Hall of Oblivion", S.gold, REMOVE],
      ["Bonfire of Vanities", S.building, REMOVE],
      ["Penitent's Shrine", fixed([xp(1)], [xp(1), gold(2)], [xp(1), gold(4)]), REMOVE],
      ["Well of Forgetting", fixed([draw(1), gold(2)], [draw(2), gold(2)], [draw(3), gold(2)]), REMOVE],
      ["Rune Smelter", fixed([search("spell", 1)], [search("spell", 2)], [search("spell", 3), gold(2)]), REMOVE],
    ],
  },
  {
    // One named Ability card for one of three rewards: the rows all cost the
    // same, so they are choices, worth about the same. Few players hold that
    // exact Ability, so the rewards are generous.
    family: "ability",
    rows: [
      [
        "Sage's Bargain",
        fixed([search("ability", 6)], [search("spell", 6), gold(2)], [search("artifact", 6)]),
        trade("Wisdom"),
      ],
      [
        "Eagle's Eyrie",
        fixed([search("spell", 3, 2)], [{ kind: "recall", n: 4 }], [search("ability", 4), gold(5)]),
        trade("Eagle Eye"),
      ],
      [
        "Foreign Embassy",
        fixed(
          [{ kind: "neutral", tier: "silver", choices: 3, price: "free" }, gold(2)],
          [neutralHalf("golden", 3), gold(5)],
          [{ kind: "trade" }, gold(12)],
        ),
        trade("Diplomacy"),
      ],
      ["Breached Wall", fixed([bm(8)], [val(2), gold(4)], [reinforce("golden"), gold(6)]), trade("Ballistics")],
      [
        "Hidden Trail",
        fixed([treasureDice(3, 1), gold(6)], [search("artifact", 4), gold(5)], [draw(6)]),
        trade("Pathfinding"),
      ],
      [
        "Waystation",
        fixed([gold(15), { kind: "again" }], [{ kind: "dice", die: "resource", n: 4, keep: 3 }], [xp(3)]),
        trade("Logistics"),
      ],
    ],
  },
  {
    family: "empowered",
    rows: [
      ["Arcane Altar", S.empowered, tiles("I", 1, 3, 4)],
      ["Sage's Tower", S.empowered, disc("ability", 3, 4, 5)],
      ["Ivory Tower", S.empowered, pow(5, 6, 8)],
      [
        "Mentor's Hall",
        fixed([{ kind: "empowered" }], [{ kind: "empowered", n: 2 }], [{ kind: "empowered", n: 3 }]),
        pay("gold", 10, 18, 24),
      ],
    ],
  },
  {
    family: "statistic",
    rows: [["Star Axis", S.statistic, pow(4, 5, 7), "star_axis"]],
  },
  {
    family: "unit",
    rows: [
      ["Halfling Burrow", units("halflings", "sharpshooters", "trolls"), pow(1, 3, 5)],
      ["Thieves' Guild", units("rogues", "nomads", "enchanters"), disc("any", 1, 2, 3)],
      ["Dragon Fly Marsh", units("dragonFlies", "mummies", "diamondGolems"), F[1]],
      ["Sharpshooters' Lodge", units("halflings", "sharpshooters", "enchanters"), atk(4, 7, 9)],
      ["Nomad Encampment", units("rogues", "nomads", "trolls"), atk3(4, 9, 11)],
      ["Desert Tomb", units("rogues", "mummies", "diamondGolems"), pow(2, 3, 4)],
      ["Hall of the Magi", units("halflings", "magi", "enchanters"), pay("gold", 3, 8, 12)],
      ["Genie's Lamp", units("dragonFlies", "genies", "archangels"), disc("spell", 1, 3, 4)],
      ["Troll Bridge", units("dragonFlies", "nomads", "trolls"), F[4]],
      ["Enchanters' Spire", units("rogues", "genies", "enchanters"), pay("building", 3, 5, 8)],
      ["Golem Factory", units("dragonFlies", "magi", "diamondGolems"), F[13]],
      ["Seraph's Haven", units("halflings", "genies", "archangels"), F[6]],
      // Rare: Far, Near, Centre, and the azure unit only in the last tier.
      ["Crystal Dragon Lair", units("magi", "diamondGolems", "crystalDragons"), F[9]],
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
      ["Ghost Ship", artifacts(3), F[6]],
      ["Coral Wreck", artifacts(4), F[11]],
      ["Medusa Grotto", artifacts(3), F[2]],
      ["Hydra Swamp", artifacts(3), F[7]],
      ["Devil's Gate", artifacts(4), F[15]],
      ["Efreet Temple", spells(3), F[14]],
      ["Lich Sepulchre", spells(2), F[12]],
      ["Shipwreck Survivor", artifacts(2), atk(4, 8, 10), "shipwreck_survivor"],
      ["Black Market", artifacts(5), pay("gold", 6, 12, 18), "black_market"],
      ["Ruined Keep", artifacts(2), def3(2, 6, 10)],
      ["Relic Vault", artifacts(6), pow(4, 6, 8)],
      ["Buried Cache", artifacts(3), atk3(4, 10, 13)],
      ["Shrine of Magic Incantation", spells(2), disc("statistic", 1, 2, 3), "shrine_of_magic_incantation"],
      ["Shrine of Magic Gesture", spells(3), pow(2, 3, 4), "shrine_of_magic_gesture"],
      ["Shrine of Magic Thought", spells(4), pow(3, 5, 7), "shrine_of_magic_thought"],
      ["Spell Scroll", spells(2), pay("gold", 3, 6, 10), "spell_scroll"],
      ["Ziggurat", spells(5), F[14]],
      ["Mage Guild Ruins", spells(3), F[2]],
      ["Arcane Well", spells(2), atk(4, 6, 8)],
      ["Wizard's Ruin", spells(3), F[12]],
      ["Arcane Archive", spells(2), disc("artifact", 1, 2, 3)],
      ["Mystic Pyre", spells(3), pay("valuable", 1, 2, 3)],
      ["Scholar", abilities(2), disc("spell", 1, 2, 3), "scholar"],
      ["Witch Hut", abilities(3), pay("gold", 4, 8, 12), "witch_hut"],
      ["University", abilities(3), pay("valuable", 1, 2, 4), "university"],
      ["Training Grounds", abilities(2), atk(4, 7, 10)],
      ["Hermit's Cave", abilities(3), F[5]],
      ["War College", abilities(5), atk3(4, 11, 14)],
      ["Owl Roost", abilities(2), pow(2, 3, 5)],
      ["Mentor's Grove", abilities(3), F[4]],
      ["Veterans' Lodge", abilities(2), sac()],
      ["Sage's Rest", abilities(4), disc("specialty", 1, 2, 3)],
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
      ["Ore Cart", S.building, def3(2, 5, 10)],
      ["Mystical Garden", S.valuable, pow(3, 4, 5), "mystical_garden"],
      ["Gem Cache", S.valuable, F[4]],
      ["Sulfur Vent", S.valuable, atk(4, 8, 11)],
      ["Jeweller's Stall", S.valuable, pay("gold", 5, 10, 15)],
      ["Mercury Spring", S.valuable, sac()],
      ["Windmill", S.windmill, atk3(4, 9, 13), "windmill"],
      ["Goblin Cache", S.mixed, F[2]],
      ["Dwarven Vault", S.mixed, F[7]],
      ["Ore Stockpile", S.mixed, def3(3, 6, 11)],
      ["Gorgon Cellars", S.mixed, F[14]],
      ["Gremlin Workshop", warMachine(S.building), F[1]],
      ["Wyvern Cliffs", fixed([gold(4)], [val(2), gold(2)], [val(4), gold(2)]), F[5]],
      ["Cyclops Camp", S.mixed, F[6]],
      ["Sunken Vault", S.mixed, F[8]],
      ["Sea Barrel", S.resDice, pay("building", 2, 4, 6), "sea_barrel"],
      ["Abandoned Wagon", S.resDice, disc("any", 1, 3, 5)],
      ["Windswept Ruins", S.resDice, def3(2, 6, 10)],
      ["Catacombs", S.treasureDice, F[5]],
      ["Dragon Graveyard", S.treasureDice, F[10]],
      ["Lost Barrow", S.treasureDice, pow(3, 4, 5)],
    ],
  },
  {
    family: "experience",
    rows: [
      ["Learning Stone", S.exp, F[1], "learning_stone"],
      // As the board game's tree: 5 gold buys 1 experience, nothing more.
      ["Tree of Knowledge", fixed([xp(1)], [xp(2)], [xp(3)]), pay("gold", 5, 10, 15), "tree_of_knowledge"],
      ["Monolith", S.exp, atk(3, 5, 7)],
      ["Duelist's Ring", S.exp, atk(4, 7, 9)],
      ["Battlefield", S.exp, F[2]],
      ["Garrison Drill", S.exp, def3(3, 7, 10)],
      ["Old Mentor", S.exp, disc("specialty", 1, 2, 3)],
      ["Hero's Statue", S.exp, pay("building", 2, 4, 6)],
      ["Ancient Tome", S.exp, disc("spell", 1, 2, 3)],
      ["Proving Grounds", S.exp, atk(4, 8, 10)],
      ["Knight's Barrow", S.exp, F[3]],
      ["Orc Warcamp", S.exp, F[13]],
      ["Ogre Fort", S.exp, F[11]],
      ["Giant's Causeway", S.exp, F[15]],
      ["Haunted Battlefield", S.exp, F[7]],
      ["Gnoll Den", { f: "exp", levels: [1, 2, 3] }, F[12]],
      ["Wyvern Nest", S.exp, F[14]],
      ["Bone Fields", S.exp, F[17]],
      ["Lizard Swamp", S.exp, def3(2, 5, 10)],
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
      ["Mage's Retreat", S.drawRecall, pow(2, 3, 4)],
      ["Sanctum", S.drawRecall, F[4]],
      ["Mirror Lake", S.drawRecall, disc("spell", 1, 2, 3)],
      ["Redwood Observatory", S.drawExp, pow(2, 4, 6), "redwood_observatory"],
      ["Signal Fire", S.drawExp, F[2]],
      ["Strategist's Tent", S.drawExp, def3(3, 8, 12)],
      ["Explorer's Lodge", S.drawExp, pay("gold", 3, 6, 10)],
      ["Tavern", S.drawMorale, pay("gold", 4, 8, 12), "tavern"],
      ["Bard's Rest", S.drawMorale, pow(2, 3, 5)],
      ["Festival Grounds", S.drawMorale, F[17]],
      ["Zombie Mire", S.drawExp, F[3]],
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
      ["Buoy", S.morale, atk3(4, 8, 11), "buoy"],
      ["Cursed Ground", S.moraleRisk, F[3]],
      ["Dark Altar", S.moraleRisk, disc("statistic", 1, 2, 3)],
      ["Sirens", S.moraleRisk, atk(4, 7, 9)],
      ["Black Tower", S.moraleRisk, pow(3, 4, 5)],
      ["Desecrated Shrine", S.moraleRisk, F[6]],
      ["Bone Pit", S.moraleRisk, atk(4, 8, 12)],
      ["Whirlpool", S.moraleRisk, F[13], "whirlpool"],
      ["Satyr Glade", S.morale, F[13]],
      ["Vampire Manor", S.moraleRisk, F[7]],
    ],
  },
  {
    family: "recall",
    rows: [
      ["Magic Spring", S.recall, pow(2, 3, 4), "magic_spring"],
      ["Mana Vortex", S.recallDraw, pow(3, 5, 7)],
      ["Sanctuary", S.recallDraw, F[2], "sanctuary"],
      ["Temple of the Sea", S.recall, disc("spell", 1, 2, 3), "temple_of_the_sea"],
      ["Hermit's Spring", S.recallDraw, atk(4, 6, 8)],
      ["Mage Tower", S.recall, F[12]],
      ["Eye of the Magi", S.recallDraw, disc("any", 1, 2, 3)],
      ["Wellspring", S.recall, pay("building", 2, 4, 6)],
      ["Crystal Lake", S.recallDraw, atk3(4, 8, 11)],
      ["Arcane Font", S.recall, F[17]],
      ["Unicorn Glade", S.recallDraw, F[4]],
    ],
  },
  {
    family: "recruit",
    rows: [
      ["Refugee Camp", S.recruitHalf, pay("gold", 4, 8, 12)],
      ["Barracks", warMachine(S.recruitHalf), def3(3, 6, 10)],
      ["Militia Muster", S.recruitHalf, disc("any", 2, 3, 4)],
      ["Recruiting Tent", S.recruitHalf, pow(2, 4, 6)],
      ["Garrison", S.recruitFree, F[2]],
      ["Conscription Hall", RECRUIT_HALF_LADDER, pay("building", 2, 4, 8)],
      ["Guard Post", S.recruitFree, F[4]],
      ["Prison", S.recruitFree, F[5], "prison"],
      ["Stables", S.reinforceHalf, atk(3, 5, 7), "stables"],
      ["Commander's Tent", warMachine(S.reinforceHalf), pow(2, 3, 5)],
      ["Hill Fort", REINFORCE_LADDER, pay("gold", 1, 6, 12), "hill_fort"],
      ["War Machine Factory", warMachine(REINFORCE_LADDER), pay("building", 1, 3, 7), "war_machine_factory"],
      ["Smithy", REINFORCE_LADDER, pay("valuable", 1, 3, 5)],
      ["Training Camp", REINFORCE_LADDER, F[13]],
      ["Dendroid Thicket", RECRUIT_HALF_LADDER, F[13]],
    ],
  },
  {
    family: "neutral",
    rows: [
      ["Elemental Conflux", S.neutral3Azure, F[6], "elemental_conflux"],
      ["Wandering Band", S.neutral2, pay("gold", 5, 10, 15)],
      ["Mercenary Outpost", S.neutral2, def3(2, 5, 10)],
      ["Creature Den", S.neutral3Azure, F[4]],
      ["Beast Pens", S.neutral3, atk(4, 8, 10)],
      ["Mercenary Guild", S.neutral3, pay("building", 2, 4, 6)],
      ["Freelancer's Guild", S.neutral4, pay("gold", 4, 8, 12)],
      ["Summoning Circle", S.neutral4, pow(4, 6, 8)],
      ["Pegasus Meadow", fixed([neutralHalf("bronze", 2)], [neutralHalf("bronze", 3)], [neutralHalf("silver", 2)]), F[1]],
      // Rare: Far, Near, Centre.
      ["Azure Dragon's Peak", S.neutral4, F[20]],
    ],
  },
  {
    family: "stack",
    rows: [
      ["Arena", S.stack, atk(3, 7, 11)],
      ["Mercenary Camp", S.stack, F[5]],
      ["Sentinel Tower", S.stack, F[3]],
      ["Fencing Hall", S.stack, atk(4, 8, 12)],
      ["Shield Wall", S.stack, def3(4, 7, 11)],
      ["Swiftwind Shrine", S.stack, pow(2, 4, 6)],
      ["Healer's Hut", S.stack, pay("gold", 3, 8, 22)],
      ["Gladiator Pit", S.stack, F[7]],
      ["Armour Forge", S.stack, pay("building", 2, 4, 11)],
      ["Battle Standard", S.stack, disc("ability", 1, 2, 4)],
      ["Giant's Anvil", S.stackAzure, F[8]],
      ["Dragon's Roost", S.stackAzure, F[9]],
      ["Cerberus Gate", S.stack, F[17]],
      ["Manticore Lair", S.stack, F[14]],
      ["Behemoth Crag", S.stack, F[16]],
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
      // Rare: Far, Near, Centre.
      ["Rust Dragon Den", hoard(3), F[19]],
      ["Pirate Cove", hoard(2), atk(4, 8, 11)],
      ["Lost Treasury", hoard(4), pow(4, 6, 8)],
      ["Sunken Galleon", hoard(3), atk3(4, 10, 15)],
    ],
  },
  {
    // One card per creature bank (see banks.ts): fight the bank's guards
    // with 1, 2 or 4 of them Stacked; the loot grows with them.
    family: "bank",
    rows: [
      // As the board game's bank cards: a base reward plus more for every
      // Stacked guard (1, 2 and 4 of them), set by hand and never topped up.
      ["Imp Cache", bankLoot([gold(11)], [gold(14)], [gold(19)]), bankFights("imp-cache"), "imp_cache"],
      [
        "Dragon Fly Hive",
        bankLoot([find("dragonFlies"), gold(3)], [find("dragonFlies", true), gold(6)], [find("dragonFlies", true), gold(9)]),
        bankFights("dragon-fly-hive"),
        "dragon_fly_hive",
      ],
      ["Dwarven Treasury", bankLoot([gold(18)], [gold(22)], [gold(29)]), bankFights("dwarven-treasury"), "dwarven_treasury"],
      [
        "Crypt",
        bankLoot([treasureDice(3, 2), gold(8)], [treasureDice(3, 2), gold(10)], [treasureDice(3, 2), gold(14)]),
        bankFights("crypt"),
        "crypt",
      ],
      [
        "Medusa Stores",
        bankLoot([val(2), gold(6)], [val(3), gold(6)], [val(5), gold(6)]),
        bankFights("medusa-stores"),
        "medusa_stores",
      ],
      [
        "Shipwreck",
        bankLoot(
          [morale, search("artifact", 1), gold(7)],
          [morale, search("artifact", 2), gold(9)],
          [morale, search("artifact", 4), gold(13)],
        ),
        bankFights("shipwreck"),
        "shipwreck",
      ],
      [
        "Derelict Ship",
        bankLoot(
          [morale, search("spell", 1), gold(9)],
          [morale, search("spell", 2), gold(11)],
          [morale, search("spell", 4), gold(15)],
        ),
        bankFights("derelict-ship"),
        "derelict_ship",
      ],
      [
        "Griffin Conservatory",
        bankLoot([find("griffins"), val(1)], [find("griffins", true), val(2)], [find("griffins", true), val(3)]),
        bankFights("griffin-conservatory"),
        "griffin_conservatory",
      ],
      [
        "Pyramid",
        bankLoot([search("spell", 5, 2)], [search("spell", 5, 3)], [search("spell", 5, 5)]),
        bankFights("pyramid"),
        "pyramid",
      ],
      [
        "Cyclops Stockpile",
        bankLoot([bm(10), val(3)], [bm(12), val(4)], [bm(16), val(6)]),
        bankFights("cyclops-stockpile"),
        "cyclops_stockpile",
      ],
      [
        "Naga Bank",
        bankLoot([val(3), gold(5)], [val(6), gold(5)], [val(9), gold(5)]),
        bankFights("naga-bank"),
        "naga_bank",
      ],
      [
        "Dragon Utopia",
        bankLoot(
          [gold(40), search("artifact", 3), search("artifact", 5)],
          [gold(40), search("artifact", 3), search("artifact", 5, 2)],
          [gold(40), search("artifact", 3), search("artifact", 5, 4)],
        ),
        bankFights("dragon-utopia"),
        "dragon_utopia",
      ],
    ],
  },
  {
    // Victory points: 1, 2, 3 by tier on the usual ladders; 2, 3, 4 on the
    // rare ones a step harder (Far, Near, Centre, or as hard to pay).
    family: "victory",
    rows: [
      ["Obelisk", S.vp, tiles("E", 1, 2, 4), "obelisk"],
      ["Sphinx", S.vp, tiles("N", 1, 3, 5)],
      ["Victory Arch", S.vp, tiles("H", 1, 2, 4)],
      ["Hall of Fame", S.vp, tiles("N", 1, 2, 5)],
      ["Ancient Monument", S.vp, tiles("E", 1, 3, 4)],
      ["Border Guard", S.vp, tiles("H", 1, 3, 5)],
      ["Keymaster's Tent", S.vp, tiles("I", 1, 2, 4)],
      ["Watchtower", S.vp, tiles("N", 1, 2, 4)],
      ["Lighthouse", S.vp, tiles("E", 1, 2, 5)],
      ["Town Gate", S.vp, tiles("I", 1, 3, 4)],
      ["Champion's Banner", S.vp, atk(3, 6, 9)],
      ["King's Tournament", S.vp, atk(4, 7, 10)],
      ["Heroic Deed", S.vp, atk(4, 8, 11)],
      ["Duel of Champions", S.vp, atk(4, 6, 9)],
      ["Ancient Standard", S.vp, atk3(4, 9, 12)],
      ["Jousting Lists", S.vp, atk3(4, 10, 13)],
      ["Siege Camp", S.vp, atk3(4, 8, 12)],
      ["Seal of Sunfire", S.vp, pow(1, 3, 5)],
      ["Pillar of Fire", S.vp, pow(2, 4, 6)],
      ["Sacred Grove", S.vp, pow(2, 3, 5)],
      ["Forgotten Temple", S.vp, pow(3, 5, 7)],
      ["Seer's Riddle", S.vp, pow(1, 2, 4)],
      ["Royal Charter", S.vp, pay("gold", 5, 10, 15)],
      ["Patron's Gift", S.vp, pay("gold", 4, 8, 12)],
      ["Noble's Favour", S.vp, pay("valuable", 1, 2, 3)],
      ["Imperial Decree", S.vp, pay("building", 2, 4, 6)],
      ["Founders' Stone", S.vp, pay("building", 3, 5, 8)],
      ["Song of Glory", S.vp, disc("any", 1, 3, 6)],
      ["Map of the Ancients", S.vp, disc("artifact", 1, 2, 3)],
      ["Puzzle Map", S.vp, disc("spell", 1, 2, 4)],
      ["Herald's Proclamation", S.vp, disc("statistic", 1, 2, 3)],
      ["Mausoleum", S.vp, sac()],
      // Rare: a step harder, a point more.
      ["Tear of Asha", S.vpRare, tiles("N", 3, 5, 7), "grail"],
      ["Throne of Erathia", S.vpRare, tiles("H", 2, 4, 6)],
      ["Hall of Legends", S.vpRare, tiles("E", 3, 5, 7)],
      ["Citadel of Kings", S.vpRare, tiles("I", 2, 4, 6)],
      ["Colossus", S.vpRare, tiles("H", 3, 4, 7)],
      ["Eternal Flame", S.vpRare, pow(4, 6, 8)],
      ["Sanctum of the Ages", S.vpRare, pow(5, 7, 8)],
      ["Cenotaph", S.vpRare, pay("valuable", 3, 5, 8)],
    ],
  },
  {
    // Coop only: Victory point fights dealt on top of the game's fight
    // cards, at the difficulties chosen (engine.ts, coopFights). Two at each
    // difficulty: 1, 2 and 3 Victory points, and the hardest fight adds a
    // spoil of its own.
    family: "victory",
    modes: ["coop"],
    rows: [
      ["Crusade of Light", vpFight(morale), tiles("E", 1, 2, 4)],
      ["Griffin Hunt", vpFight({ kind: "stack", tier: "bronze", n: 1, orSilver: true }), tiles("E", 1, 3, 5)],
      ["Siege of the Old Keep", vpFight(search("artifact", 2)), tiles("N", 1, 2, 5)],
      ["Demon Gate", vpFight(xp(1)), tiles("N", 1, 3, 4)],
      ["Frozen Pass", vpFight(morale), tiles("H", 1, 2, 4)],
      ["Pit Lord's Challenge", vpFight({ kind: "stack", tier: "any", n: 1 }), tiles("H", 1, 3, 5)],
      ["Storm of the Ages", vpFight(xp(1)), tiles("I", 1, 2, 4)],
      ["Gorgon's Lair", vpFight(search("artifact", 2)), tiles("I", 1, 3, 4)],
    ],
  },
  {
    // Clash only, when chosen at setup: take resources from other players.
    // A steal is worth 1.4 times the same gain (value.ts), as a rival loses
    // it too. Income steps cost the most. No fights, so the cards never
    // bring in a difficulty the players left out.
    family: "steal",
    rows: [
      ["Highwaymen", fixed([steal("gold", 3)], [steal("gold", 2, 2)], [steal("gold", 3, 2)]), atk(4, 5, 6), "cards/bandit-hideout"],
      ["Cutpurses", fixed([steal("gold", 4)], [steal("gold", 6)], [steal("gold", 4, 2)]), pow(2, 3, 4), "cards/thieves-guild"],
      ["Toll Bridge", fixed([steal("gold", 6)], [steal("gold", 5, 2)], [steal("gold", 7, 2)]), disc("any", 2, 4, 6), "cards/troll-bridge"],
      [
        "Smugglers' Wharf",
        fixed([steal("gold", 5)], [steal("gold", 4, 2)], [steal("gold", 6, 2)]),
        pay("building", 2, 4, 6),
        "cards/harbour-market",
      ],
      [
        "Corsairs",
        fixed([steal("gold", 4)], [steal("gold", 7, 2)], [stealIncome("gold"), steal("gold", 6)]),
        atk(4, 9, 11),
        "cards/pirate-cove",
      ],
      [
        "Saboteurs",
        fixed([steal("gold", 5, 2)], [stealIncome("gold")], [stealIncome("gold"), steal("gold", 8)]),
        pow(4, 6, 8),
        "cards/gremlin-workshop",
      ],
      [
        "Raiders' Camp",
        fixed([steal("building", 2)], [steal("building", 2, 2)], [steal("building", 3, 2)]),
        atk(4, 7, 9),
        "cards/orc-warcamp",
      ],
      [
        "Quarry Raid",
        fixed([steal("building", 2)], [steal("building", 3)], [steal("building", 3, 2)]),
        atk3(4, 9, 12),
        "cards/abandoned-quarry",
      ],
      [
        "Claim Jumpers",
        fixed([steal("building", 2, 2)], [stealIncome("building")], [stealIncome("building"), steal("building", 5)]),
        pow(4, 5, 7),
        "cards/abandoned-mine",
      ],
      [
        "Jewel Thieves",
        fixed([steal("valuable", 1)], [steal("valuable", 1, 2)], [steal("valuable", 3)]),
        pow(3, 5, 7),
        "cards/jewellers-stall",
      ],
      [
        "Grave Robbers",
        fixed([steal("valuable", 1)], [steal("valuable", 1, 2)], [steal("valuable", 3)]),
        disc("ability", 1, 2, 4),
        "grave",
      ],
      [
        "Forged Deeds",
        fixed([steal("valuable", 1)], [steal("valuable", 1, 2)], [stealIncome("valuable")]),
        pay("gold", 6, 14, 20),
        "cards/hall-of-records",
      ],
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
  // A deck's treasure grows one Search every turn: Search (1), (2), (3)...
  if (shape.f === "search") return { per: "turn", reward: { kind: "search", deck: shape.deck, reveal: 1, times: 1 } };
  if (shape.f === "hoard") return { per: "turn", reward: { kind: "search", deck: "artifact", reveal: 1, times: 1 } };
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

/** Cards drawn from your deck are only worth something if you can play
 * them: a tier whose only reward is cards from your deck (draws, searches
 * of your discard pile) also lets you pick another card from the Table. */
function withAgain(reward: Reward[]): Reward[] {
  const onlyCards = reward.length > 0 && reward.every((r) => r.kind === "draw" || r.kind === "recall");
  return onlyCards ? [...reward, { kind: "again" }] : reward;
}

function build(family: Family, permanent: boolean, [name, shape, costs, art]: Row, id: string): Card {
  return {
    id,
    name,
    family,
    art: art ?? `cards/${id}`,
    permanent,
    modes: family === "steal" ? ["clash"] : ALL_MODES,
    copies: COPIES[id] ?? 1,
    treasure: treasureFor(shape, family, costs),
    tiers: costs.map((cost, i) => ({ cost, reward: withAgain(shapeRewards(shape, cost, i)) })),
  };
}

/** Ids are the name; cards that share a name (Pandora's Box) get a number. */
export const CARDS: Card[] = (() => {
  const seen = new Map<string, number>();
  return DECK.flatMap(({ family, permanent = false, modes, rows }) =>
    rows.map((row) => {
      const base = cardId(row[0]);
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      const card = build(family, permanent, row, n === 1 ? base : `${base}-${n}`);
      return modes ? { ...card, modes } : card;
    }),
  );
})();

/** The families in deck order, each once (Coop's Victory point fights are a
 * second group of the victory family). */
export const FAMILY_ORDER: Family[] = [...new Set(DECK.map((d) => d.family))];

export function card(id: string): Card | undefined {
  return CARDS.find((c) => c.id === id);
}
