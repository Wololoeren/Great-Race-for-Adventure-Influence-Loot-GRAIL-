import { DIFFICULTIES, fightUnits } from "@/cards/difficulty";
import type { Difficulty, Level, Resource, UnitTier } from "@/cards/types";
import { rngFor, shuffle } from "@/lib/rng";
import {
  LENGTHS,
  TIER,
  afterGolden,
  afterResolve,
  cardOf,
  modeOf,
  picksLeft,
  strengthShift,
  sweep,
  tableCards,
  type CoopState,
  type GameState,
  type Length,
} from "./engine";
import { GOLDEN, GOLDEN_BASE, MAELSTROM_CARDS, STRENGTH_STEP, golden, type GoldenId } from "./golden";
import { vpFromCards } from "./scoring";

/**
 * Coop: the party gathers victory points together, from Victory point cards
 * and from the Altar of Renown, one of the golden cards chosen at setup to
 * lie beside the Table (golden.ts). A player may use one golden card a
 * turn, before or after the card they pick from the Table. At the party's goal
 * (`vpGoal`) the final battle unlocks: the Neutral Horde, a stack of neutral
 * units the party must empty before the last round ends. Fighting it is the
 * player's pick for the turn, instead of a card from the Table. Neither
 * takes a slot on the Table.
 */

/** The party's goal to unlock the Neutral Horde: the rounds less 3, times
 * the players, halved (rounded up). A Short game (10 rounds) of 2 players
 * asks for 7, leaving rounds to beat the Horde. */
export function goalFor(length: Length, players: number): number {
  return Math.ceil(((LENGTHS[length] - 3) * players) / 2);
}

/** What 1 victory point costs at the Altar the first time; each purchase
 * of a kind raises that kind's price by this much again. Every golden card
 * has these prices. */
export const RENOWN_BASE = GOLDEN_BASE;

/** Fighting the Horde: pay 1, 2 or 3 valuables to fight 5, 4 or 3 units off
 * the top of its stack. */
export const HORDE_FIGHTS = [
  { valuables: 1, units: 5 },
  { valuables: 2, units: 4 },
  { valuables: 3, units: 3 },
] as const;

export const isCoop = (state: GameState) => modeOf(state) === "coop";

function coopOf(state: GameState): CoopState {
  return state.coop ?? { bought: { gold: 0, building: 0, valuable: 0 }, fights: 0 };
}

/** The golden cards chosen at setup, in card order (not the Horde). */
export function goldenInPlay(state: GameState): GoldenId[] {
  const chosen = state.settings.golden ?? ["renown"];
  return GOLDEN.filter((g) => chosen.includes(g.id)).map((g) => g.id);
}

/** How often a golden card was paid for in this resource. */
function uses(state: GameState, id: GoldenId, res: Resource): number {
  const coop = coopOf(state);
  return id === "renown" ? coop.bought[res] : (coop.used?.[id]?.[res] ?? 0);
}

/** What a golden card costs now, in this resource. */
export function goldenPrice(state: GameState, id: GoldenId, res: Resource): number {
  return GOLDEN_BASE[res] * (uses(state, id, res) + 1);
}

/** What 1 victory point costs at the Altar now, in this resource. */
export function renownPrice(state: GameState, res: Resource): number {
  return goldenPrice(state, "renown", res);
}

/** The party's victory points: Victory point cards and the Altar. */
export function partyVp(state: GameState): number {
  const cards = vpFromCards(state).reduce((a, b) => a + b, 0);
  return cards + state.players.reduce((sum, p) => sum + (p.renown ?? 0), 0);
}

export function vpGoal(state: GameState): number {
  return goalFor(state.settings.length, state.players.length);
}

/** The party reached its goal: the Neutral Horde is on the Table. */
export function hordeUnlocked(state: GameState): boolean {
  return isCoop(state) && (coopOf(state).stack !== undefined || partyVp(state) >= vpGoal(state));
}

/** The hardest fight difficulty in play (Normal if no fights were chosen). */
export function hardest(state: GameState): Difficulty {
  const chosen = DIFFICULTIES.filter((d) => state.settings.difficulties.includes(d));
  return chosen.at(-1) ?? "normal";
}

/** The Horde's two fight levels by game length, the higher first: a
 * shorter game leaves less time to grow an army for it. */
export const HORDE_LEVELS: Record<Length, [Level, Level]> = { short: [5, 4], medium: [6, 5], long: [7, 6] };

