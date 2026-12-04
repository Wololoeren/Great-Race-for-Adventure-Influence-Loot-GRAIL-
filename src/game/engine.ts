import { AUGMENTATIONS, augmentation, isAugmentation, type Augmentation } from "@/cards/augmentations";
import { CARDS, card as cardById } from "@/cards/catalogue";
import { treasureKind, type TreasureKind } from "@/cards/text";
import type { Card, Cost, Difficulty } from "@/cards/types";
import { rngFor, shuffle } from "@/lib/rng";

/**
 * The GRAIL game: a pure state machine. Every action takes a state and
 * returns a new one, so the app can save it, undo it and test it.
 *
 * A turn: the player first fills the Table's empty slots from the deck, then
 * picks a card, takes the treasure piled on it and resolves it. The card is
 * discarded and its slot stays empty for the next player to fill. When the
 * turn ends, every card on the Table gains its per-turn treasure; after the
 * last player of a round, every card gains its per-round treasure.
 *
 * Meta-rule augmentations (MRAs) are shuffled into the deck. A flipped MRA
 * does not take a slot: it becomes the rule in play, replacing the last one,
 * and another card is flipped. Two change the turn: Seer's Choice draws two
 * cards per empty slot for the player to choose from (`offer`), and Forced
 * March lets a player pay to resolve a second card (`resolved` counts them).
 */

export const LENGTHS = { short: 9, medium: 13, long: 16 } as const;
export type Length = keyof typeof LENGTHS;

/** Tier numerals, easiest first. */
export const TIER = ["I", "II", "III"] as const;

export const DEFAULT_SLOTS = 4;
export const MIN_SLOTS = 2;
export const MAX_SLOTS = 8;

export const DIFFICULTIES: Difficulty[] = ["easy", "normal", "hard", "impossible"];

/**
 * How many fight cards (Combat costs) go into a game's deck, whichever
 * difficulties are chosen: they are dealt evenly from the chosen
 * difficulties, so choosing more of them mixes the fights without adding
 * more. A playtest dial. Creature banks have no difficulty and always play.
 */
export const COMBAT_CARDS = 30;

export interface Settings {
  /** Player names, in turn order. 2–6 players. */
  players: string[];
  /** The baseline number of cards on the Table. */
  slots: number;
  length: Length;
  /** Shuffle the meta-rule augmentation cards into the deck. */
  augmentations: boolean;
  /** The fight difficulties to play with. Fight cards of other
   * difficulties are left out. */
  difficulties: Difficulty[];
  /** Every shuffle comes from this seed. */
  seed: string;
}

export interface TableCard {
  id: string;
  /** Treasure piled up on the card: units of the card's treasure. */
  pile: number;
}

/** One card a player resolved. */
export interface Pick {
  round: number;
  cardId: string;
  /** The tier resolved, or null if the player failed or paid nothing. */
  tier: number | null;
  /** The treasure taken with it. */
  treasure: number;
  kind: TreasureKind;
  /** The rule in play doubled this tier's reward. */
  doubled: boolean;
}

export interface Player {
  name: string;
  /** Treasure taken over the game, by kind. */
  treasure: Partial<Record<TreasureKind, number>>;
  picks: Pick[];
}

export interface LogEntry {
  round: number;
  text: string;
}

export interface GameState {
  v: 1;
  settings: Settings;
  /** Draw pile, top card first: card ids and "rule:" ids. */
  deck: string[];
  discard: string[];
  /** How often the deck has been shuffled, so each shuffle has its own seed. */
  shuffles: number;
  /** The Table's slots. An empty slot (null) is a card taken this turn,
   * which the next player fills. */
  table: (TableCard | null)[];
  /** Two cards drawn for an empty slot under Seer's Choice: the player
   * whose turn it is places one and discards the other. */
  offer?: string[];
  /** Cards the player whose turn it is has resolved so far. */
  resolved?: number;
  /** The end-of-game score table as the players filled it in (scoring.ts). */
  scores?: Partial<Record<string, (number | null)[]>>;
  /** The meta-rule augmentation in play, if any. */
  rule: string | null;
  /** 1-based. */
  round: number;
  /** Index of the player to pick. */
  turn: number;
  players: Player[];
  log: LogEntry[];
  over: boolean;
}

