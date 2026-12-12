import { rngFor, shuffle } from "@/lib/rng";
import type { GameState } from "./engine";

/**
 * The Clash tournament: after the last round the Heroes fight one-on-one
 * battles, and every battle won is worth BATTLE_VP victory points on the
 * score table. The most victory points wins the game.
 *
 * - 4 or 8 players: a full knockout bracket (2 or 3 rounds; the champion
 *   fights every round).
 * - Any other count: a ring. The players sit in a circle in seed order and
 *   each fights both neighbours, so everybody fights exactly twice (2
 *   players fight each other twice).
 *
 * Seeds are a shuffle of the players from the game's seed. The players
 * record each winner; a later knockout battle waits for the winners of the
 * battles that feed it.
 */

/** Victory points for each battle won. */
export const BATTLE_VP = 6;

/** Who fights in a battle: a seeded player, or the winner of an earlier battle. */
export type Side = { player: number } | { winnerOf: number };

export interface Battle {
  /** 0-based; the players play them in this order. */
  index: number;
  /** "Quarter-final", "Semi-final", "Final" or "Battle". */
  stage: string;
  a: Side;
  b: Side;
}

export type Format = "knockout" | "ring";

export function formatFor(players: number): Format {
  return players === 4 || players === 8 ? "knockout" : "ring";
}

/** The players in seed order: a shuffle from the game's seed. */
export function seeds(state: GameState): number[] {
  const n = state.players.length;
  return shuffle(
    rngFor(state.settings.seed, "bracket"),
    Array.from({ length: n }, (_, i) => i),
  );
}

/** Every battle of the tournament, in the order they are fought. */
export function battles(state: GameState): Battle[] {
  const s = seeds(state);
  const n = s.length;
  const p = (i: number): Side => ({ player: s[i] });
  const w = (i: number): Side => ({ winnerOf: i });
  if (formatFor(n) === "knockout") {
    // Seeds 1 and 2 can only meet in the final.
    const first: [number, number][] =
      n === 8
        ? [
            [0, 7],
            [3, 4],
            [1, 6],
            [2, 5],
          ]
        : [
            [0, 3],
            [1, 2],
          ];
    const out: Battle[] = first.map(([a, b], i) => ({
      index: i,
      stage: n === 8 ? "Quarter-final" : "Semi-final",
      a: p(a),
      b: p(b),
    }));
    if (n === 8) {
      out.push({ index: 4, stage: "Semi-final", a: w(0), b: w(1) });
      out.push({ index: 5, stage: "Semi-final", a: w(2), b: w(3) });
    }
    const last = out.length;
    out.push({ index: last, stage: "Final", a: w(last - 2), b: w(last - 1) });
    return out;
  }
  if (n === 2) {
    return [
      { index: 0, stage: "Battle", a: p(0), b: p(1) },
      { index: 1, stage: "Battle", a: p(1), b: p(0) },
    ];
  }
  // The ring: seat k fights seat k+1. Even seats first, then odd, so the
  // early battles share no player and two Combat boards can run at once.
  const order = [
    ...Array.from({ length: n }, (_, k) => k).filter((k) => k % 2 === 0),
    ...Array.from({ length: n }, (_, k) => k).filter((k) => k % 2 === 1),
  ];
  return order.map((k, i) => ({ index: i, stage: "Battle", a: p(k), b: p((k + 1) % n) }));
}

/** The winners recorded so far, by battle (player index, or null). */
function results(state: GameState, count: number): (number | null)[] {
  return Array.from({ length: count }, (_, i) => state.battles?.[i] ?? null);
}

/** The player on one side of a battle, or null while it waits for a winner. */
export function sidePlayer(state: GameState, side: Side): number | null {
  if ("player" in side) return side.player;
  return winnerOf(state, side.winnerOf);
}

/** The recorded winner of a battle, if it is still one of its two players. */
export function winnerOf(state: GameState, index: number): number | null {
  const all = battles(state);
  const b = all[index];
  const won = results(state, all.length)[index];
  if (!b || won === null) return null;
  const a = sidePlayer(state, b.a);
  const c = sidePlayer(state, b.b);
  return a !== null && c !== null && (won === a || won === c) ? won : null;
}

/** The game with the winner of a battle recorded (null clears it). Later
 * battles that no longer have that player lose their result. */
export function setWinner(state: GameState, index: number, player: number | null): GameState {
  const all = battles(state);
  const next: GameState = { ...state, battles: results(state, all.length) };
  next.battles![index] = player;
  // Drop results that no longer fit their battle (a knockout result changed).
  for (const b of all) {
    if (next.battles![b.index] !== null && winnerOf(next, b.index) === null) next.battles![b.index] = null;
  }
  return next;
}

/** Battles won by each player. */
export function wins(state: GameState): number[] {
  const out = state.players.map(() => 0);
  for (const b of battles(state)) {
    const w = winnerOf(state, b.index);
    if (w !== null) out[w] += 1;
  }
  return out;
}

/** Every battle has a winner. */
export function finished(state: GameState): boolean {
  return battles(state).every((b) => winnerOf(state, b.index) !== null);
}