/** The fights the Horde is built from, of the hardest difficulty: the
 * length's higher level for the first player, the lower for the second, the
 * higher for the third, and so on (VII, VI, VII... in a Long game). */
export function hordeFights(state: GameState): { level: Level; difficulty: Difficulty }[] {
  const difficulty = hardest(state);
  const [high, low] = HORDE_LEVELS[state.settings.length];
  return state.players.map((_, i) => ({ level: i % 2 === 0 ? high : low, difficulty }));
}

/** The Horde's stack, top first: as built and shuffled, or as it is now. */
export function hordeStack(state: GameState): UnitTier[] {
  const stored = coopOf(state).stack;
  if (stored) return stored;
  const units = hordeFights(state).flatMap((f) => fightUnits(f.level, f.difficulty));
  return shuffle(rngFor(state.settings.seed, "horde", 0), units);
}

/** The units drawn for the battle being fought, if any. */
export function hordeDrawn(state: GameState): UnitTier[] {
  const n = coopOf(state).drawn ?? 0;
  return hordeStack(state).slice(0, n);
}

const busy = (state: GameState) => state.over || !!state.offer || !!state.coop?.drawn || !isCoop(state);

/** The player whose turn it is may still use a golden card this turn. */
export function goldenReady(state: GameState): boolean {
  return !busy(state) && !state.coop?.usedThisTurn;
}

/** The player whose turn it is may fight the Horde: it is unlocked and
 * they have a pick left (a fight takes it, like a card from the Table). */
export function hordeReady(state: GameState): boolean {
  return !busy(state) && hordeUnlocked(state) && picksLeft(state);
}

/** A strength golden card's tier numbers now: the base, raised by every win
 * so far, and moved by the rules in play. */
export function goldenTest(state: GameState, id: GoldenId): number[] {
  const test = golden(id).test;
  if (!test) return [];
  const wins = coopOf(state).tests?.[id] ?? 0;
  const shift = strengthShift(state, test.cost);
  return test.base.map((n) => Math.max(1, n + STRENGTH_STEP * wins + shift));
}

const GLYPH: Record<Resource, string> = { gold: ":gold:", building: ":building:", valuable: ":valuable:" };

/** How many cards the Maelstrom replaces now: 2, or fewer on a smaller Table. */
export function maelstromCount(state: GameState): number {
  return Math.min(MAELSTROM_CARDS, tableCards(state).length);
}

const names = (ids: string[]) => ids.map((id) => cardOf(id).name).join(" and ");

/**
 * The player whose turn it is pays for a golden card in `res`, and that
 * card's price in `res` goes up for the next use. The Maelstrom needs the
 * Table slots of the cards it replaces (`targets`, `maelstromCount` of them).
 */
export function payGolden(prev: GameState, id: GoldenId, res: Resource, targets: number[] = []): GameState {
  if (!goldenReady(prev) || !goldenInPlay(prev).includes(id) || golden(id).test) return prev;
  if (id === "maelstrom") {
    const fair = targets.every((i, k) => !!prev.table[i] && targets.indexOf(i) === k);
    if (targets.length !== maelstromCount(prev) || targets.length === 0 || !fair) return prev;
  }
  const state: GameState = structuredClone(prev);
  const price = goldenPrice(state, id, res);
  const coop = (state.coop ??= coopOf(prev));
  coop.usedThisTurn = true;
  const player = state.players[state.turn];
  const paid = `${player.name} paid ${price} ${GLYPH[res]} at the ${golden(id).name}`;
  if (id === "renown") {
    coop.bought[res] += 1;
    player.renown = (player.renown ?? 0) + 1;
    state.log.unshift({
      round: state.round,
      text: `${paid} for 1 victory point (${partyVp(state)} of ${vpGoal(state)}).`,
    });
    afterGolden(state);
    return state;
  }
  const used = ((coop.used ??= {})[id] ??= { gold: 0, building: 0, valuable: 0 });
  used[res] += 1;
  player.golden = { ...player.golden, [id]: (player.golden?.[id] ?? 0) + 1 };
  if (id === "maelstrom") {
    const old = targets.map((i) => state.table[i]!.id);
    const fresh = sweep(state, targets).filter((c): c is string => c !== null);
    state.log.unshift({
      round: state.round,
      text: `${paid} to replace ${names(old)}${fresh.length ? ` with ${names(fresh)}` : ""}.`,
      cards: [...old, ...fresh],
    });
    afterGolden(state);
    return state;
  }
  state.log.unshift({ round: state.round, text: `${paid}: ${golden(id).text}.` });
  afterGolden(state);
  return state;
}

