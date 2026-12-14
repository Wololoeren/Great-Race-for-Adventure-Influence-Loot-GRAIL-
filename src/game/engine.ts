import {
  AUGMENTATIONS,
  augmentation,
  isAugmentation,
  type Augmentation,
  type AugmentationEffect,
  type TreasureOf,
} from "@/cards/augmentations";
import { CARDS, card as cardById } from "@/cards/catalogue";
import { isChoice, rowName, treasureKind, type TreasureKind } from "@/cards/text";
import type { Card, Cost, Difficulty, Mode, Resource, Reward, UnitTier } from "@/cards/types";
import { rngFor, shuffle } from "@/lib/rng";
import type { Faction } from "./alliance";
import type { FinalKind } from "./finals";
import type { GoldenId } from "./golden";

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
 * Meta-rule augmentations (MRAs) have their own deck. At the start of every
 * round the rules in play are discarded and `settings.rules` new ones are
 * drawn (1 to 4, or none); their effects add up. Winds of Change discards
 * the whole Table when its round ends. Shared Spoils (and the Clash setting
 * Improved fairness) keeps every card on the Table until the round ends:
 * each player may resolve each card once (`standing`). Two change the turn:
 * Seer's Choice draws two cards per empty slot for the player to choose from
 * (`offer`), and Forced March lets a player pay to resolve a second card
 * (`resolved` counts them).
 */

export const LENGTHS = { short: 10, medium: 13, long: 16 } as const;
export type Length = keyof typeof LENGTHS;

/** Tier numerals, easiest first. */
export const TIER = ["I", "II", "III"] as const;

export const DEFAULT_SLOTS = 4;
export const MIN_SLOTS = 2;
export const MAX_SLOTS = 10;
/** Clash: the Table's size in the first turn of the game; it grows by one
 * card each turn of the first round, up to its full size. */
export const RAMP_START = 3;

export const DIFFICULTIES: Difficulty[] = ["easy", "normal", "hard", "impossible"];

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

/** Meta-rule augmentations in play at once, at most. */
export const MAX_RULES = 4;

/**
 * How many fight cards (Combat costs) go into a game's deck, whichever
 * difficulties are chosen: they are dealt evenly from the chosen
 * difficulties, so choosing more of them mixes the fights without adding
 * more. A playtest dial. Creature banks have no difficulty and always play.
 */
export const COMBAT_CARDS = 30;

export interface Settings {
  /** Clash (every Hero for themselves) or Coop (the party against the
   * neutrals, coop.ts). Saves from before modes are Clash. */
  mode?: Mode;
  /** Player names, in turn order. 2 to MAX_PLAYERS players. */
  players: string[];
  /** The baseline number of cards on the Table. */
  slots: number;
  length: Length;
  /** How many meta-rule augmentations are in play each round: 0 (none) to
   * MAX_RULES. */
  rules: number;
  /** The fight difficulties to play with. Fight cards of other
   * difficulties are left out. */
  difficulties: Difficulty[];
  /** Every shuffle comes from this seed. */
  seed: string;
  /** Clash: the steal cards are shuffled in (off unless chosen). */
  steal?: boolean;
  /** Clash: Improved fairness. Cards stay on the Table until the round
   * ends, and each player may resolve each card once (see `standing`). */
  fair?: boolean;
  /** Coop: the golden cards beside the Table (golden.ts). Saves from
   * before the choice have the Altar of Renown. */
  golden?: GoldenId[];
  /** Coop: the factions of the Faction Alliance, the final battle, in the
   * order drawn (alliance.ts); without them the final battle is the
   * Neutral Horde. */
  alliance?: Faction[];
  /** Coop: the final battle (finals.ts). Saves from before have none: the
   * Faction Alliance if it has factions, or the Neutral Horde. */
  final?: FinalKind;
  /** Coop: the Warlords' Muster's armies, in the order drawn. */
  warlords?: string[];
}

export interface TableCard {
  id: string;
  /** Treasure piled up on the card: units of the card's treasure. */
  pile: number;
  /** Treasure of other kinds carried over from cards this one replaced
   * (the Maelstrom, Winds of Change): it waits here, not growing. */
  carried?: Partial<Record<TreasureKind, number>>;
  /** While cards stay the round (`standing`): the players who resolved
   * this card this round, by index. */
  took?: number[];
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
  /** Treasure of other kinds taken with it, carried over from replaced cards. */
  carried?: Partial<Record<TreasureKind, number>>;
  /** A rule in play doubled this tier's reward. */
  doubled: boolean;
  /** The resources whose rewards a rule in play doubled (see `pickReward`). */
  rich?: Resource[];
  /** A rule in play halved this tier's reward. */
  half?: boolean;
  /** Stack tokens a rule in play added to this tier's reward. */
  stack?: number;
  /** A steal card: the players stolen from, by index. */
  targets?: number[];
}

/** What other players stole from a player: a resource, or an income step. */
export type Loss = Resource | `income-${Resource}`;

export interface Player {
  name: string;
  /** Treasure taken over the game, by kind. */
  treasure: Partial<Record<TreasureKind, number>>;
  picks: Pick[];
  /** Coop: victory points from golden cards: the Altar of Renown and the
   * Trial of Legends. */
  renown?: number;
  /** Coop: how often the player used each of the other golden cards. */
  golden?: Partial<Record<GoldenId, number>>;
  /** Coop: the golden cards with a reward per tier, used at each tier. */
  goldenTiers?: Partial<Record<GoldenId, number[]>>;
  /** Clash: what steal cards took from this player. */
  lost?: Partial<Record<Loss, number>>;
}

