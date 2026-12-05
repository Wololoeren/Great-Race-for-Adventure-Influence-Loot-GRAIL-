import { DIFFICULTIES, fightUnits } from "@/cards/difficulty";
import type { Difficulty, Level, Resource, UnitTier } from "@/cards/types";
import { rngFor, shuffle } from "@/lib/rng";
import { LENGTHS, modeOf, type CoopState, type GameState, type Length } from "./engine";
import { vpFromCards } from "./scoring";

/**
 * Coop: the party gathers victory points together, from Victory point cards
 * and from the Altar of Renown, a golden card that is always beside the
 * Table. At the party's goal (`vpGoal`) the Neutral Horde, a second
 * golden card, unlocks: a stack of neutral units the party must empty before
 * the last round ends. A player may use one golden card a turn, on top of
 * the card they pick from the Table. Golden cards take no slot on the Table.
 */

/** The party's goal to unlock the Neutral Horde: the rounds less 3, times
 * the players, halved (rounded up). A Short game (9 rounds) of 2 players
 * asks for 6, leaving rounds to beat the Horde. */
export function goalFor(length: Length, players: number): number {
  return Math.ceil(((LENGTHS[length] - 3) * players) / 2);
}

/** What 1 victory point costs at the Altar the first time; each purchase
 * of a kind raises that kind's price by this much again. */
export const RENOWN_BASE: Record<Resource, number> = { gold: 5, building: 3, valuable: 1 };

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

/** What 1 victory point costs at the Altar now, in this resource. */
export function renownPrice(state: GameState, res: Resource): number {
  return RENOWN_BASE[res] * (coopOf(state).bought[res] + 1);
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

/** The fights the Horde is built from: a level VII fight of the hardest
 * difficulty for the first player, a level VI for the second, VII for the
 * third, and so on. */
export function hordeFights(state: GameState): { level: Level; difficulty: Difficulty }[] {
  const difficulty = hardest(state);
  return state.players.map((_, i) => ({ level: i % 2 === 0 ? 7 : 6, difficulty }));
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

/** The player whose turn it is buys 1 victory point at the Altar, paying
 * in `res`; that price goes up for the next purchase. */
export function buyRenown(prev: GameState, res: Resource): GameState {
  if (!goldenReady(prev)) return prev;
  const state: GameState = structuredClone(prev);
  const price = renownPrice(state, res);
  const coop = (state.coop ??= coopOf(prev));
  coop.bought[res] += 1;
  coop.usedThisTurn = true;
  const player = state.players[state.turn];
  player.renown = (player.renown ?? 0) + 1;
  const glyph = { gold: ":gold:", building: ":building:", valuable: ":valuable:" }[res];
  state.log.unshift({
    round: state.round,
    text: `${player.name} paid ${price} ${glyph} at the Altar of Renown for 1 victory point (${partyVp(state)} of ${vpGoal(state)}).`,
  });
  return state;
}

/** The player whose turn it is pays to fight the Horde: the top units of
 * its stack are drawn, and the battle is fought (see `hordeResult`). */
export function fightHorde(prev: GameState, option: number): GameState {
  const fight = HORDE_FIGHTS[option];
  if (!goldenReady(prev) || !fight || !hordeUnlocked(prev)) return prev;
  const state: GameState = structuredClone(prev);
  const coop = (state.coop ??= coopOf(prev));
  coop.stack = hordeStack(prev);
  coop.drawn = Math.min(fight.units, coop.stack.length);
  coop.usedThisTurn = true;
  const player = state.players[state.turn];
  state.log.unshift({
    round: state.round,
    text: `${player.name} paid ${fight.valuables} :valuable: to fight ${coop.drawn} units of the Neutral Horde.`,
  });
  return state;
}

/** The battle against the Horde ended. Won: the drawn units leave the
 * stack, and an empty stack wins the game. Lost: they go back and the stack
 * is shuffled. Either way the player goes on to pick a card from the Table. */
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
  return state;
}

/** How many of each tier a stack holds, strongest first. */
export function stackCounts(stack: UnitTier[]): [UnitTier, number][] {
  const order: UnitTier[] = ["azure", "golden", "silver", "bronze"];
  return order.map((t) => [t, stack.filter((u) => u === t).length] as [UnitTier, number]).filter(([, n]) => n > 0);
}