/* --------------------------------------------------------------- lookups */

export function cardOf(id: string): Card {
  const c = cardById(id);
  if (!c) throw new Error(`Unknown card ${id}`);
  return c;
}

export function ruleOf(state: GameState): Augmentation | null {
  return state.rule ? (augmentation(state.rule) ?? null) : null;
}

export function rounds(state: GameState): number {
  return LENGTHS[state.settings.length];
}

/** The cards on the Table, without the empty slots. */
export function tableCards(state: GameState): TableCard[] {
  return state.table.filter((t): t is TableCard => t !== null);
}

/** How many cards a player may resolve this turn: 1, or 2 under Forced March. */
export function allowance(state: GameState): number {
  return ruleOf(state)?.effect.kind === "extraCard" ? 2 : 1;
}

/** The player whose turn it is has resolved a card and may resolve another
 * (Forced March), or end the turn. */
export function midTurn(state: GameState): boolean {
  return !state.over && (state.resolved ?? 0) > 0;
}

/** How many cards the Table holds now: the baseline, changed by the rule in play. */
export function slotCount(state: GameState): number {
  const e = ruleOf(state)?.effect;
  const n = state.settings.slots + (e?.kind === "slots" ? e.n : 0);
  return Math.max(1, n);
}

/** How much treasure a card gains each time its rate comes round: 2 when
 * the rule in play doubles its kind of treasure. */
function gain(state: GameState, c: Card): number {
  const e = ruleOf(state)?.effect;
  if (e?.kind !== "treasure") return 1;
  const r = c.treasure.reward;
  const hit = e.of === "cards" ? c.treasure.per === "round" : r.kind === "resource" && r.res === e.of;
  return hit ? 2 : 1;
}

/** The tier whose reward the rule in play doubles on this card, if any. */
export function doubledTier(state: GameState, c: Card): number | undefined {
  const e = ruleOf(state)?.effect;
  return e?.kind === "tier" && c.tiers.length === 3 ? e.tier : undefined;
}

/** The card as the rule in play makes it: Attack or Power costs moved by 1. */
export function asPlayed(state: GameState, c: Card): Card {
  const e = ruleOf(state)?.effect;
  if (e?.kind !== "strength") return c;
  const move = (cost: Cost): Cost =>
    cost.kind === e.cost ? { ...cost, power: Math.max(1, cost.power + e.n) } : cost;
  if (!c.tiers.some((t) => t.cost.kind === e.cost)) return c;
  return { ...c, tiers: c.tiers.map((t) => ({ ...t, cost: move(t.cost) })) };
}

/* ---------------------------------------------------------------- setup */

/** A fight card's difficulty, or null for any other card. */
export function difficultyOf(c: Card): Difficulty | null {
  const cost = c.tiers[0].cost;
  return cost.kind === "combat" ? cost.difficulty : null;
}

/** How many fight cards a game with these difficulties gets. */
export function combatCount(difficulties: Difficulty[]): number {
  const available = CARDS.filter((c) => difficulties.includes(difficultyOf(c)!)).length;
  return Math.min(COMBAT_CARDS, available);
}

/**
 * The fight cards for a game: COMBAT_CARDS of them, dealt in turn from each
 * chosen difficulty (in a shuffled order), so the difficulties share them
 * evenly. A difficulty that runs out leaves the rest to the others.
 */
function dealFights(settings: Settings): Card[] {
  const rng = rngFor(settings.seed, "fights");
  const chosen = shuffle(rng, DIFFICULTIES.filter((d) => settings.difficulties.includes(d)));
  const pools = chosen.map((d) => shuffle(rng, CARDS.filter((c) => difficultyOf(c) === d)));
  const fights: Card[] = [];
  for (let i = 0; fights.length < COMBAT_CARDS && pools.some((p) => i < p.length); i++) {
    for (const p of pools) if (i < p.length && fights.length < COMBAT_CARDS) fights.push(p[i]);
  }
  return fights;
}