export interface LogEntry {
  round: number;
  text: string;
  /** The cards and rules the text names, by id, in the order it names
   * them, so the log can show them. */
  cards?: string[];
}

export interface GameState {
  v: 1;
  settings: Settings;
  /** Draw pile, top card first. */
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
  /** Winds of Change: the treasure of the cards replaced, by Table slot,
   * waiting for the new cards that fill those slots. */
  carry?: Record<number, TableCard>;
  /** Cards the player whose turn it is has resolved so far. */
  resolved?: number;
  /** Extra cards the player whose turn it is may pick this turn, earned
   * from rewards ("Pick another card from the Table"). */
  extra?: number;
  /** Coop: the Altar of Renown and the Neutral Horde (coop.ts). */
  coop?: CoopState;
  /** The winner of each Clash tournament battle, by battle (tournament.ts). */
  battles?: (number | null)[];
  /** The end-of-game score table as the players filled it in (scoring.ts). */
  scores?: Partial<Record<string, (number | null)[]>>;
  /** The meta-rule augmentations in play this round ("rule:" ids). */
  rules: string[];
  /** The rule deck, top first, and its discard pile. */
  ruleDeck: string[];
  ruleDiscard: string[];
  /** 1-based. */
  round: number;
  /** Index of the player to pick. */
  turn: number;
  /** Index of the player who picks first this round: the next player
   * along each round, so the start goes round the table. */
  first: number;
  players: Player[];
  log: LogEntry[];
  over: boolean;
}

export interface CoopState {
  /** Victory points bought at the Altar of Renown, by what was paid. */
  bought: Record<Resource, number>;
  /** The other golden cards' uses, by card and by what was paid. */
  used?: Partial<Record<GoldenId, Record<Resource, number>>>;
  /** The strength golden cards' wins, by card and by tier. */
  tests?: Partial<Record<GoldenId, number[]>>;
  /** The Neutral Horde's stack, top first, once the party has fought it. */
  stack?: UnitTier[];
  /** Cards drawn from the top of the stack for the battle being fought. */
  drawn?: number;
  /** Battles fought against the Horde, so each reshuffle has its own seed. */
  fights: number;
  /** The Faction Alliance armies the party has beaten, in order. */
  beaten?: Faction[];
  /** The Titans' Gauntlet's fights won. */
  gauntlet?: number;
  /** The Warlords' Muster's armies beaten, in order. */
  warlords?: string[];
  /** Saves from before: the factions beaten, by index in the Alliance. */
  allied?: number[];
  /** The party won the final battle. */
  won?: boolean;
  /** The player whose turn it is used a golden card (once a turn). */
  usedThisTurn?: boolean;
  /** The Trial of Legends' wins, by tier: each makes that tier's fight a
   * step harder. */
  legend?: number[];
}

/* --------------------------------------------------------------- lookups */

export function modeOf(state: GameState): Mode {
  return state.settings.mode ?? "clash";
}

export function cardOf(id: string): Card {
  const c = cardById(id);
  if (!c) throw new Error(`Unknown card ${id}`);
  return c;
}

/** The rules in play this round. */
export function rulesOf(state: GameState): Augmentation[] {
  return state.rules.flatMap((id) => augmentation(id) ?? []);
}

function effects(state: GameState): AugmentationEffect[] {
  return rulesOf(state).map((a) => a.effect);
}

export function rounds(state: GameState): number {
  return LENGTHS[state.settings.length];
}

/** The cards on the Table, without the empty slots. */
export function tableCards(state: GameState): TableCard[] {
  return state.table.filter((t): t is TableCard => t !== null);
}

/** Cards stay on the Table until the round ends, and each player may
 * resolve each card once: Improved fairness (Clash), or Shared Spoils in
 * play. Treasure is not taken off a card, so every player who resolves it
 * takes the whole pile; piles grow only when the round ends. */
export function standing(state: GameState): boolean {
  return (!!state.settings.fair && modeOf(state) === "clash") || effects(state).some((e) => e.kind === "standing");
}

/** The player whose turn it is may pick this card: it is there, and they
 * have not resolved it this round. */
export function canTake(state: GameState, t: TableCard | null): t is TableCard {
  return t !== null && !t.took?.includes(state.turn);
}

/** The cards on the Table the player whose turn it is may still pick. */
export function takeable(state: GameState): TableCard[] {
  return tableCards(state).filter((t) => canTake(state, t));
}

/** How many cards a player may resolve this turn: 1, or 2 under Forced
 * March, and one more for every "Pick another card" reward this turn. */
export function allowance(state: GameState): number {
  return (effects(state).some((e) => e.kind === "extraCard") ? 2 : 1) + (state.extra ?? 0);
}

/** Free picks the player whose turn it is has left, earned from rewards
 * (Forced March picks are paid for). */
export function freePicks(state: GameState): number {
  return Math.max(0, Math.min(state.extra ?? 0, allowance(state) - (state.resolved ?? 0)));
}

/** The player whose turn it is has resolved a card and may resolve another
 * (Forced March), use a golden card (Coop), or end the turn. */
export function midTurn(state: GameState): boolean {
  return !state.over && (state.resolved ?? 0) > 0;
}

/** The player whose turn it is may still pick a card from the Table (or
 * fight the final battle). */
export function picksLeft(state: GameState): boolean {
  return !state.over && (state.resolved ?? 0) < allowance(state);
}

/** Coop: the Trial of Legends joins the golden cards once the party has
 * failed this many Victory point cards. */
