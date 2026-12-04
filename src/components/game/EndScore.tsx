"use client";

import RichText from "../RichText";
import type { GameState } from "@/game/engine";
import { SCORE_ROWS, points, setScore, vpFromCards } from "@/game/scoring";

/**
 * The end-of-game score table: one column per player. The players type in
 * what they earned and hold; the app counts the points. Victory point cards
 * start from what the app saw resolved, and can be corrected.
 */
export default function EndScore({ game, onEdit }: { game: GameState; onEdit: (next: GameState) => void }) {
  const { rows, total } = points(game);
  const best = Math.max(...total);
  const counted = vpFromCards(game);

  return (
    <section className="panel endScore" aria-label="Victory points">
      <p className="eyebrow">Victory points</p>
      <h2>Score the adventure</h2>
      <p className="setupHint">
        Fill in each player&apos;s numbers. Rows marked <b>most</b> give 1 point to whoever has the most; tied
        players all score it.
      </p>
      <div className="endScoreScroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Category</th>
              {game.players.map((p, i) => (
                <th key={i} scope="col">
                  <span className="playerDot" data-seat={i} /> {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SCORE_ROWS.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  <RichText text={row.label} />
                  {row.kind === "most" ? <small> most: 1 point</small> : <small> 1 point each</small>}
                </th>
                {game.players.map((p, i) => {
                  const typed = game.scores?.[row.key]?.[i];
                  const value = typed ?? (row.key === "vpCards" ? counted[i] : null);
                  const won = row.kind === "most" && rows[row.key][i] > 0;
                  return (
                    <td key={i} className={won ? "won" : undefined}>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={value ?? ""}
                        placeholder="0"
                        aria-label={`${p.name}: ${row.label.replace(/:[a-z_]+:/g, (m) => m.slice(1, -1))}`}
                        onChange={(e) =>
                          onEdit(setScore(game, row.key, i, e.target.value === "" ? null : Number(e.target.value)))
                        }
                      />
                      <span className="endPoint">{won ? "+1" : ""}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {total.map((t, i) => (
                <td key={i} className={t === best && best > 0 ? "leader" : undefined}>
                  {t}
                  {t === best && best > 0 && <small> {total.filter((x) => x === best).length > 1 ? "tied" : "wins"}</small>}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="setupHint">
        Victory point cards start at what the app counted from the cards each player resolved; correct them if
        needed. Everything typed here is saved with the game.
      </p>
    </section>
  );
}