/** The deck for these settings: every card's copies (fight cards only of
 * the chosen difficulties, see dealFights), plus the rules. */
export function buildDeck(settings: Settings): string[] {
  const picked = [...CARDS.filter((c) => difficultyOf(c) === null), ...dealFights(settings)];
  const cards = picked.flatMap((c) => Array.from({ length: Math.max(1, c.copies) }, () => c.id));
  const rules = settings.augmentations ? AUGMENTATIONS.map((a) => a.id) : [];
  return [...cards, ...rules];
}

export function newGame(settings: Settings): GameState {
  const players = settings.players.map((name, i) => ({
    name: name.trim() || `Player ${i + 1}`,
    treasure: {},
    picks: [],
  }));
  const state: GameState = {
    v: 1,
    settings: { ...settings, players: players.map((p) => p.name) },
    deck: shuffle(rngFor(settings.seed, "deck", 0), buildDeck(settings)),
    discard: [],
    shuffles: 0,
    table: [],
    rule: null,
    round: 1,
    turn: 0,
    players,
    log: [],
    over: false,
  };
  fill(state, false);
  state.log.unshift({ round: 1, text: `The adventure begins. ${players[0].name} picks first.` });
  return state;
}

/* ------------------------------------------------------------- the deck */

/** The top card of the deck; the discard pile is shuffled in when it runs out. */
function draw(state: GameState): string | null {
  if (state.deck.length === 0) {
    if (state.discard.length === 0) return null;
    state.shuffles += 1;
    state.deck = shuffle(rngFor(state.settings.seed, "deck", state.shuffles), state.discard);
    state.discard = [];
    state.log.unshift({ round: state.round, text: "The discard pile is shuffled into a new deck." });
  }
  return state.deck.shift() ?? null;
}

/** The top card of the deck that is not a rule: a rule flipped on the way
 * becomes the rule in play, replacing the last one. */
function drawCard(state: GameState): string | null {
  let guard = state.deck.length + state.discard.length + 1;
  while (guard-- > 0) {
    const id = draw(state);
    if (id === null) return null;
    if (!isAugmentation(id)) return id;
    if (state.rule) state.discard.push(state.rule);
    state.rule = id;
    state.log.unshift({ round: state.round, text: `New rule in play: ${augmentation(id)?.name ?? id}.` });
  }
  return null;
}

/** Puts a card in the first empty slot, or a new one at the end. */
function place(state: GameState, id: string) {
  const slot = { id, pile: 0 };
  const gap = state.table.indexOf(null);
  if (gap >= 0) state.table[gap] = slot;
  else state.table.push(slot);
}

/**
 * The player whose turn it is fills the Table: one card per empty slot, and
 * new slots when a rule made the Table bigger. A Table over its size (a
 * rule took slots away) drops its empty slots instead, so it shrinks as cards
 * are taken. Under Seer's Choice (`choose`, not at setup) the player draws
 * two cards per slot and stops to pick one (see `choose`).
 */
function fill(state: GameState, choose = true) {
  let guard = state.deck.length + state.discard.length + 1;
  while (tableCards(state).length < slotCount(state) && guard-- > 0) {
    if (choose && ruleOf(state)?.effect.kind === "chooseCard") {
      const first = drawCard(state);
      const second = first === null ? null : drawCard(state);
      if (first === null) break;
      if (second === null) {
        place(state, first);
        continue;
      }
      state.offer = [first, second];
      return;
    }
    const id = drawCard(state);
    if (id === null) break;
    place(state, id);
  }
  state.table = state.table.filter((t) => t !== null);
}

/* -------------------------------------------------------------- actions */

/**
 * Under Seer's Choice: the player whose turn it is places `id`, one of the
 * two cards offered, and discards the other. Then the Table goes on filling.
 */