export const LEGEND_FAILS = 3;

/** Coop: the Victory point cards the party has failed so far. */
export function failedVpCards(state: GameState): number {
  let n = 0;
  for (const p of state.players) {
    for (const k of p.picks) if (k.tier === null && cardById(k.cardId)?.family === "victory") n += 1;
  }
  return n;
}

/** Coop: the Trial of Legends is beside the Table. */
export function legendInPlay(state: GameState): boolean {
  return modeOf(state) === "coop" && failedVpCards(state) >= LEGEND_FAILS;
}

/** Coop: there are golden cards to use, chosen at setup or the Trial of Legends. */
export function hasGolden(state: GameState): boolean {
  return (state.settings.golden ?? ["renown"]).length > 0 || legendInPlay(state);
}

/** Coop: the player whose turn it is has not used a golden card yet, and
 * there are golden cards to use. */
function goldenLeft(state: GameState): boolean {
  return !!state.coop && !state.coop.usedThisTurn && hasGolden(state);
}

/** How many players have taken their turn this round. */
export function playedThisRound(state: GameState): number {
  const seats = state.players.length;
  return (state.turn - state.first + seats) % seats;
}

/** Coop: the Table size the setup suggests, the players plus 2. */
export function coopSlots(players: number): number {
  return Math.min(MAX_SLOTS, players + 2);
}

/** How many cards the Table holds now: the baseline, changed by the rules
 * in play. In the first round of a Clash game it ramps up: RAMP_START cards
 * for the first player, one more for each player after. */
export function slotCount(state: GameState): number {
  const n = Math.max(
    1,
    effects(state).reduce((sum, e) => sum + (e.kind === "slots" ? e.n : 0), state.settings.slots),
  );
  // With cards staying the round, everybody sees the same Table: no ramp.
  if (modeOf(state) !== "clash" || state.round !== 1 || standing(state)) return n;
  return Math.min(n, RAMP_START + playedThisRound(state));
}

/** Whether a card's treasure is of the kind a rule names. */
function treasureOf(c: Card, of: TreasureOf): boolean {
  const r = c.treasure.reward;
  return of === "cards" ? r.kind !== "resource" : r.kind === "resource" && r.res === of;
}

/** How much treasure a card gains each time its rate comes round: 2 when
 * a rule in play doubles its kind of treasure. */
function gain(state: GameState, c: Card): number {
  return effects(state).some((e) => e.kind === "treasure" && treasureOf(c, e.of)) ? 2 : 1;
}

/** The tiers whose reward the rules in play double on this card. */
export function doubledTiers(state: GameState, c: Card): number[] {
  const out = new Set<number>();
  // Choices at one cost have no easier or harder tier to double.
  if (c.tiers.length === 3 && !isChoice(c)) {
    for (const e of effects(state)) if (e.kind === "tier") out.add(e.tier);
  }
  // A rule doubling every card of a cost doubles each of its tiers.
  c.tiers.forEach((t, i) => {
    if (effects(state).some((e) => e.kind === "costReward" && e.double && e.cost === t.cost.kind)) out.add(i);
  });
  return [...out].sort();
}

/** The tiers the rules in play close on this card: Trial by Fire closes
 * the easiest tier of every three-tier card. */
export function closedTiers(state: GameState, c: Card): number[] {
  if (c.tiers.length !== 3 || isChoice(c)) return [];
  return effects(state).some((e) => e.kind === "closeTier") ? [0] : [];
}

/** What the rules in play do to the reward of a tier with this cost: the
 * resources doubled, halved or not, and Stack tokens added. */
interface RewardMod {
  rich: Resource[];
  half: boolean;
  stack: number;
  /** The tier is doubled: a recruit gets a step cheaper (and is done once). */
  doubled?: boolean;
}

function rewardMod(state: GameState, cost: Cost): RewardMod {
  const all = effects(state);
  return {
    rich: richResources(state),
    half: all.some((e) => e.kind === "costReward" && !e.double && e.cost === cost.kind),
    stack: cost.kind === "combat" ? all.reduce((n, e) => n + (e.kind === "combatStack" ? e.n : 0), 0) : 0,
  };
}

/** A reward that recruits a unit at a price. */
type Priced = Extract<Reward, { kind: "recruit" | "neutral" | "unit" }>;

export const isPriced = (r: Reward): r is Priced => r.kind === "recruit" || r.kind === "neutral" || r.kind === "unit";

const PRICES = ["full", "half", "free"] as const;

/** A recruit reward with its price moved a step: cheaper (1: full to half,
 * half to free) or dearer (-1: free to half, half to full). Free stays
 * free and full stays full. Any other reward is left as it is. */
function reprice(r: Reward, by: 1 | -1): Reward {
  if (!isPriced(r)) return r;
  const i = Math.min(PRICES.length - 1, Math.max(0, PRICES.indexOf(r.price) + by));
  return { ...r, price: PRICES[i] };
}

/** Half an amount, rounded down, but at least 1. */
const halve = (n: number) => Math.max(1, Math.floor(n / 2));

/** A reward with its amounts halved (rounded down, at least 1), and a
 * recruit a step dearer. Other rewards without an amount, steals and
 * negative Morale stay as they are. */
