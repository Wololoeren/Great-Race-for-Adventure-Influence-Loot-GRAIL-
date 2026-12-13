import type { Resource, Reward } from "@/cards/types";

/**
 * What a Trading Post or a War Machine Factory offers, for the dialog the
 * app shows when a reward sends a player there.
 */

/** A visit a reward gives: a Trading Post, or a War Machine Factory. */
export type Visit = "trade" | "warMachine";

/** The visit among these rewards, if any. A Trading Post sells war
 * machines too, so it wins over a factory. */
export function visitOf(rewards: readonly (Reward | null | undefined)[]): Visit | null {
  if (rewards.some((r) => r?.kind === "trade")) return "trade";
  if (rewards.some((r) => r?.kind === "warMachine")) return "warMachine";
  return null;
}

/** One trade with the bank: `give` of a resource for `get` of another. */
export interface Trade {
  sell: Resource;
  give: number;
  buy: Resource;
  get: number;
}

/** The rulebook's Trade Table (back cover), row by row: what you sell. */
export const TRADE_TABLE: Trade[] = [
  { sell: "gold", give: 6, buy: "valuable", get: 1 },
  { sell: "gold", give: 2, buy: "building", get: 1 },
  { sell: "valuable", give: 1, buy: "gold", get: 3 },
  { sell: "valuable", give: 1, buy: "building", get: 2 },
  { sell: "building", give: 1, buy: "gold", get: 1 },
  { sell: "building", give: 3, buy: "valuable", get: 1 },
];

/** The trade from one resource to another, or undefined on the diagonal. */
export function tradeOf(sell: Resource, buy: Resource): Trade | undefined {
  return TRADE_TABLE.find((t) => t.sell === sell && t.buy === buy);
}

export interface WarMachine {
  id: string;
  name: string;
  /** Its price in gold at a War Machine Factory (the lower one). */
  factory: number;
  /** Its price in gold at a Trading Post (the higher one). */
  post: number;
  /** What it does, in short. */
  effect: string;
}

/** The board game's War Machine cards (Rampart, Cove and the 2024 stretch
 * goals), cheapest first. Pictures: public/war-machines/<id>.jpg. */
export const WAR_MACHINES: WarMachine[] = [
  {
    id: "first-aid-tent",
    name: "First Aid Tent",
    factory: 3,
    post: 6,
    effect: "Once per Combat round, remove 1 damage from one of your units.",
  },
  {
    id: "ammo-cart",
    name: "Ammo Cart",
    factory: 5,
    post: 8,
    effect: "Your ranged units ignore the ranged penalties and get +2 Initiative.",
  },
  {
    id: "ballista",
    name: "Ballista",
    factory: 7,
    post: 10,
    effect: "At the start of every Combat round, deal 1 damage to the enemy unit with the lowest Initiative.",
  },
  {
    id: "catapult",
    name: "Catapult",
    factory: 8,
    post: 12,
    effect:
      "At the start of every Combat round, you may pay 1 :building: to deal 1 damage to 2 adjacent targets: units, Walls or the Gate.",
  },
  {
    id: "cannon",
    name: "Cannon",
    factory: 10,
    post: 14,
    effect: "At the start of every Combat round, you may spend 1 Expert to deal 2 damage to an enemy unit.",
  },
];
