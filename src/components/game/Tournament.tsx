"use client";

import type { GameState } from "@/game/engine";
import {
  BATTLE_VP,
  battles,
  finished,
  formatFor,
  seeds,
  setWinner,
  sidePlayer,
  winnerOf,
  type Side,
} from "@/game/tournament";

/**
 * The Clash tournament after the last round: who fights whom, in what
 * order. The players tap the winner of each battle; every battle won is
 * worth victory points on the score table below.
 */
export default function Tournament({ game, onEdit }: { game: GameState; onEdit: (next: GameState) => void }) {
  const all = battles(game);
  const format = formatFor(game.players.length);
  const order = seeds(game);
  const name = (p: number) => game.players[p].name;
  const sideText = (s: Side) => {
    const p = sidePlayer(game, s);
    return p !== null ? name(p) : `Winner of battle ${("winnerOf" in s ? s.winnerOf : 0) + 1}`;
  };
  const stages = [...new Set(all.map((b) => b.stage))];
  const done = finished(game);

  return (
    <section className="panel tournament" aria-label="Tournament">
      <p className="eyebrow">Clash · final battles</p>
      <h2>The tournament</h2>
      <p className="setupHint">
        {format === "knockout"
          ? `A knockout bracket: the winner of each battle goes on, the loser is out. The champion fights ${game.players.length === 8 ? 3 : 2} battles.`
          : game.players.length === 2
            ? "You fight each other twice."
            : "A ring: each Hero fights the Heroes seated either side of them, so everybody fights twice."}{" "}
        Every battle won is worth {BATTLE_VP} victory points.
      </p>
      <p className="tournamentSeeds">
        <span className="playerLabel">Seeds</span>
        {order.map((p, i) => (
          <span key={p} className="chip">
            {i + 1}. <span className="playerDot" data-seat={p} /> {name(p)}
          </span>
        ))}
      </p>

      {stages.map((stage) => (
        <div key={stage} className="tournamentStage">
          {stages.length > 1 && <h3>{stage === "Final" ? "Final" : `${stage}s`}</h3>}
          <ol className="tournamentBattles">
            {all
              .filter((b) => b.stage === stage)
              .map((b) => {
                const a = sidePlayer(game, b.a);
                const c = sidePlayer(game, b.b);
                const won = winnerOf(game, b.index);
                const ready = a !== null && c !== null;
                const pick = (p: number) => onEdit(setWinner(game, b.index, won === p ? null : p));
                return (
                  <li key={b.index} className={won !== null ? "decided" : undefined}>
                    <span className="battleNo">Battle {b.index + 1}</span>
                    {ready ? (
                      <span className="battleSides" role="group" aria-label={`Battle ${b.index + 1}: who won?`}>
                        {[a, c].map((p, i) => (
                          <button
                            key={i}
                            type="button"
                            className="chip"
                            aria-pressed={won === p}
                            onClick={() => pick(p)}
                          >
                            <span className="playerDot" data-seat={p} /> {name(p)}
                            {won === p && <b> wins</b>}
                          </button>
                        ))}
                      </span>
                    ) : (
                      <span className="battleSides muted">
                        {sideText(b.a)} vs {sideText(b.b)}
                      </span>
                    )}
                  </li>
                );
              })}
          </ol>
        </div>
      ))}

      <p className="setupHint">
        <b>Before every battle</b>, each Hero shuffles their hand and discard pile into their deck and draws a new
        hand. Nobody loses units: after the battle, both armies return to what they were before it.{" "}
        {done ? "All battles fought: score the game below." : "Tap the winner of each battle as it ends."}
      </p>
    </section>
  );
}