function halved(r: Reward): Reward {
  switch (r.kind) {
    case "recruit":
    case "neutral":
    case "unit":
      return reprice(r, -1);
    case "resource":
    case "exp":
    case "vp":
    case "draw":
    case "recall":
    case "stack":
      return { ...r, n: halve(r.n) };
    case "morale":
      return r.positive ? { ...r, n: halve(r.n) } : r;
    case "search":
      return { ...r, times: halve(r.times) };
    case "dice":
      return { ...r, n: halve(r.n), keep: halve(r.keep) };
    case "empowered":
      return { ...r, n: halve(r.n ?? 1) };
    case "statistic":
      return { ...r, n: 1 };
    case "permanentLimit":
      return { ...r, n: 1 };
    case "mine":
      return { ...r, steps: 1 };
    default:
      return r;
  }
}

/** A tier's reward as the rules make it: halved, a doubled tier's
 * recruits a step cheaper, resources doubled, then Stack tokens added. */
function playReward(reward: Reward[], mod: RewardMod): Reward[] {
  const out = (mod.half ? reward.map(halved) : reward)
    .map((r) => (mod.doubled ? reprice(r, 1) : r))
    .map((r) => (r.kind === "resource" && mod.rich.includes(r.res) ? { ...r, n: r.n * 2 } : r));
  return mod.stack > 0 ? [...out, { kind: "stack", tier: "any", n: mod.stack }] : out;
}

/** How much the rules in play move every cost of a strength. */
export function strengthShift(state: GameState, cost: "attack" | "defense" | "power"): number {
  return effects(state).reduce((sum, e) => sum + (e.kind === "strength" && e.cost === cost ? e.n : 0), 0);
}

/** The resources whose rewards the rules in play double. */
function richResources(state: GameState): Resource[] {
  return effects(state).flatMap((e) => (e.kind === "reward" ? [e.res] : []));
}

/** What a resolved card gave, as the rules in play then made it (halved,
 * resources doubled, Stack tokens added). A doubled tier (`pick.doubled`)
 * gives all of it twice, but its recruits once, a step cheaper. */
export function pickReward(pick: Pick): Reward[] {
  if (pick.tier === null) return [];
  return playReward(cardOf(pick.cardId).tiers[pick.tier].reward, {
    rich: pick.rich ?? [],
    half: !!pick.half,
    stack: pick.stack ?? 0,
    doubled: pick.doubled,
  });
}

/** The card as the rules in play make it: Attack or Power costs moved, and
 * rewards halved, doubled by resource or given Stack tokens. */
export function asPlayed(state: GameState, c: Card): Card {
  const move = (cost: Cost): Cost =>
    (cost.kind === "attack" || cost.kind === "power") && strengthShift(state, cost.kind) !== 0
      ? { ...cost, power: Math.max(1, cost.power + strengthShift(state, cost.kind)) }
      : cost;
  const doubled = doubledTiers(state, c);
  const tiers = c.tiers.map((t, i) => ({
    cost: move(t.cost),
    reward: playReward(t.reward, { ...rewardMod(state, t.cost), doubled: doubled.includes(i) }),
  }));
  const same = tiers.every(
    (t, i) => t.cost === c.tiers[i].cost && JSON.stringify(t.reward) === JSON.stringify(c.tiers[i].reward),
  );
  return same ? c : { ...c, tiers: c.tiers.map((t, i) => ({ ...t, ...tiers[i] })) };
}

/** What the rules in play change on a card, for the card to show: each
 * tier's cost moved down (-1), up (1) or not (0), each tier's resource
 * reward doubled, and its treasure piling up faster. */
export interface CardMods {
  cost: number[];
  rich: boolean[];
  /** Each tier's reward halved. */
  half: boolean[];
  /** Each tier's reward given Stack tokens. */
  bonus: boolean[];
  /** Each tier closed. */
  closed: boolean[];
  treasure: boolean;
}

export function cardMods(state: GameState, c: Card): CardMods {
  const played = asPlayed(state, c);
  const rich = richResources(state);
  const closed = closedTiers(state, c);
  const doubled = doubledTiers(state, c);
  const power = (cost: Cost) => (cost.kind === "attack" || cost.kind === "power" ? cost.power : 0);
  return {
    cost: c.tiers.map((t, i) => Math.sign(power(played.tiers[i].cost) - power(t.cost))),
    // A doubled tier's recruit is cheaper: it shimmers like a doubled resource.
    rich: c.tiers.map(
      (t, i) =>
        t.reward.some((r) => r.kind === "resource" && rich.includes(r.res)) ||
        (doubled.includes(i) && t.reward.some((r) => isPriced(r) && r.price !== "free")),
    ),
    half: c.tiers.map((t) => rewardMod(state, t.cost).half),
    bonus: c.tiers.map((t) => rewardMod(state, t.cost).stack > 0),
    closed: c.tiers.map((_, i) => closed.includes(i)),
    treasure: gain(state, c) > 1,
  };
}

/** The Table slots a rule in play added: past the baseline size. */
export function extraSlot(state: GameState, index: number): boolean {
  return slotCount(state) > state.settings.slots && index >= state.settings.slots;
}

/* ---------------------------------------------------------------- setup */

/** A fight card's difficulty, or null for any other card. */
export function difficultyOf(c: Card): Difficulty | null {
  const cost = c.tiers[0].cost;
  return cost.kind === "combat" ? cost.difficulty : null;
}

/** The cards a game draws from: its mode's cards, and the steal cards only
 * in Clash when the players chose them. */
export function inGame(c: Card, settings: { mode?: Mode; steal?: boolean }): boolean {
  const mode = settings.mode ?? "clash";
  if (!c.modes.includes(mode)) return false;
  return c.family !== "steal" || (mode === "clash" && !!settings.steal);
}

