"use client";

import { useEffect, useState } from "react";
import AdventureCard from "../AdventureCard";
import AugmentationCard from "../AugmentationCard";
import { CardName, LogText } from "./CardName";
import EndScore from "./EndScore";
import Tournament from "./Tournament";
import { CoopResult, GoldenCards, HordeBattle } from "./GoldenCards";
import { CardHelp, HelpButton, StepsDialog, type HelpTarget } from "./CardHelp";
import { MarketDialog } from "./Market";
import { VpCheer, useVpGain } from "./VpCheer";
import { visitOf, type Visit } from "@/game/market";
import { finalBattle, isCoop, partyVp, vpGoal } from "@/game/coop";
import { FINAL_NAME } from "@/game/finals";
import { nextSteps, resolveSteps } from "@/game/help";
import type { CostHelp } from "@/lib/rules";
import RichText from "../RichText";
import { pileText, rowName, treasureKind, type TreasureKind } from "@/cards/text";
import {
  TIER,
  allowance,
  asPlayed,
  canTake,
  cardMods,
  cardOf,
  choose,
  closedTiers,
  doubledTiers,
  extraSlot,
  endTurn,
  freePicks,
  hasGolden,
  midTurn,
  picksLeft,
  playedThisRound,
  resolve,
  rounds,
  rulesOf,
  slotCount,
  standing,
  stealTargets,
  tableCards,
  takeable,
  treasureOn,
  type GameState,
  type Player,
} from "@/game/engine";
import { rewardTally } from "@/game/tally";

