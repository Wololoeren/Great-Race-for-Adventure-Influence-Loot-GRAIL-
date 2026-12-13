import { DIFFICULTIES, ROMAN, fightUnits } from "@/cards/difficulty";
import type { Card, Difficulty, Level, Resource, UnitTier } from "@/cards/types";
import { DIFFICULTY_NAME } from "@/cards/text";
import { rngFor, shuffle } from "@/lib/rng";
import {
  coopGoal,
  LEGEND_FAILS,
  TIER,
  afterGolden,
  afterResolve,
  cardOf,
  failedVpCards,
  legendInPlay,
  modeOf,
  picksLeft,
  strengthShift,
  sweep,
  treasureOn,
  tableCards,
  type CoopState,
  type GameState,
  type Length,
} from "./engine";
import {
  GOLDEN,
  GOLDEN_BASE,
  MAELSTROM_CARDS,
  RESOURCES,
  STRENGTH_BASE,
  STRENGTH_STEP,
  golden,
  goldenAsCard,
  goldenText,
  type GoldenId,
} from "./golden";
import { vpFromCards } from "./scoring";
import { ALLIANCE_ARMY, ALLIANCE_SIZE, type AllianceArmy, type Faction } from "./alliance";
import { FINAL_NAME, standing, warlordFight, type FinalKind, type WarlordFight } from "./finals";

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
  return coopGoal(length, players);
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

/** The party's victory points: Victory point cards and the Altars. */
export function partyVp(state: GameState): number {
  const cards = vpFromCards(state).reduce((a, b) => a + b, 0);
  return cards + state.players.reduce((sum, p) => sum + (p.renown ?? 0), 0);
}

export function vpGoal(state: GameState): number {
  return goalFor(state.settings.length, state.players.length);
}

/** The final battle chosen at setup (finals.ts). Saves from before the
 * choice: the Faction Alliance when it has factions, or the Neutral Horde. */
export function finalBattle(state: GameState): FinalKind {
  return state.settings.final ?? ((state.settings.alliance?.length ?? 0) > 0 ? "alliance" : "horde");
}

/** The fights won against a final battle of fights (all but the Horde). */
export function finalWins(state: GameState): number {
  return allianceWins(state).length + gauntletWins(state) + warlordWins(state).length;
}

/** The party reached its goal: the final battle is open. */
export function hordeUnlocked(state: GameState): boolean {
  const coop = coopOf(state);
  return isCoop(state) && (coop.stack !== undefined || finalWins(state) > 0 || partyVp(state) >= vpGoal(state));
}

/** How many fights the party must win against the Faction Alliance, the
 * Titans' Gauntlet or the Warlords' Muster: one per player. */
export function finalFights(state: GameState): number {
  return state.players.length;
}

/** The Titans' Gauntlet's fights: level VII, of the hardest difficulty. */
export const GAUNTLET_LEVEL: Level = 7;

/** The Titans' Gauntlet's fights won. */
export function gauntletWins(state: GameState): number {
  return coopOf(state).gauntlet ?? 0;
}

/** The Warlords' Muster's armies, in the order drawn at setup. */
export function warlordOrder(state: GameState): string[] {
  return state.settings.warlords ?? [];
}

/** The Warlords' armies the party has beaten, in order. */
export function warlordWins(state: GameState): string[] {
  return coopOf(state).warlords ?? [];
}

/** The Warlords' armies standing now, to choose from: three at a time, as
 * with the Faction Alliance. */
export function warlordFront(state: GameState): WarlordFight[] {
  return standing(warlordOrder(state), warlordWins(state), finalFights(state), ALLIANCE_SIZE).flatMap(
    (id) => warlordFight(id) ?? [],
  );
}

/** The Faction Alliance's factions, in the order drawn. */
export function allianceFactions(state: GameState): Faction[] {
  return state.settings.alliance ?? [];
}

/** The army each Alliance faction fights with, by the hardest difficulty
 * chosen and the game's length. */
export function allianceArmy(state: GameState): AllianceArmy {
  return ALLIANCE_ARMY[hardest(state)][state.settings.length];
}

/** How many Alliance fights the party must win: one per player. */
export function allianceFights(state: GameState): number {
  return finalFights(state);
}

/** The Alliance armies the party has beaten, in order. */
export function allianceWins(state: GameState): Faction[] {
  const coop = coopOf(state);
  return coop.beaten ?? (coop.allied ?? []).flatMap((i) => allianceFactions(state)[i] ?? []);
}

/** The Alliance armies standing now, to choose from: the first
 * ALLIANCE_SIZE factions drawn. After each win, while ALLIANCE_SIZE or more
 * fights are left, the next faction drawn takes the beaten one's place (one
 * beaten before comes back if no other is left); after that the beaten
 * ones are not replaced. */
