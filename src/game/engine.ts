import { AUGMENTATIONS, augmentation, isAugmentation, type Augmentation } from "@/cards/augmentations";
import { CARDS, card as cardById } from "@/cards/catalogue";
import { treasureKind, type TreasureKind } from "@/cards/text";
import type { Card, Cost } from "@/cards/types";
import { rngFor, shuffle } from "@/lib/rng";

/**
 * The GRAIL game: a pure state machine. Every action takes a state and
 * returns a new one, so the app can save it, undo it and test it.
 *
 * A turn: the player picks a card from the Table, takes the treasure piled on
 * it and resolves it. The card is discarded, every card left on the Table
 * gains its per-turn treasure, and a new card is flipped into the gap. After
 * the last player of a round, every card gains its per-round treasure.
 *
 * Meta-rule augmentations (MRAs) are shuffled into the deck. A flipped MRA
 * does not take a slot: it becomes the rule in play, replacing the last one,
 * and another card is flipped.
 */

export const LENGTHS = { short: 9, medium: 13, long: 16 } as const;
export type Length = keyof typeof LENGTHS;

/** Tier numerals, easiest first. */
export const TIER = ["I", "II", "III"] as const;

export const DEFAULT_SLOTS = 4;
export const MIN_SLOTS = 2;
export const MAX_SLOTS = 8;

export interface Settings {
  /** Player names, in turn order. 2–6 players. */
  players: string[];
  /** The baseline number of cards on the Table. */
  slots: number;
  length: Length;
  /** Shuffle the meta-rule augmentation cards into the deck. */
  augmentations: boolean;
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
  table: TableCard[];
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

/** How many cards the Table holds now: the baseline, changed by the rule in play. */
export function slotCount(state: GameState): number {
  const e = ruleOf(state)?.effect;
  const n = state.settings.slots + (e?.kind === "slots" ? e.n : 0);
  return Math.max(1, n);
}

/** How much treasure a card gains each time its rate comes round. */
function gain(state: GameState, per: "turn" | "round"): number {
  const e = ruleOf(state)?.effect;
  return e?.kind === "treasure" && e.per === per ? 2 : 1;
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

/** The deck for these settings: every card's copies, plus the rules. */
export function buildDeck(settings: Settings): string[] {
  const cards = CARDS.flatMap((c) => Array.from({ length: Math.max(1, c.copies) }, () => c.id));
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
  refill(state);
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

/**
 * Flips cards until the Table is full. A new card goes into the gap at
 * `at`, so the other cards stay where they are. An MRA becomes the rule in
 * play and does not fill a slot. A Table over its size (a rule took slots
 * away) shrinks as cards are taken.
 */
function refill(state: GameState, at?: number) {
  let guard = state.deck.length + state.discard.length + 1;
  while (state.table.length < slotCount(state) && guard-- > 0) {
    const id = draw(state);
    if (id === null) return;
    if (isAugmentation(id)) {
      if (state.rule) state.discard.push(state.rule);
      state.rule = id;
      state.log.unshift({ round: state.round, text: `New rule in play: ${augmentation(id)?.name ?? id}.` });
      continue;
    }
    const slot = { id, pile: 0 };
    if (at !== undefined && at <= state.table.length) {
      state.table.splice(at, 0, slot);
      at = undefined;
    } else {
      state.table.push(slot);
    }
  }
}

/* -------------------------------------------------------------- actions */

/**
 * The player whose turn it is resolved the card at `index` of the Table:
 * they paid (or fought for) `tier`, or `null` if they failed or paid
 * nothing. They take the card's treasure either way.
 */
export function resolve(prev: GameState, index: number, tier: number | null): GameState {
  if (prev.over) return prev;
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
  state.table.splice(index, 1);
  state.discard.push(c.id);
  state.log.unshift({
    round: state.round,
    text:
      tier === null
        ? `${player.name} failed ${c.name}.`
        : `${player.name} resolved ${c.name}${c.tiers.length > 1 ? `, tier ${TIER[tier]}` : ""}${doubled ? ", reward doubled" : ""}.`,
  });

  // Every card left behind gains its per-turn treasure; then the gap is filled.
  const perTurn = gain(state, "turn");
  for (const t of state.table) if (cardOf(t.id).treasure.per === "turn") t.pile += perTurn;
  refill(state, index);

  // Next player; after the last one, the round ends.
  state.turn += 1;
  if (state.turn >= state.players.length) endRound(state);
  return state;
}

function endRound(state: GameState) {
  const perRound = gain(state, "round");
  for (const t of state.table) if (cardOf(t.id).treasure.per === "round") t.pile += perRound;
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
    if ([...s.table.map((t) => t.id), ...s.deck, ...s.discard].some((id) => !isAugmentation(id) && !cardById(id))) {
      return null;
    }
    return s;
  } catch {
    return null;
  }
}
