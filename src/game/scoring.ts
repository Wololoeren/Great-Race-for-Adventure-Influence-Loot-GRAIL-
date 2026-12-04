import { cardOf, type GameState } from "./engine";

/**
 * End-of-game scoring. After the last round the players fill in a table:
 * what each of them earned and holds, their Hero level and Town. Some rows
 * count points one for one; the others give 1 point to whoever has the most
 * (every tied player scores it). Victory point cards are filled in by the
 * app from the cards each player resolved.
 */

export type ScoreKey =
  | "vpCards"
  | "heroLevel"
  | "buildings"
  | "goldEarned"
  | "buildingEarned"
  | "valuableEarned"
  | "cardsGained"
  | "goldHeld"
  | "buildingHeld"
  | "valuableHeld";

export interface ScoreRow {
  key: ScoreKey;
  /** In card text (":gold:" icons). */
  label: string;
  /** "count": 1 point per unit; "most": 1 point for the highest value. */
  kind: "count" | "most";
}

export const SCORE_ROWS: ScoreRow[] = [
  { key: "vpCards", label: "Victory point cards", kind: "count" },
  { key: "heroLevel", label: "Hero level", kind: "count" },
  { key: "buildings", label: "Buildings in your Town", kind: "count" },
  { key: "goldEarned", label: "Most :gold: earned", kind: "most" },
  { key: "buildingEarned", label: "Most :building: earned", kind: "most" },
  { key: "valuableEarned", label: "Most :valuable: earned", kind: "most" },
  { key: "cardsGained", label: "Most cards gained from adventure cards", kind: "most" },
  { key: "goldHeld", label: "Most :gold: held at the end", kind: "most" },
  { key: "buildingHeld", label: "Most :building: held at the end", kind: "most" },
  { key: "valuableHeld", label: "Most :valuable: held at the end", kind: "most" },
];

/** What the players typed in, by row and player. A missing or null entry is
 * not filled in yet. */
export type Scores = Partial<Record<ScoreKey, (number | null)[]>>;

/** The victory points each player resolved on Victory point cards, doubled
 * when the rule in play doubled that tier. */
export function vpFromCards(state: GameState): number[] {
  return state.players.map((p) =>
    p.picks.reduce((sum, pick) => {
      if (pick.tier === null) return sum;
      const vp = cardOf(pick.cardId).tiers[pick.tier].reward.reduce((n, r) => n + (r.kind === "vp" ? r.n : 0), 0);
      return sum + vp * (pick.doubled ? 2 : 1);
    }, 0),
  );
}

/** The value in a cell: what was typed, or for Victory point cards what the
 * app counted; 0 when nothing is there. */
export function cell(state: GameState, key: ScoreKey, player: number): number {
  const typed = state.scores?.[key]?.[player];
  if (typed !== undefined && typed !== null) return typed;
  return key === "vpCards" ? vpFromCards(state)[player] : 0;
}

/** Points per row and player, and each player's total. */
export function points(state: GameState): { rows: Record<ScoreKey, number[]>; total: number[] } {
  const n = state.players.length;
  const rows = {} as Record<ScoreKey, number[]>;
  for (const row of SCORE_ROWS) {
    const values = Array.from({ length: n }, (_, i) => cell(state, row.key, i));
    if (row.kind === "count") {
      rows[row.key] = values.map((v) => Math.max(0, v));
    } else {
      const best = Math.max(...values);
      rows[row.key] = values.map((v) => (best > 0 && v === best ? 1 : 0));
    }
  }
  const total = Array.from({ length: n }, (_, i) => SCORE_ROWS.reduce((sum, row) => sum + rows[row.key][i], 0));
  return { rows, total };
}

/** The game with one cell of the table filled in (null clears it). */
export function setScore(state: GameState, key: ScoreKey, player: number, value: number | null): GameState {
  const row = [...(state.scores?.[key] ?? state.players.map(() => null))];
  row[player] = value === null || Number.isNaN(value) ? null : Math.max(0, Math.floor(value));
  return { ...state, scores: { ...state.scores, [key]: row } };
}
