"use client";

import { useEffect, useState } from "react";
import AdventureCard from "../AdventureCard";
import AugmentationCard from "../AugmentationCard";
import EndScore from "./EndScore";
import RichText from "../RichText";
import { TREASURE_GLYPH, treasureKind, type TreasureKind } from "@/cards/text";
import {
  TIER,
  allowance,
  asPlayed,
  cardOf,
  choose,
  doubledTier,
  endTurn,
  midTurn,
  resolve,
  rounds,
  ruleOf,
  slotCount,
  tableCards,
  type GameState,
  type Player,
} from "@/game/engine";

/** Where a pile of each kind of treasure comes from, for the focused card. */
const FROM: Record<TreasureKind, string> = {
  gold: "",
  building: "",
  valuable: "",
  artifact: " from the top of the Artifact deck",
  spell: " from the top of the Spell deck",
  ability: " from the top of the Ability deck",
  card: " from your Might & Magic deck",
};

const ORDER: TreasureKind[] = ["gold", "building", "valuable", "artifact", "spell", "ability", "card"];

const pileText = (n: number, kind: TreasureKind) => `+${n} :${TREASURE_GLYPH[kind]}:`;

/** The Table in play: the round, the cards, the rule in play and the players. */
export default function PlayTable({
  game,
  onPlay,
  onEdit,
  canUndo,
  onUndo,
  onLeave,
}: {
  game: GameState;
  /** A move was made: the game moves on to `next`. */
  onPlay: (next: GameState) => void;
  /** Something was written down (the score table): saved, but not a move to undo. */
  onEdit: (next: GameState) => void;
  canUndo: boolean;
  onUndo: () => void;
  onLeave: () => void;
}) {
  const [focus, setFocus] = useState<number | null>(null);
  const rule = ruleOf(game);
  const player = game.players[game.turn];
  const mid = midTurn(game);
  const cards = tableCards(game).length;
  const empty = game.table.length - cards;

  return (
    <div className="play">
      <div className="board playBoard">
        <div className="hud">
          <span className="hudChip">
            <span className="hudMedal">{game.round}</span> Round {game.round} of {rounds(game)}
          </span>
          {!game.over && (
            <span className="hudChip turn" aria-live="polite">
              <span className="playerDot" data-seat={game.turn} /> {player.name}{" "}
              {game.offer ? "fills the Table" : mid ? "may pick another" : "to pick"}
            </span>
          )}
          {rule && (
            <a className="hudChip hudRule" href="#rule-in-play">
              Rule: {rule.name}
            </a>
          )}
          <span className="hudTools">
            <button className="chip" onClick={onUndo} disabled={!canUndo}>
              ↶ Undo
            </button>
            <button className="chip" onClick={onLeave}>
              Menu
            </button>
          </span>
        </div>

        {game.over ? (
          <div className="playOver">
            <h2>The adventure is over</h2>
            <p>Count your victory points below, or fight the final battles.</p>
          </div>
        ) : (
          <div className="tableRow playRow">
            {game.table.map((t, i) => {
              if (!t) {
                return (
                  <div key={`empty-${i}`} className="tableSlot emptySlot" aria-label="Empty slot">
                    <span>Taken</span>
                    <small>The next player fills this slot</small>
                  </div>
                );
              }
              const c = cardOf(t.id);
              return (
                <div
                  key={`${t.id}-${i}`}
                  className="tableSlot"
                  role="button"
                  tabIndex={0}
                  aria-label={`Pick ${c.name}${t.pile ? `, ${t.pile} treasure on it` : ""}`}
                  onClick={() => setFocus(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setFocus(i);
                    }
                  }}
                >
                  <AdventureCard card={asPlayed(game, c)} pile={t.pile} doubled={doubledTier(game, c)} />
                </div>
              );
            })}
          </div>
        )}

        {mid && !game.offer && (
          <div className="playExtra" role="status">
            <p>
              <RichText
                text={`${player.name} may resolve ${allowance(game) - (game.resolved ?? 0)} more card: pay 5 :gold:, 1 :valuable: or 3 :building: (${rule?.name ?? "the rule in play"}).`}
              />
            </p>
            <button className="btnResolve" onClick={() => onPlay(endTurn(game))}>
              End turn
            </button>
          </div>
        )}

        <p className="boardCaption">
          {cards} cards on the Table
          {empty > 0
            ? `, ${empty} empty for the next player to fill`
            : cards !== slotCount(game) && `, settling to ${slotCount(game)}`}{" "}
          · {game.deck.length} in the deck
        </p>
      </div>

      {game.over && <EndScore game={game} onEdit={onEdit} />}

      {rule && (
        <section className="playRule panel" id="rule-in-play" aria-label="Rule in play">
          <AugmentationCard rule={rule} />
          <div>
            <p className="eyebrow">Rule in play</p>
            <h3>{rule.name}</h3>
            <p>
              <RichText text={rule.text} />
            </p>
            <p className="setupHint">It does not take a slot. It lasts until the next rule is flipped.</p>
          </div>
        </section>
      )}

      <section className="playPlayers" aria-label="Players">
        {game.players.map((p, i) => (
          <PlayerPanel key={i} player={p} seat={i} active={!game.over && i === game.turn} />
        ))}
      </section>

      <details className="panel playLog">
        <summary>Game log</summary>
        <ol>
          {game.log.slice(0, 40).map((e, i) => (
            <li key={i}>
              <span>R{e.round}</span> {e.text}
            </li>
          ))}
        </ol>
      </details>

      {focus !== null && game.table[focus] && !game.offer && (
        <Focus
          game={game}
          index={focus}
          onClose={() => setFocus(null)}
          onResolve={(tier) => {
            setFocus(null);
            onPlay(resolve(game, focus, tier));
          }}
        />
      )}

      {game.offer && (
        <Offer game={game} onChoose={(id) => onPlay(choose(game, id))} canUndo={canUndo} onUndo={onUndo} />
      )}
    </div>
  );
}