/** Every steal card, whether or not a game uses them. */
export const STEAL_CARDS = CARDS.filter((c) => c.family === "steal");

/** Coop's own Victory point fights: not one of the COMBAT_CARDS dealt, but
 * every one at a chosen difficulty on top of them. */
export const isCoopFight = (c: Card): boolean => !c.modes.includes("clash") && difficultyOf(c) !== null;

/** How many fight cards a game with these difficulties gets (not counting
 * Coop's Victory point fights). */
export function combatCount(difficulties: Difficulty[]): number {
  const available = CARDS.filter(
    (c) => c.family !== "steal" && !isCoopFight(c) && difficulties.includes(difficultyOf(c)!),
  ).length;
  return Math.min(COMBAT_CARDS, available);
}

/** Coop's Victory point fights at the chosen difficulties. */
export function coopFights(settings: { mode?: Mode; difficulties: Difficulty[] }): Card[] {
  if ((settings.mode ?? "clash") !== "coop") return [];
  return CARDS.filter((c) => isCoopFight(c) && settings.difficulties.includes(difficultyOf(c)!));
}

/**
 * The fight cards for a game: COMBAT_CARDS of them, dealt in turn from each
 * chosen difficulty (in a shuffled order), so the difficulties share them
 * evenly. A difficulty that runs out leaves the rest to the others.
 */
function dealFights(settings: Settings): Card[] {
  const rng = rngFor(settings.seed, "fights");
  const chosen = shuffle(rng, DIFFICULTIES.filter((d) => settings.difficulties.includes(d)));
  const pools = chosen.map((d) =>
    shuffle(
      rng,
      CARDS.filter((c) => difficultyOf(c) === d && !isCoopFight(c) && inGame(c, settings)),
    ),
  );
  const fights: Card[] = [];
  for (let i = 0; fights.length < COMBAT_CARDS && pools.some((p) => i < p.length); i++) {
    for (const p of pools) if (i < p.length && fights.length < COMBAT_CARDS) fights.push(p[i]);
  }
  return fights;
}

/** The deck for these settings: every card's copies (fight cards only of
 * the chosen difficulties, see dealFights and coopFights). The rules have
 * their own deck. */
export function buildDeck(settings: Settings): string[] {
  const picked = [
    ...CARDS.filter((c) => difficultyOf(c) === null && inGame(c, settings)),
    ...dealFights(settings),
    ...coopFights(settings),
  ];
  return picked.flatMap((c) => Array.from({ length: Math.max(1, c.copies) }, () => c.id));
}

/** Coop: the party's goal to unlock the final battle: the rounds less 3,
 * times the players, halved (rounded up). */
export function coopGoal(length: Length, players: number): number {
  return Math.ceil(((LENGTHS[length] - 3) * players) / 2);
}

/** The Victory points on a card's middle tier. */
export function middleVp(id: string): number {
  return cardOf(id).tiers[1]?.reward.reduce((n, r) => n + (r.kind === "vp" ? r.n : 0), 0) ?? 0;
}

/** How many shuffles Coop tries for a deck that reaches the goal. */
export const COOP_RESHUFFLES = 500;

/**
 * The shuffled deck for a new game. Coop reshuffles until the cards sure to
 * be drawn (the rounds times the players) hold enough Victory points on
 * their middle tiers to reach the party's goal; if no shuffle does, the
 * one closest to it.
 */
export function startingDeck(settings: Settings): string[] {
  const cards = buildDeck(settings);
  let deck = shuffle(rngFor(settings.seed, "deck", 0), cards);
  if (settings.mode !== "coop") return deck;
  const sure = LENGTHS[settings.length] * settings.players.length;
  const goal = coopGoal(settings.length, settings.players.length);
  const vp = (d: string[]) => d.slice(0, sure).reduce((n, id) => n + middleVp(id), 0);
  let best = deck;
  for (let k = 1; vp(deck) < goal && k <= COOP_RESHUFFLES; k++) {
    deck = shuffle(rngFor(settings.seed, "deck vp", k), cards);
    if (vp(deck) > vp(best)) best = deck;
  }
  return vp(deck) >= goal ? deck : best;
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
    deck: startingDeck(settings),
    discard: [],
    shuffles: 0,
    table: [],
    rules: [],
    // Shared Spoils would change nothing with Improved fairness on.
    ruleDeck: shuffle(
      rngFor(settings.seed, "rules", 0),
      AUGMENTATIONS.filter((a) => !(settings.fair && a.effect.kind === "standing")).map((a) => a.id),
    ),
    ruleDiscard: [],
    round: 1,
    turn: 0,
    first: 0,
    players,
    log: [],
    over: false,
    ...(settings.mode === "coop" && { coop: { bought: { gold: 0, building: 0, valuable: 0 }, fights: 0 } }),
  };
  state.log.unshift({ round: 1, text: `The adventure begins. ${players[0].name} picks first.` });
  drawRules(state);
  fill(state, false);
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

/** The top card of the deck. */
function drawCard(state: GameState): string | null {
  return draw(state);
}

/** Two rules that would only cancel or blur each other: two Table sizes,
 * two moves of the same strength, two Stack token rules, doubling and
 * halving the same cards, or closing the tier Fortune's Favour doubles. */