/** The Table in play: the round, the cards, the rule in play and the players. */
export default function PlayTable({
  game,
  onPlay,
  onEdit,
  canUndo,
  onUndo,
  onLeave,
  costHelp,
  extraHelp,
  onExtraHelp,
}: {
  game: GameState;
  /** A move was made: the game moves on to `next`. */
  onPlay: (next: GameState) => void;
  /** The rules' explanation of each cost, for the "?" on every card. */
  costHelp: CostHelp;
  /** Extra help is on: after every card, the steps to do at the table. */
  extraHelp: boolean;
  onExtraHelp: (on: boolean) => void;
  /** Something was written down (the score table): saved, but not a move to undo. */
  onEdit: (next: GameState) => void;
  canUndo: boolean;
  onUndo: () => void;
  onLeave: () => void;
}) {
  const [focus, setFocus] = useState<number | null>(null);
  const [help, setHelp] = useState<HelpTarget | null>(null);
  const [steps, setSteps] = useState<{ title: string; steps: string[]; next: string[] } | null>(null);
  // A reward sent the player to a Trading Post or a War Machine Factory:
  // what they can do there, before the Extra help steps.
  const [market, setMarket] = useState<{ visit: Visit; seat: number } | null>(null);
  const rules = rulesOf(game);
  const player = game.players[game.turn];
  const mid = midTurn(game);
  const cards = tableCards(game).length;
  // Cards the player may still pick: while cards stay the round, not the
  // ones they already resolved.
  const open = takeable(game).length;
  const stays = standing(game);
  const empty = game.table.length - cards;
  const seats = game.players.length;
  const played = playedThisRound(game);
  // The player has resolved their card(s): the Table grays out while they
  // may still use a golden card, or end the turn.
  const canPick = picksLeft(game) && !game.offer;
  const goldenLeft = isCoop(game) && !game.coop?.usedThisTurn && hasGolden(game);
  // Coop: a player gained victory points; celebrate the party's progress.
  const [cheer, endCheer] = useVpGain(game);

  /** A move, and with Extra help on, what to do at the table for it. */
  const act = (next: GameState, title: string, todo: string[], visit?: Visit | null) => {
    onPlay(next);
    if (next === game) return;
    if (extraHelp && title) setSteps({ title, steps: todo, next: nextSteps(next, game.turn) });
    if (visit) setMarket({ visit, seat: game.turn });
  };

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
              {game.offer
                ? "fills the Table"
                : !mid
                  ? "to pick"
                  : canPick && open > 0
                    ? "may pick another"
                    : goldenLeft
                      ? "may use a golden card"
                      : "to end the turn"}
            </span>
          )}
          {!game.over && (
            <span className="hudChip" aria-label={`${played} of ${seats} players have taken their turn this round`}>
              {played} of {seats} played this round
            </span>
          )}
          {isCoop(game) && (
            <span className="hudChip">
              Party VP {partyVp(game)} / {vpGoal(game)}
            </span>
          )}
          {rules.length > 0 && (
            <a className="hudChip hudRule" href="#rules-in-play">
              {rules.length === 1 ? "Rule" : "Rules"}: {rules.map((r) => r.name).join(" · ")}
            </a>
          )}
          {game.settings.fair && !isCoop(game) && (
            <span className="hudChip hudFair" title="Cards stay the round: each player may resolve each card once">
              Improved fairness
            </span>
          )}
          <span className="hudTools">
            <button
              className="chip"
              aria-pressed={extraHelp}
              title="Extra help: after every card you resolve, what to do at the table, step by step"
              onClick={() => onExtraHelp(!extraHelp)}
            >
              Extra help: {extraHelp ? "On" : "Off"}
            </button>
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
            <p>
              {isCoop(game)
                ? game.coop?.won
                  ? `The party beat the ${FINAL_NAME[finalBattle(game)]}.`
                  : "The last round has ended."
                : "Fight the tournament below, then count your victory points."}
            </p>
          </div>
        ) : (
          <div className="tableRow playRow">
            {game.table.map((t, i) => {
              if (!t) {
                return (
                  <div key={`empty-${i}`} className="tableSlot emptySlot" aria-label="Empty slot">
                    <span>Taken</span>
                    <small>The next player fills this slot</small>
                    {mid && !game.offer && (
                      <button className="btnResolve" onClick={() => onPlay(endTurn(game))}>
                        End turn
                      </button>
                    )}
                  </div>
                );
              }
              const c = cardOf(t.id);
              const mine = !canTake(game, t);
              const can = canPick && !mine;
              const extra = extraSlot(game, i);
              return (
                <div
                  key={`${t.id}-${i}`}
                  className={`tableSlot${can ? "" : " inert"}${(mid && !canPick) || mine ? " spent" : ""}${
                    extra ? " extraSlot" : ""
                  }`}
                  role="button"
                  tabIndex={can ? 0 : -1}
                  aria-disabled={!can}
                  aria-label={
                    can
                      ? `Pick ${c.name}${treasureOn(t).length ? `, ${treasureOn(t).map(([, n]) => n).reduce((a, b) => a + b, 0)} treasure on it` : ""}`
                      : mine
                        ? `${c.name}, you have resolved it this round`
                        : `${c.name}, you have resolved your card this turn`
                  }
                  onClick={() => can && setFocus(i)}
                  onKeyDown={(e) => {
                    if (can && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      setFocus(i);
                    }
                  }}
                >
                  <AdventureCard
                    card={asPlayed(game, c)}
                    pile={t.pile}
                    carried={t.carried}
                    doubled={doubledTiers(game, c)}
                    mods={cardMods(game, c)}
                  />
                  <HelpButton name={c.name} onOpen={() => setHelp({ kind: "table", index: i })} />
                  {(extra || (t.took?.length ?? 0) > 0) && (
                    <span className="slotTags">
                      {extra && <span className="slotTag extraTag">Extra card</span>}
                      {(t.took?.length ?? 0) > 0 && (
                        <span className="slotTag tookTag" title="Resolved this round by">
                          {mine ? "You took it" : "Taken by"}
                          {t.took!.map((p) => (
                            <span key={p} className="playerDot" data-seat={p} aria-label={game.players[p].name} />
                          ))}
                        </span>
                      )}
                    </span>
                  )}
                </div>
              );
            })}
            {isCoop(game) && (
              <GoldenCards
                game={game}
                onAct={act}
                onHelp={(target) => setHelp(target)}
                disabled={!!game.offer}
              />
            )}
          </div>
        )}

        {mid && !game.offer && (
          <div className="playExtra" role="status">
            <p>
              <RichText
                text={
                  !canPick || open === 0
                    ? `${player.name} may still use a golden card, or end the turn.`
                    : (freePicks(game) > 0
                        ? `${player.name} may pick another card from the Table, for the card draw reward${
                            allowance(game) - (game.resolved ?? 0) > freePicks(game)
                              ? ", and one more by paying 5 :gold:, 1 :valuable: or 3 :building: (Forced March)"
                              : ""
                          }.`
                        : `${player.name} may resolve ${allowance(game) - (game.resolved ?? 0)} more card: pay 5 :gold:, 1 :valuable: or 3 :building: (Forced March).`) +
                      (goldenLeft ? " A golden card is still free to use." : "")
                }
              />
            </p>
            <button className="btnResolve" onClick={() => onPlay(endTurn(game))}>
              End turn
            </button>
          </div>
        )}

        <p className="boardCaption">
          {cards} cards on the Table
          {stays && " · they stay until the round ends"}
          {empty > 0
            ? `, ${empty} empty for the next player to fill`
            : cards !== slotCount(game) && `, settling to ${slotCount(game)}`}{" "}
          · {game.deck.length} in the deck
        </p>
      </div>

      {game.over && isCoop(game) && <CoopResult game={game} />}
      {game.over && !isCoop(game) && <Tournament game={game} onEdit={onEdit} />}
      {game.over && !isCoop(game) && <EndScore game={game} onEdit={onEdit} />}

      {rules.length > 0 && (
        <section className="playRules panel" id="rules-in-play" aria-label="Rules in play">
          <p className="eyebrow">
            {rules.length === 1 ? "Rule" : "Rules"} in play · round {game.round}
          </p>
          <div className="playRuleList">
            {rules.map((rule) => (
              <div key={rule.id} className="playRule">
                <AugmentationCard rule={rule} />
                <div>
                  <h3>{rule.name}</h3>
                  <p>
                    <RichText text={rule.text} />
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="setupHint">New rules are drawn at the start of every round.</p>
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
              <span className="logRound">R{e.round}</span> <LogText entry={e} />
            </li>
          ))}
        </ol>
      </details>

      {focus !== null && game.table[focus] && !game.offer && (
        <Focus
          game={game}
          index={focus}
          onClose={() => setFocus(null)}
          onResolve={(tier, targets) => {
            setFocus(null);
            const c = cardOf(game.table[focus]!.id);
            act(
              resolve(game, focus, tier, targets),
              tier === null ? `${c.name}: failed` : `${c.name}${c.tiers.length > 1 ? `, ${rowName(c, tier, true)}` : ""}`,
              resolveSteps(game, focus, tier),
              tier === null ? null : visitOf(asPlayed(game, c).tiers[tier]?.reward ?? []),
            );
          }}
        />
      )}

      {help && !steps && !market && <CardHelp game={game} target={help} costHelp={costHelp} onClose={() => setHelp(null)} />}

      {market && (
        <MarketDialog
          visit={market.visit}
          player={game.players[market.seat].name}
          others={game.players.flatMap((p, seat) => (seat === market.seat ? [] : [{ seat, name: p.name }]))}
          onClose={() => setMarket(null)}
        />
      )}

      {steps && !market && (
        <StepsDialog title={steps.title} steps={steps.steps} next={steps.next} onClose={() => setSteps(null)} />
      )}

      {game.offer && (
        <Offer game={game} onChoose={(id) => onPlay(choose(game, id))} canUndo={canUndo} onUndo={onUndo} />
      )}

      {cheer && <VpCheer gain={cheer} onDone={endCheer} />}

      {game.coop?.drawn && !game.over && (
        <HordeBattle game={game} onPlay={onPlay} canUndo={canUndo} onUndo={onUndo} />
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
  onResolve: (tier: number | null, targets?: number[]) => void;
}) {
  const t = game.table[index]!;
  const c = cardOf(t.id);
  const kind = treasureKind(c.treasure);
  const player = game.players[game.turn];
  // A steal tier first asks whom to steal from.
  const [stealing, setStealing] = useState<number | null>(null);
  const [victims, setVictims] = useState<number[]>([]);
  const need = stealing === null ? 0 : stealTargets(game, c, stealing);
  const pickTier = (i: number) => {
    if (stealTargets(game, c, i) === 0) return onResolve(i);
    setVictims([]);
    setStealing(i);
  };
  const toggleVictim = (p: number) =>
    setVictims((old) => (old.includes(p) ? old.filter((x) => x !== p) : old.length < need ? [...old, p] : old));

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
          <AdventureCard
            card={asPlayed(game, c)}
            pile={t.pile}
            carried={t.carried}
            doubled={doubledTiers(game, c)}
            mods={cardMods(game, c)}
            onTier={pickTier}
            picked={stealing}
          />
        </div>
        <p className="focusTake">
          {treasureOn(t).length > 0 ? (
            <>
              Take the treasure:{" "}
              <RichText text={treasureOn(t).map(([k, n]) => pileText(k, n)).join(", ")} />
              {treasureOn(t).some(([k]) => k !== kind) && <small> (part carried over from a replaced card)</small>}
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
            {c.tiers.map((_, i) =>
              closedTiers(game, c).includes(i) ? null : (
                <button key={i} className="btnResolve" aria-pressed={stealing === i} onClick={() => pickTier(i)}>
                  {c.tiers.length > 1 ? rowName(c, i) : "Done"}
                </button>
              ),
            )}
            <button className="btnResolve failed" onClick={() => onResolve(null)}>
              Failed
            </button>
          </div>
        </div>
        {stealing !== null && (
          <div className="stealPick" role="group" aria-label="Steal from">
            <span>
              Tier {TIER[stealing]}: steal from {need === 1 ? "which player?" : `which ${need} players?`}
            </span>
            <div className="filterRow">
              {game.players.map((p, i) =>
                i === game.turn ? null : (
                  <button
                    key={i}
                    type="button"
                    className="chip"
                    aria-pressed={victims.includes(i)}
                    onClick={() => toggleVictim(i)}
                  >
                    <span className="playerDot" data-seat={i} /> {p.name}
                  </button>
                ),
              )}
            </div>
            <button
              className="btnResolve"
              disabled={victims.length !== need}
              onClick={() => onResolve(stealing, victims)}
            >
              Steal
            </button>
          </div>
        )}
        <p className="setupHint">
          Decline puts the card back. Resolve gives the tier&apos;s reward in the order written, 1 experience,
          and the treasure last,{" "}
          {standing(game)
            ? "and the card stays on the Table, treasure and all, for the other players until the round ends."
            : "then discards the card; the next player fills its slot."}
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
  const tally = rewardTally(player);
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
        <span className="playerLabel">Gained</span>
        {tally.length === 0 ? (
          <span className="muted">None yet</span>
        ) : (
          tally.map((t) => (
            <span key={t.key} className="chip">
              <RichText text={t.text} />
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
                  <span className="muted">R{p.round}</span> <CardName id={c.id} />
                  {p.tier === null ? " · failed" : c.tiers.length > 1 ? ` · ${rowName(c, p.tier, true)}` : ""}
                  {p.doubled && <b className="acDouble">×2</b>}
                  {p.rich?.map((res) => (
                    <b key={res} className="acDouble">
                      ×2 <RichText text={`:${res}:`} />
                    </b>
                  ))}
                  {(p.treasure > 0 || p.carried) && (
                    <>
                      {" · "}
                      <RichText
                        text={[
                          ...(p.treasure > 0 ? [pileText(p.kind, p.treasure)] : []),
                          ...(Object.entries(p.carried ?? {}) as [TreasureKind, number][]).map(([k, n]) => pileText(k, n)),
                        ].join(", ")}
                      />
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