export function allianceFront(state: GameState): Faction[] {
  return standing(allianceFactions(state), allianceWins(state), allianceFights(state), ALLIANCE_SIZE);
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
 * at that tier so far, and moved by the rules in play. Empty for a paid one. */
export function goldenTest(state: GameState, id: GoldenId): number[] {
  const { cost } = golden(id);
  if (cost === "pay") return [];
  const wins = coopOf(state).tests?.[id] ?? [0, 0, 0];
  const shift = strengthShift(state, cost);
  return STRENGTH_BASE[cost].map((n, i) => Math.max(1, n + STRENGTH_STEP * (wins[i] ?? 0) + shift));
}

/** A golden card as a card, for drawing it like the Table's: a paid one's
 * tiers are its three prices, a strength one's its three tests. Every tier
 * gives the card's reward. */
export function goldenCard(state: GameState, id: GoldenId): Card {
  const numbers =
    golden(id).cost === "pay"
      ? (["gold", "building", "valuable"] as Resource[]).map((res) => goldenPrice(state, id, res))
      : goldenTest(state, id);
  return goldenAsCard(id, numbers);
}

const GLYPH: Record<Resource, string> = { gold: ":gold:", building: ":building:", valuable: ":valuable:" };

/** How many cards the Maelstrom replaces now: 2, or fewer on a smaller Table. */
export function maelstromCount(state: GameState): number {
  return Math.min(MAELSTROM_CARDS, tableCards(state).length);
}

const names = (ids: string[]) => ids.map((id) => cardOf(id).name).join(" and ");

/** The golden card may be used now, with these Maelstrom targets. */
function usable(prev: GameState, id: GoldenId, targets: number[]): boolean {
  if (!goldenReady(prev) || !goldenInPlay(prev).includes(id)) return false;
  if (golden(id).kind !== "maelstrom") return true;
  const fair = targets.every((i, k) => !!prev.table[i] && targets.indexOf(i) === k);
  return targets.length === maelstromCount(prev) && targets.length > 0 && fair;
}

/** The player whose turn it is gains a golden card's reward; `how` begins
 * the log line ("Ann paid 5 :gold: at the Maelstrom"). */
function gainGolden(state: GameState, id: GoldenId, tier: number, targets: number[], how: string) {
  const g = golden(id);
  const player = state.players[state.turn];
  if (g.kind === "renown") {
    player.renown = (player.renown ?? 0) + 1;
    state.log.unshift({
      round: state.round,
      text: `${how} for 1 victory point (${partyVp(state)} of ${vpGoal(state)}).`,
    });
  } else {
    player.golden = { ...player.golden, [id]: (player.golden?.[id] ?? 0) + 1 };
    if (g.tiers) {
      const counts = [...(player.goldenTiers?.[id] ?? [0, 0, 0])];
      counts[tier] += 1;
      player.goldenTiers = { ...player.goldenTiers, [id]: counts };
    }
    if (g.kind === "maelstrom") {
      const old = targets.map((i) => state.table[i]!.id);
      const piled = targets.some((i) => treasureOn(state.table[i]!).length > 0);
      const fresh = sweep(state, targets).filter((c): c is string => c !== null);
      state.log.unshift({
        round: state.round,
        text: `${how} to replace ${names(old)}${fresh.length ? ` with ${names(fresh)}` : ""}${
          piled && fresh.length ? "; the treasure goes to the new cards" : ""
        }.`,
        cards: [...old, ...fresh],
      });
    } else {
      state.log.unshift({ round: state.round, text: `${how}: ${goldenText(id, tier)}.` });
    }
  }
  afterGolden(state);
}

/**
 * The player whose turn it is pays for a paid golden card in `res`, and that
 * card's price in `res` goes up for the next use. The Maelstrom needs the
 * Table slots of the cards it replaces (`targets`, `maelstromCount` of them).
 */
export function payGolden(prev: GameState, id: GoldenId, res: Resource, targets: number[] = []): GameState {
  if (golden(id).cost !== "pay" || !usable(prev, id, targets)) return prev;
  const state: GameState = structuredClone(prev);
  const price = goldenPrice(state, id, res);
  const coop = (state.coop ??= coopOf(prev));
  coop.usedThisTurn = true;
  if (id === "renown") coop.bought[res] += 1;
  else ((coop.used ??= {})[id] ??= { gold: 0, building: 0, valuable: 0 })[res] += 1;
  const player = state.players[state.turn];
  gainGolden(state, id, RESOURCES.indexOf(res), targets, `${player.name} paid ${price} ${GLYPH[res]} at the ${golden(id).label}`);
  return state;
}

/**
 * The player whose turn it is took a strength golden card's test: won `tier`,
 * or failed (`null`). A win gives the card's reward and raises that tier by
 * STRENGTH_STEP; a failure gives nothing and raises nothing. Either way it is
 * the turn's golden card. A won Maelstrom needs its `targets`.
 */
export function testGolden(prev: GameState, id: GoldenId, tier: number | null, targets: number[] = []): GameState {
  if (golden(id).cost === "pay" || (tier !== null && (tier < 0 || tier > 2))) return prev;
  if (tier === null ? !goldenReady(prev) || !goldenInPlay(prev).includes(id) : !usable(prev, id, targets)) return prev;
  const state: GameState = structuredClone(prev);
  const coop = (state.coop ??= coopOf(prev));
  coop.usedThisTurn = true;
  const player = state.players[state.turn];
  const g = golden(id);
  if (tier === null) {
    state.log.unshift({ round: state.round, text: `${player.name} failed the test at the ${g.label}.` });
    afterGolden(state);
    return state;
  }
  const wins = ((coop.tests ??= {})[id] ??= [0, 0, 0]);
  wins[tier] += 1;
  gainGolden(state, id, tier, targets, `${player.name} won tier ${TIER[tier]} at the ${g.label}`);
  return state;
}

/* ---------------------------------------------------- Trial of Legends */

/**
 * The Trial of Legends: a golden card that joins the others once the party
 * has failed `LEGEND_FAILS` Victory point cards. Three fights of level VII,
 * Normal, Hard and Impossible, each worth `LEGEND_VP` victory points; every
 * win makes that tier's fight a difficulty harder, up to Impossible. Like
 * any golden card, once a turn, before or after the card from the Table.
 */
export const LEGEND_NAME = "Trial of Legends";
export const LEGEND_LEVEL: Level = 7;
export const LEGEND_VP = 2;
export const LEGEND_BASE: readonly Difficulty[] = ["normal", "hard", "impossible"];
export const LEGEND_ART = "cards/trial-of-legends";
export { LEGEND_FAILS, failedVpCards, legendInPlay };

/** Each tier's fight now: its base difficulty, a step harder for every win.
 * Without a game, as it comes into play. */
export function legendDifficulties(state?: GameState): Difficulty[] {
  const wins = (state && coopOf(state).legend) ?? [0, 0, 0];
  const top = DIFFICULTIES.length - 1;
  return LEGEND_BASE.map((d, i) => DIFFICULTIES[Math.min(top, DIFFICULTIES.indexOf(d) + (wins[i] ?? 0))]);
}

/** The Trial of Legends as a card, to draw it like the Table's. Without a
 * game, as it comes into play. */
export function legendCard(state?: GameState): Card {
  return {
    id: "trial-of-legends",
    name: LEGEND_NAME,
    family: "victory",
    art: LEGEND_ART,
    tiers: legendDifficulties(state).map((difficulty) => ({
      cost: { kind: "combat", level: LEGEND_LEVEL, difficulty },
      reward: [{ kind: "vp", n: LEGEND_VP }],
    })),
    // Unused: a golden card shows its footer in place of the treasure.
    treasure: { reward: { kind: "resource", res: "gold", n: 1 }, per: "turn" },
    permanent: false,
    modes: ["coop"],
    copies: 0,
  };
}

const DIFF_NAME: Record<Difficulty, string> = { easy: "Easy", normal: "Normal", hard: "Hard", impossible: "Impossible" };

/**
 * The player whose turn it is fought at the Trial of Legends: won `tier`,
 * or lost (`null`). A win gives `LEGEND_VP` victory points and makes that
 * tier a step harder. Either way it is the turn's golden card.
 */
export function fightLegend(prev: GameState, tier: number | null): GameState {
  if (!legendInPlay(prev) || !goldenReady(prev) || (tier !== null && (tier < 0 || tier > 2))) return prev;
  const state: GameState = structuredClone(prev);
  const coop = (state.coop ??= coopOf(prev));
  coop.usedThisTurn = true;
  const player = state.players[state.turn];
  if (tier === null) {
    state.log.unshift({ round: state.round, text: `${player.name} lost the fight at the ${LEGEND_NAME}.` });
  } else {
    const fight = `${ROMAN[LEGEND_LEVEL]} ${DIFF_NAME[legendDifficulties(prev)[tier]]}`;
    (coop.legend ??= [0, 0, 0])[tier] += 1;
    player.renown = (player.renown ?? 0) + LEGEND_VP;
    state.log.unshift({
      round: state.round,
      text: `${player.name} won the ${fight} fight at the ${LEGEND_NAME} for ${LEGEND_VP} victory points (${partyVp(state)} of ${vpGoal(state)}).`,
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
  if (!fight || !hordeReady(prev) || finalBattle(prev) !== "horde") return prev;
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

/**
 * The player whose turn it is fought the `faction` army of the Faction
 * Alliance, one of those standing, for free: `won` or not. A win counts
 * one of the fights the party must win (and may bring a new faction in);
 * the last one wins the game. Either way the fight was the player's pick:
 * the turn goes on as after a card from the Table.
 */
export function fightAlliance(prev: GameState, faction: Faction, won: boolean): GameState {
  if (finalBattle(prev) !== "alliance" || !hordeReady(prev) || !allianceFront(prev).includes(faction)) {
    return prev;
  }
  const state: GameState = structuredClone(prev);
  const coop = (state.coop ??= coopOf(prev));
  const player = state.players[state.turn];
  if (won) {
    const before = allianceFront(state);
    coop.beaten = [...allianceWins(state), faction];
    delete coop.allied;
    const left = allianceFights(state) - coop.beaten.length;
    const joined = allianceFront(state).filter((f) => !before.includes(f) || f === faction);
    state.log.unshift({
      round: state.round,
      text: `${player.name} beat the ${faction} army of the Faction Alliance: ${left} ${left === 1 ? "fight" : "fights"} left.${
        joined.length > 0 && left > 0 ? ` The ${joined[0]} army takes its place.` : ""
      }`,
    });
    if (left === 0) {
      coop.won = true;
      state.over = true;
      state.log.unshift({ round: state.round, text: "The Faction Alliance is beaten: the party wins!" });
    }
  } else {
    state.log.unshift({ round: state.round, text: `${player.name} lost to the ${faction} army of the Faction Alliance.` });
  }
  afterResolve(state);
  return state;
}

/** A final battle of fights was won: the last win wins the game. */
function lastWin(state: GameState) {
  if (finalWins(state) < finalFights(state)) return;
  const coop = (state.coop ??= coopOf(state));
  coop.won = true;
  state.over = true;
  state.log.unshift({ round: state.round, text: `The ${FINAL_NAME[finalBattle(state)]} is beaten: the party wins!` });
}

const fightsLeft = (state: GameState) => {
  const left = finalFights(state) - finalWins(state);
  return `${left} ${left === 1 ? "fight" : "fights"} left`;
};

/**
 * The player whose turn it is fought one of the Titans' Gauntlet's level VII
 * fights, for free: `won` or not. Like the Alliance, the fight was the
 * player's pick, and the last win wins the game.
 */
export function fightGauntlet(prev: GameState, won: boolean): GameState {
  if (finalBattle(prev) !== "gauntlet" || !hordeReady(prev) || gauntletWins(prev) >= finalFights(prev)) return prev;
  const state: GameState = structuredClone(prev);
  const coop = (state.coop ??= coopOf(prev));
  const player = state.players[state.turn];
  const fight = `the ${ROMAN[GAUNTLET_LEVEL]} ${DIFFICULTY_NAME[hardest(state)]} fight of the Titans' Gauntlet`;
  if (won) {
    coop.gauntlet = gauntletWins(state) + 1;
    state.log.unshift({ round: state.round, text: `${player.name} won ${fight}: ${fightsLeft(state)}.` });
    lastWin(state);
  } else {
    state.log.unshift({ round: state.round, text: `${player.name} lost ${fight}.` });
  }
  afterResolve(state);
  return state;
}

/**
 * The player whose turn it is fought `id`, one of the Warlords' armies
 * standing, for free: `won` or not. A win may bring the next army in; the
 * last one wins the game.
 */
export function fightWarlords(prev: GameState, id: string, won: boolean): GameState {
  const fight = warlordFight(id);
  if (!fight || finalBattle(prev) !== "warlords" || !hordeReady(prev) || !warlordFront(prev).some((f) => f.id === id)) {
    return prev;
  }
  const state: GameState = structuredClone(prev);
  const coop = (state.coop ??= coopOf(prev));
  const player = state.players[state.turn];
  if (won) {
    const before = warlordFront(state).map((f) => f.id);
    coop.warlords = [...warlordWins(state), id];
    const joined = warlordFront(state).find((f) => !before.includes(f.id) || f.id === id);
    const left = finalFights(state) - finalWins(state);
    state.log.unshift({
      round: state.round,
      text: `${player.name} beat the ${fight.name} of the Warlords' Muster: ${fightsLeft(state)}.${
        joined && left > 0 ? ` The ${joined.name} takes its place.` : ""
      }`,
    });
    lastWin(state);
  } else {
    state.log.unshift({ round: state.round, text: `${player.name} lost to the ${fight.name} of the Warlords' Muster.` });
  }
  afterResolve(state);
  return state;
}

/** How many of each tier a stack holds, strongest first. */
export function stackCounts(stack: UnitTier[]): [UnitTier, number][] {
  const order: UnitTier[] = ["azure", "golden", "silver", "bronze"];
  return order.map((t) => [t, stack.filter((u) => u === t).length] as [UnitTier, number]).filter(([, n]) => n > 0);
}