function clash(a: AugmentationEffect, b: AugmentationEffect): boolean {
  if (a.kind === "slots" && b.kind === "slots") return true;
  if (a.kind === "combatStack" && b.kind === "combatStack") return true;
  // Doubling and halving the same cards; closing the tier a rule doubles.
  if (a.kind === "costReward" && b.kind === "costReward" && a.cost === b.cost) return true;
  const closes = (x: AugmentationEffect, y: AugmentationEffect) =>
    x.kind === "closeTier" && y.kind === "tier" && y.tier === 0;
  if (closes(a, b) || closes(b, a)) return true;
  return a.kind === "strength" && b.kind === "strength" && a.cost === b.cost;
}

/**
 * The start of a round: the rules in play are discarded and new ones drawn,
 * `settings.rules` of them. A rule that clashes with one already drawn goes
 * to the discard pile and another is drawn. The rule deck reshuffles its
 * discard pile when it runs out; the rules just discarded wait outside it, so
 * a rule is never in play two rounds running.
 */
function drawRules(state: GameState) {
  const old = state.rules;
  state.rules = [];
  const want = Math.min(state.settings.rules, MAX_RULES);
  let guard = AUGMENTATIONS.length * 2;
  while (state.rules.length < want && guard-- > 0) {
    if (state.ruleDeck.length === 0) {
      if (state.ruleDiscard.length === 0) break;
      state.ruleDeck = shuffle(rngFor(state.settings.seed, "rules", state.round, guard), state.ruleDiscard);
      state.ruleDiscard = [];
    }
    const id = state.ruleDeck.shift()!;
    const e = augmentation(id)?.effect;
    if (!e || rulesOf(state).some((r) => clash(r.effect, e))) state.ruleDiscard.push(id);
    else state.rules.push(id);
  }
  state.ruleDiscard.push(...old);
  if (state.rules.length === 0) return;
  const names = state.rules.map((id) => augmentation(id)!.name);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  state.log.unshift({
    round: state.round,
    text: `${names.length === 1 ? "Rule" : "Rules"} in play this round: ${list}.`,
    cards: [...state.rules],
  });
}

/** Puts a card in the first empty slot, or a new one at the end. */
/** The treasure on a Table card, kind by kind: its own pile first, then
 * what it carries over from the cards it replaced. */
export function treasureOn(t: TableCard): [TreasureKind, number][] {
  const out = new Map<TreasureKind, number>();
  if (t.pile > 0) out.set(treasureKind(cardOf(t.id).treasure), t.pile);
  for (const [kind, n] of Object.entries(t.carried ?? {}) as [TreasureKind, number][]) {
    if (n > 0) out.set(kind, (out.get(kind) ?? 0) + n);
  }
  return [...out];
}

/** A card replaced, not resolved or failed, leaves its treasure to the card
 * taking its slot: the same kind joins its pile, other kinds ride along. */
function carryOver(from: TableCard, to: TableCard) {
  const own = treasureKind(cardOf(to.id).treasure);
  for (const [kind, n] of treasureOn(from)) {
    if (kind === own) to.pile += n;
    else to.carried = { ...to.carried, [kind]: (to.carried?.[kind] ?? 0) + n };
  }
}

function place(state: GameState, id: string) {
  const slot: TableCard = { id, pile: 0 };
  let at = state.table.indexOf(null);
  if (at >= 0) state.table[at] = slot;
  else at = state.table.push(slot) - 1;
  const left = state.carry?.[at];
  if (left) {
    carryOver(left, slot);
    delete state.carry![at];
  }
}

/**
 * The cards at `indices` of the Table go to the discard pile, and new cards
 * from the top of the deck take their slots, with the treasure that was on
 * the old ones (the Maelstrom, coop.ts). All are discarded before any is drawn, so none
 * comes straight back. Returns the new cards, slot by slot.
 */
export function sweep(state: GameState, indices: number[]): (string | null)[] {
  const old = indices.map((i) => state.table[i]);
  for (const i of indices) {
    const t = state.table[i];
    if (!t) continue;
    state.discard.push(t.id);
    state.table[i] = null;
  }
  return indices.map((i, k) => {
    const id = drawCard(state);
    if (id !== null) {
      const slot: TableCard = { id, pile: 0 };
      if (old[k]) carryOver(old[k]!, slot);
      state.table[i] = slot;
    }
    return id;
  });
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
    if (choose && effects(state).some((e) => e.kind === "chooseCard")) {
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
  // Treasure left for slots the Table no longer has goes with them.
  state.carry = undefined;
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
    cards: [id, other],
  });
  fill(state);
  return state;
}

/** A tier's steals: the resources and income steps it takes. */
function steals(c: Card, tier: number | null): Extract<Reward, { kind: "steal" | "stealIncome" }>[] {
  if (tier === null) return [];
  return c.tiers[tier].reward.filter(
    (r): r is Extract<Reward, { kind: "steal" | "stealIncome" }> => r.kind === "steal" || r.kind === "stealIncome",
  );
}

/** How many players a tier steals from: 0 for a tier that steals nothing,
 * 2 when it takes from each of 2 players (1 with only one rival). */
export function stealTargets(state: GameState, c: Card, tier: number | null): number {
  const s = steals(c, tier);
  if (s.length === 0) return 0;
  const want = Math.max(...s.map((r) => (r.kind === "steal" ? r.from : 1)));
  return Math.min(want, state.players.length - 1);
}

/** What each target loses: steals from 1 player and income steps hit the
 * first target; steals from 2 players hit both (the one rival twice, with
 * 2 players). Doubled when a rule doubled the tier. */