/** The picked card, big, with what the player takes and how it went. */
function Focus({
  game,
  index,
  onClose,
  onResolve,
}: {
  game: GameState;
  index: number;
  onClose: () => void;
  onResolve: (tier: number | null) => void;
}) {
  const t = game.table[index]!;
  const c = cardOf(t.id);
  const kind = treasureKind(c.treasure);
  const player = game.players[game.turn];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="focusBackdrop" onClick={onClose}>
      <div
        className="focus"
        role="dialog"
        aria-modal="true"
        aria-label={`${player.name} picks ${c.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="eyebrow">{player.name} picks</p>
        <div className="focusCard">
          <AdventureCard card={asPlayed(game, c)} pile={t.pile} doubled={doubledTier(game, c)} />
        </div>
        <p className="focusTake">
          {t.pile > 0 ? (
            <>
              Take the treasure: <RichText text={pileText(t.pile, kind)} />
              {FROM[kind]}
            </>
          ) : (
            "No treasure on it yet."
          )}
        </p>
        <div className="focusActions">
          <button className="btnGhost" onClick={onClose} autoFocus>
            Decline
          </button>
          <div className="focusResolve" role="group" aria-label="Resolve">
            <span>Resolve</span>
            {c.tiers.map((_, i) => (
              <button key={i} className="btnResolve" onClick={() => onResolve(i)}>
                {c.tiers.length > 1 ? `Tier ${TIER[i]}` : "Done"}
              </button>
            ))}
            <button className="btnResolve failed" onClick={() => onResolve(null)}>
              Failed
            </button>
          </div>
        </div>
        <p className="setupHint">
          Decline puts the card back. Resolve takes the treasure and discards the card; the next player
          fills its slot.
        </p>
      </div>
    </div>
  );
}

/** Seer's Choice: the player filling the Table places one of two cards and
 * discards the other. */
function Offer({
  game,
  onChoose,
  canUndo,
  onUndo,
}: {
  game: GameState;
  onChoose: (id: string) => void;
  canUndo: boolean;
  onUndo: () => void;
}) {
  const player = game.players[game.turn];
  const offer = game.offer ?? [];
  return (
    <div className="focusBackdrop">
      <div className="focus offerDialog" role="dialog" aria-modal="true" aria-label={`${player.name} fills the Table`}>
        <p className="eyebrow">{player.name} fills the Table</p>
        <h2 className="offerTitle">Place one card, discard the other</h2>
        <div className="offerCards">
          {offer.map((id, i) => (
            <div key={`${id}-${i}`} className="offerCard">
              <AdventureCard card={asPlayed(game, cardOf(id))} />
              <button className="btnResolve" onClick={() => onChoose(id)} autoFocus={i === 0}>
                Place {cardOf(id).name}
              </button>
            </div>
          ))}
        </div>
        <p className="setupHint">Seer&apos;s Choice is in play: every empty slot is filled this way.</p>
        {canUndo && (
          <button className="chip" onClick={onUndo}>
            ↶ Undo the last move
          </button>
        )}
      </div>
    </div>
  );
}

/** A player: the treasure they have taken and every card they resolved. */
function PlayerPanel({ player, seat, active }: { player: Player; seat: number; active: boolean }) {
  const kinds = ORDER.filter((k) => player.treasure[k]);
  return (
    <article className={`panel playerPanel${active ? " active" : ""}`} aria-current={active ? "true" : undefined}>
      <header>
        <span className="playerDot" data-seat={seat} />
        <h3>{player.name}</h3>
        <span className="playerCount">
          {player.picks.length} {player.picks.length === 1 ? "card" : "cards"}
        </span>
      </header>
      <p className="playerTreasure">
        {kinds.length === 0 ? (
          <span className="muted">No treasure yet</span>
        ) : (
          kinds.map((k) => (
            <span key={k} className="chip">
              <RichText text={`${player.treasure[k]} :${TREASURE_GLYPH[k]}:`} />
            </span>
          ))
        )}
      </p>
      {player.picks.length > 0 && (
        <details>
          <summary>History</summary>
          <ol className="playerHistory">
            {player.picks.map((p, i) => {
              const c = cardOf(p.cardId);
              return (
                <li key={i}>
                  <span className="muted">R{p.round}</span> {c.name}
                  {p.tier === null ? " · failed" : c.tiers.length > 1 ? ` · tier ${TIER[p.tier]}` : ""}
                  {p.doubled && <b className="acDouble">×2</b>}
                  {p.treasure > 0 && (
                    <>
                      {" · "}
                      <RichText text={pileText(p.treasure, p.kind)} />
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </details>
      )}
    </article>
  );
}