/**
 * The player whose turn it is took a strength golden card's test: won `tier`,
 * or failed (`null`). A win gives that tier's victory points and raises the
 * card's numbers by STRENGTH_STEP; a failure gives nothing. Either way it is
 * the turn's golden card.
 */
export function testGolden(prev: GameState, id: GoldenId, tier: number | null): GameState {
  const test = golden(id).test;
  if (!goldenReady(prev) || !goldenInPlay(prev).includes(id) || !test) return prev;
  if (tier !== null && !test.rewards[tier]) return prev;
  const state: GameState = structuredClone(prev);
  const coop = (state.coop ??= coopOf(prev));
  coop.usedThisTurn = true;
  const player = state.players[state.turn];
  if (tier === null) {
    state.log.unshift({ round: state.round, text: `${player.name} failed the test at the ${golden(id).name}.` });
  } else {
    const reward = test.rewards[tier];
    const vp = reward.kind === "vp" ? reward.n : 0;
    (coop.tests ??= {})[id] = (coop.tests[id] ?? 0) + 1;
    player.renown = (player.renown ?? 0) + vp;
    state.log.unshift({
      round: state.round,
      text: `${player.name} won tier ${TIER[tier]} at the ${golden(id).name} for ${vp} victory ${
        vp === 1 ? "point" : "points"
      } (${partyVp(state)} of ${vpGoal(state)}).`,
    });
  }
  afterGolden(state);
  return state;
}

/** The player whose turn it is buys 1 victory point at the Altar, paying
 * in `res`; that price goes up for the next purchase. */
export function buyRenown(prev: GameState, res: Resource): GameState {
  return payGolden(prev, "renown", res);
}

/** The player whose turn it is pays to fight the Horde: the top units of
 * its stack are drawn, and the battle is fought (see `hordeResult`). */
export function fightHorde(prev: GameState, option: number): GameState {
  const fight = HORDE_FIGHTS[option];
  if (!fight || !hordeReady(prev)) return prev;
  const state: GameState = structuredClone(prev);
  const coop = (state.coop ??= coopOf(prev));
  coop.stack = hordeStack(prev);
  coop.drawn = Math.min(fight.units, coop.stack.length);
  const player = state.players[state.turn];
  state.log.unshift({
    round: state.round,
    text: `${player.name} paid ${fight.valuables} :valuable: to fight ${coop.drawn} units of the Neutral Horde.`,
  });
  return state;
}

/** The battle against the Horde ended. Won: the drawn units leave the
 * stack, and an empty stack wins the game. Lost: they go back and the stack
 * is shuffled. Either way the fight was the player's pick: the turn ends,
 * unless they have another pick (Forced March, an extra pick). */
export function hordeResult(prev: GameState, won: boolean): GameState {
  if (!prev.coop?.drawn || prev.over) return prev;
  const state: GameState = structuredClone(prev);
  const coop = state.coop!;
  const stack = coop.stack ?? hordeStack(prev);
  const n = coop.drawn!;
  coop.drawn = undefined;
  coop.fights += 1;
  const player = state.players[state.turn];
  if (won) {
    coop.stack = stack.slice(n);
    state.log.unshift({
      round: state.round,
      text: `${player.name} beat ${n} units of the Neutral Horde: ${coop.stack.length} left.`,
    });
    if (coop.stack.length === 0) {
      coop.won = true;
      state.over = true;
      state.log.unshift({ round: state.round, text: "The Neutral Horde is beaten: the party wins!" });
    }
  } else {
    coop.stack = shuffle(rngFor(state.settings.seed, "horde", coop.fights), stack);
    state.log.unshift({
      round: state.round,
      text: `${player.name} lost to the Neutral Horde: the units go back and the stack is shuffled.`,
    });
  }
  afterResolve(state);
  return state;
}

/** How many of each tier a stack holds, strongest first. */
export function stackCounts(stack: UnitTier[]): [UnitTier, number][] {
  const order: UnitTier[] = ["azure", "golden", "silver", "bronze"];
  return order.map((t) => [t, stack.filter((u) => u === t).length] as [UnitTier, number]).filter(([, n]) => n > 0);
}