function takeFrom(state: GameState, c: Card, tier: number, targets: number[], times: number): string[] {
  const lost = new Map<number, Partial<Record<Loss, number>>>();
  const take = (p: number, what: Loss, n: number) => {
    const l = lost.get(p) ?? {};
    l[what] = (l[what] ?? 0) + n;
    lost.set(p, l);
  };
  for (const r of steals(c, tier)) {
    if (r.kind === "stealIncome") take(targets[0], `income-${r.res}`, times);
    else if (r.from === 1) take(targets[0], r.res, r.n * times);
    else for (const p of targets) take(p, r.res, (r.n * times * r.from) / targets.length);
  }
  const glyph = (what: Loss) => `:${what.replace("income-", "")}:`;
  return [...lost.entries()].map(([p, l]) => {
    const victim = state.players[p];
    victim.lost ??= {};
    const parts = (Object.entries(l) as [Loss, number][]).map(([what, n]) => {
      victim.lost![what] = (victim.lost![what] ?? 0) + n;
      return what.startsWith("income-")
        ? `${n} ${glyph(what)} income ${n === 1 ? "step" : "steps"}`
        : `${n} ${glyph(what)}`;
    });
    return `${parts.join(" and ")} from ${victim.name}`;
  });
}

/**
 * The player whose turn it is resolved the card at `index` of the Table:
 * they paid (or fought for) `tier`, or `null` if they failed or paid
 * nothing. They take the card's treasure only if they resolved it (a
 * failed card gives nothing), and its slot stays empty for the next player. A steal card's tier names the players it
 * takes from (`targets`, see `stealTargets`). The turn ends, unless the
 * rule in play lets them resolve another card (Forced March): then it ends
 * with `endTurn`.
 */
export function resolve(prev: GameState, index: number, tier: number | null, targets: number[] = []): GameState {
  if (prev.over || prev.offer || prev.coop?.drawn || !picksLeft(prev)) return prev;
  const taken = prev.table[index];
  if (!taken) throw new Error(`No card at ${index}`);
  if (!canTake(prev, taken)) return prev;
  if (tier !== null && closedTiers(prev, cardOf(taken.id)).includes(tier)) return prev;
  const c = cardOf(taken.id);
  const need = stealTargets(prev, c, tier);
  const fair = targets.every((p, i) => p !== prev.turn && p >= 0 && p < prev.players.length && targets.indexOf(p) === i);
  if (targets.length !== need || !fair) return prev;
  const state: GameState = structuredClone(prev);
  const player = state.players[state.turn];
  const kind = treasureKind(c.treasure);

  // The player takes the pile, anything it carries, and the card; a failed
  // card gives no treasure (it goes back to the bank with the card).
  const got = tier === null ? [] : treasureOn(taken);
  for (const [k, n] of got) player.treasure[k] = (player.treasure[k] ?? 0) + n;
  const carried = Object.fromEntries(got.filter(([k]) => k !== kind));
  const doubled = tier !== null && doubledTiers(state, c).includes(tier);
  const mod = tier === null ? null : rewardMod(state, c.tiers[tier].cost);
  const rich =
    tier === null
      ? []
      : mod!.rich.filter((res) =>
          (mod!.half ? c.tiers[tier].reward.map(halved) : c.tiers[tier].reward).some(
            (r) => r.kind === "resource" && r.res === res,
          ),
        );
  player.picks.push({
    round: state.round,
    cardId: c.id,
    tier,
    treasure: tier === null ? 0 : taken.pile,
    kind,
    ...(Object.keys(carried).length > 0 && { carried }),
    doubled,
    ...(rich.length > 0 && { rich }),
    ...(mod?.half && { half: true }),
    ...(mod && mod.stack > 0 && { stack: mod.stack }),
    ...(need > 0 && { targets: [...targets] }),
  });
  const stays = standing(state);
  if (stays) {
    // The card and its treasure stay for the other players.
    const slot = state.table[index]!;
    slot.took = [...(slot.took ?? []), state.turn];
  } else {
    state.table[index] = null;
    state.discard.push(c.id);
  }
  const stolen = tier !== null && need > 0 ? takeFrom(state, c, tier, targets, doubled ? 2 : 1) : [];
  // "Pick another card from the Table": never doubled.
  const again = tier === null ? 0 : c.tiers[tier].reward.filter((r) => r.kind === "again").length;
  if (again > 0) state.extra = (state.extra ?? 0) + again;
  state.log.unshift({
    round: state.round,
    text:
      tier === null
        ? `${player.name} failed ${c.name}.`
        : `${player.name} resolved ${c.name}${c.tiers.length > 1 ? `, ${rowName(c, tier, true)}` : ""}${doubled ? ", reward doubled" : ""}${
            stolen.length ? `: stole ${stolen.join(", and ")}` : ""
          }${again > 0 ? ", and may pick another card" : ""}${stays ? ". It stays on the Table this round" : ""}.`,
    cards: [c.id],
  });
  afterResolve(state);
  return state;
}

/**
 * A card (or the final battle) was resolved: the turn ends, unless the player
 * may resolve another card (Forced March, a reward) or, in Coop, still use a
 * golden card. Then the turn waits for them, or for `endTurn`.
 */
export function afterResolve(state: GameState) {
  state.resolved = (state.resolved ?? 0) + 1;
  if (state.over) return;
  if (state.resolved < allowance(state) && takeable(state).length > 0) return;
  if (goldenLeft(state)) return;
  passTurn(state);
}

/**
 * Coop: a golden card was used. If the player has already resolved their
 * card and has no pick left, the turn has nothing more to offer and ends.
 */
export function afterGolden(state: GameState) {
  const done = state.resolved ?? 0;
  if (state.over || done === 0) return;
  if (done < allowance(state) && takeable(state).length > 0) return;
  passTurn(state);
}