export function choose(prev: GameState, id: string): GameState {
  if (!prev.offer?.includes(id)) return prev;
  const state: GameState = structuredClone(prev);
  const rest = [...prev.offer];
  rest.splice(rest.indexOf(id), 1);
  const other = rest[0];
  state.offer = undefined;
  place(state, id);
  state.discard.push(other);
  const player = state.players[state.turn];
  state.log.unshift({
    round: state.round,
    text: `${player.name} placed ${cardOf(id).name} and discarded ${cardOf(other).name}.`,
  });
  fill(state);
  return state;
}

/**
 * The player whose turn it is resolved the card at `index` of the Table:
 * they paid (or fought for) `tier`, or `null` if they failed or paid
 * nothing. They take the card's treasure either way, and its slot stays
 * empty for the next player. The turn ends, unless the rule in play lets
 * them resolve another card (Forced March): then it ends with `endTurn`.
 */
export function resolve(prev: GameState, index: number, tier: number | null): GameState {
  if (prev.over || prev.offer) return prev;
  const taken = prev.table[index];
  if (!taken) throw new Error(`No card at ${index}`);
  const state: GameState = structuredClone(prev);
  const c = cardOf(taken.id);
  const player = state.players[state.turn];
  const kind = treasureKind(c.treasure);

  // The player takes the pile and the card.
  if (taken.pile > 0) player.treasure[kind] = (player.treasure[kind] ?? 0) + taken.pile;
  const doubled = tier !== null && doubledTier(state, c) === tier;
  player.picks.push({ round: state.round, cardId: c.id, tier, treasure: taken.pile, kind, doubled });
  state.table[index] = null;
  state.discard.push(c.id);
  state.resolved = (state.resolved ?? 0) + 1;
  state.log.unshift({
    round: state.round,
    text:
      tier === null
        ? `${player.name} failed ${c.name}.`
        : `${player.name} resolved ${c.name}${c.tiers.length > 1 ? `, tier ${TIER[tier]}` : ""}${doubled ? ", reward doubled" : ""}.`,
  });

  if (state.resolved < allowance(state) && tableCards(state).length > 0) return state;
  passTurn(state);
  return state;
}

/** The player whose turn it is ends it, after resolving at least one card. */
export function endTurn(prev: GameState): GameState {
  if (!midTurn(prev) || prev.offer) return prev;
  const state: GameState = structuredClone(prev);
  passTurn(state);
  return state;
}

/**
 * Every card on the Table gains its per-turn treasure; the next player (and,
 * after the last one, the next round) begins by filling the Table.
 */
function passTurn(state: GameState) {
  for (const t of tableCards(state)) {
    const c = cardOf(t.id);
    if (c.treasure.per === "turn") t.pile += gain(state, c);
  }
  state.resolved = 0;
  state.turn += 1;
  if (state.turn >= state.players.length) endRound(state);
  if (state.over) return;
  const empty = state.table.length - tableCards(state).length;
  if (empty > 0 || tableCards(state).length < slotCount(state)) {
    state.log.unshift({ round: state.round, text: `${state.players[state.turn].name} fills the Table.` });
  }
  fill(state);
}

function endRound(state: GameState) {
  for (const t of tableCards(state)) {
    const c = cardOf(t.id);
    if (c.treasure.per === "round") t.pile += gain(state, c);
  }
  state.turn = 0;
  if (state.round >= rounds(state)) {
    state.over = true;
    state.log.unshift({ round: state.round, text: "The adventure is over." });
    return;
  }
  state.round += 1;
  state.log.unshift({ round: state.round, text: `Round ${state.round} begins.` });
}

/* ---------------------------------------------------------------- saves */

export const SAVE_KEY = "grail.game.v1";

/** A saved game, if it is one this version can read. */
export function parseSave(json: string | null): GameState | null {
  if (!json) return null;
  try {
    const s = JSON.parse(json) as GameState;
    if (s?.v !== 1 || !Array.isArray(s.table) || !Array.isArray(s.players)) return null;
    // A card removed from the deck since the save would break the Table.
    const ids = [...s.table.flatMap((t) => (t ? [t.id] : [])), ...(s.offer ?? []), ...s.deck, ...s.discard];
    if (ids.some((id) => !isAugmentation(id) && !cardById(id))) {
      return null;
    }
    return s;
  } catch {
    return null;
  }
}