/** The player whose turn it is ends it, after resolving at least one card. */
export function endTurn(prev: GameState): GameState {
  if (!midTurn(prev) || prev.offer || prev.coop?.drawn) return prev;
  const state: GameState = structuredClone(prev);
  passTurn(state);
  return state;
}

/**
 * Every card on the Table gains its per-turn treasure; the next player (and,
 * after the last one, the next round) begins by filling the Table.
 */
function passTurn(state: GameState) {
  // While cards stay the round, piles wait for the end of the round.
  if (!standing(state)) {
    for (const t of tableCards(state)) {
      const c = cardOf(t.id);
      if (c.treasure.per === "turn") t.pile += gain(state, c);
    }
  }
  state.resolved = 0;
  state.extra = 0;
  if (state.coop) state.coop.usedThisTurn = false;
  state.turn = (state.turn + 1) % state.players.length;
  if (state.turn === state.first) endRound(state);
  if (state.over) return;
  const empty = state.table.length - tableCards(state).length;
  if (empty > 0 || tableCards(state).length < slotCount(state)) {
    state.log.unshift({ round: state.round, text: `${state.players[state.turn].name} fills the Table.` });
  }
  fill(state);
}

function endRound(state: GameState) {
  const stays = standing(state);
  for (const t of tableCards(state)) {
    const c = cardOf(t.id);
    if (c.treasure.per === "round") t.pile += gain(state, c);
    // Cards that stayed the round untouched gain a whole round of per-turn treasure.
    else if (stays && !t.took?.length) t.pile += gain(state, c) * state.players.length;
  }
  // Cache rules (Tax Collector...): cards of that treasure gain it again.
  for (const a of rulesOf(state)) {
    const e = a.effect;
    if (e.kind !== "cache") continue;
    const hit = tableCards(state).filter((t) => treasureOf(cardOf(t.id), e.of));
    for (const t of hit) t.pile += gain(state, cardOf(t.id)) * e.times;
    if (hit.length > 0) {
      state.log.unshift({
        round: state.round,
        text: `${a.name}: ${hit.length === 1 ? "1 card gains its" : `${hit.length} cards gain their`} treasure ${e.times} more times.`,
        cards: hit.map((t) => t.id),
      });
    }
  }
  // Cards that stayed the round: the ones resolved this round go now, and
  // the first player of the next round fills their slots.
  const gone: string[] = [];
  state.table = state.table.map((t) => {
    if (t?.took?.length) {
      gone.push(t.id);
      state.discard.push(t.id);
      return null;
    }
    return t;
  });
  if (gone.length > 0) {
    state.log.unshift({
      round: state.round,
      text: `The ${gone.length === 1 ? "card" : `${gone.length} cards`} resolved this round ${gone.length === 1 ? "is" : "are"} discarded.`,
      cards: gone,
    });
  }
  if (state.round >= rounds(state)) {
    state.over = true;
    state.log.unshift({ round: state.round, text: "The adventure is over." });
    return;
  }
  // Winds of Change: every card goes. Its treasure stays in its slot for
  // the card that fills it; the next player fills the Table, under the new
  // round's rules.
  if (effects(state).some((e) => e.kind === "replaceTable")) {
    const rest = tableCards(state).map((t) => t.id);
    const piled = state.table.some((t) => t && treasureOn(t).length > 0);
    state.carry = Object.fromEntries(
      state.table.flatMap((t, i) => (t && treasureOn(t).length > 0 ? [[i, t] as const] : [])),
    );
    state.discard.push(...rest);
    state.table = state.table.map(() => null);
    state.log.unshift({
      round: state.round,
      text: `Winds of Change: all cards on the Table are replaced${piled ? "; their treasure goes to the new cards in their slots" : ""}.`,
      cards: rest,
    });
  }
  state.round += 1;
  state.first = (state.first + 1) % state.players.length;
  state.turn = state.first;
  state.log.unshift({
    round: state.round,
    text: `Round ${state.round} begins. ${state.players[state.first].name} picks first.`,
  });
  drawRules(state);
}

/* ---------------------------------------------------------------- saves */

export const SAVE_KEY = "grail.game.v1";

/** A saved game, if it is one this version can read. */
/** A save from before the rule deck: its rules were shuffled into the
 * adventure deck, one in play at a time. They move to their own deck, and
 * the game keeps one rule a round. */
function migrateRules(s: GameState) {
  const old = s as GameState & { rule?: string | null; settings: { augmentations?: boolean } };
  if (Array.isArray(s.rules)) return;
  const inPlay = old.rule ? [old.rule] : [];
  const rest = [...s.deck, ...s.discard].filter((id) => isAugmentation(id) && !inPlay.includes(id));
  s.settings.rules = old.settings.augmentations === false ? 0 : 1;
  delete old.settings.augmentations;
  delete old.rule;
  s.rules = inPlay;
  s.ruleDeck = rest;
  s.ruleDiscard = [];
  s.deck = s.deck.filter((id) => !isAugmentation(id));
  s.discard = s.discard.filter((id) => !isAugmentation(id));
}

export function parseSave(json: string | null): GameState | null {
  if (!json) return null;
  try {
    const s = JSON.parse(json) as GameState;
    if (s?.v !== 1 || !Array.isArray(s.table) || !Array.isArray(s.players)) return null;
    migrateRules(s);
    // Saves from before the start went round the table: player 1 always began.
    if (typeof s.first !== "number") s.first = 0;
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
