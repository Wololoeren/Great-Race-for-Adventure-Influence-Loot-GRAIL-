"use client";

/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import { useEffect, useState } from "react";
import RichText from "../RichText";
import type { Resource } from "@/cards/types";
import { vpFromCards } from "@/game/scoring";
import { locationImage } from "@/lib/locations";
import type { GameState } from "@/game/engine";
import {
  HORDE_FIGHTS,
  RENOWN_BASE,
  buyRenown,
  fightHorde,
  hardest,
  hordeDrawn,
  hordeFights,
  hordeResult,
  hordeStack,
  hordeUnlocked,
  goldenReady,
  partyVp,
  renownPrice,
  stackCounts,
  vpGoal,
} from "@/game/coop";

const RES: Resource[] = ["gold", "building", "valuable"];
const ROMAN = { 6: "VI", 7: "VII" } as const;
const DIFF = { easy: "Easy", normal: "Normal", hard: "Hard", impossible: "Impossible" } as const;

const stackText = (state: GameState) =>
  stackCounts(hordeStack(state))
    .map(([t, n]) => `${n} :${t}:`)
    .join(" ");

/** The Altar of Renown: 1 victory point for gold, building materials or a
 * valuable; each price rises every time it is used. */
function RenownCard({ game }: { game: GameState }) {
  return (
    <article className="gameCard adventureCard goldenCard" aria-label="Altar of Renown">
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>Altar of Renown</h4>
          <span className="acFamily">Golden card · Coop</span>
        </header>
        <div className="gcArt">
          <img src={locationImage("grail")} alt="" loading="lazy" />
          <span className="gcType">Buy victory points</span>
        </div>
        <div className="gcBody">
          <ol className="acTiers">
            {RES.map((res) => (
              <li key={res}>
                <span className="acCost">
                  <RichText text={`${renownPrice(game, res)} :${res}:`} />
                </span>
                <span>1 Victory point</span>
              </li>
            ))}
          </ol>
          <p className="acTreasure">
            <RichText
              text={`Each use raises that price by ${RES.map((r) => `${RENOWN_BASE[r]} :${r}:`).join(", ")}`}
            />
          </p>
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
    </article>
  );
}

/** The Neutral Horde: the final battle, a stack of neutral units. */
function HordeCard({ game }: { game: GameState }) {
  const open = hordeUnlocked(game);
  const fights = hordeFights(game);
  return (
    <article className={`gameCard adventureCard goldenCard${open ? "" : " locked"}`} aria-label="Neutral Horde">
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>Neutral Horde</h4>
          <span className="acFamily">Golden card · Final battle</span>
        </header>
        <div className="gcArt">
          <img src={locationImage("cards/azure-dragons-peak")} alt="" loading="lazy" />
          <span className="gcType">{open ? `${hordeStack(game).length} units left` : "Locked"}</span>
        </div>
        <div className="gcBody">
          <ol className="acTiers">
            {HORDE_FIGHTS.map((f) => (
              <li key={f.valuables}>
                <span className="acCost">
                  <RichText text={`${f.valuables} :valuable:`} />
                </span>
                <span>Fight {f.units} units from the stack</span>
              </li>
            ))}
          </ol>
          <p className="acTreasure">
            {open ? (
              <RichText text={`Stack: ${stackText(game)}`} />
            ) : (
              `Unlocks at ${vpGoal(game)} victory points · ${fights.length} fights of ${DIFF[hardest(game)]} ${fights
                .map((f) => ROMAN[f.level as 6 | 7])
                .join(", ")}`
            )}
          </p>
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
    </article>
  );
}

/** The golden cards beside the Table (Coop), and the dialog to use them. */
export function GoldenCards({
  game,
  onPlay,
  disabled,
}: {
  game: GameState;
  onPlay: (next: GameState) => void;
  disabled: boolean;
}) {
  const [focus, setFocus] = useState<"renown" | "horde" | null>(null);
  const open = hordeUnlocked(game);
  const player = game.players[game.turn];
  // Once a turn: a player who used a golden card goes on to pick from the Table.
  disabled ||= !goldenReady(game);
  const slot = (which: "renown" | "horde", label: string, enabled: boolean, card: React.ReactNode) => (
    <div
      className={`tableSlot goldenSlot${enabled ? "" : " inert"}`}
      role="button"
      tabIndex={enabled ? 0 : -1}
      aria-disabled={!enabled}
      aria-label={label}
      onClick={() => enabled && setFocus(which)}
      onKeyDown={(e) => {
        if (enabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          setFocus(which);
        }
      }}
    >
      {card}
    </div>
  );

  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFocus(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus]);

  return (
    <>
      {slot("renown", "Use the Altar of Renown", !disabled, <RenownCard game={game} />)}
      {slot(
        "horde",
        open ? "Fight the Neutral Horde" : "Neutral Horde, locked",
        open && !disabled,
        <HordeCard game={game} />,
      )}
      {focus && (
        <div className="focusBackdrop" onClick={() => setFocus(null)}>
          <div
            className="focus"
            role="dialog"
            aria-modal="true"
            aria-label={`${player.name} uses the ${focus === "renown" ? "Altar of Renown" : "Neutral Horde"}`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="eyebrow">{player.name} picks</p>
            <div className="focusCard">{focus === "renown" ? <RenownCard game={game} /> : <HordeCard game={game} />}</div>
            <div className="focusActions">
              <button className="btnGhost" onClick={() => setFocus(null)} autoFocus>
                Decline
              </button>
              <div className="focusResolve" role="group" aria-label={focus === "renown" ? "Pay" : "Fight"}>
                <span>{focus === "renown" ? "Pay" : "Fight"}</span>
                {focus === "renown"
                  ? RES.map((res) => (
                      <button
                        key={res}
                        className="btnResolve"
                        onClick={() => {
                          setFocus(null);
                          onPlay(buyRenown(game, res));
                        }}
                      >
                        <RichText text={`${renownPrice(game, res)} :${res}:`} />
                      </button>
                    ))
                  : HORDE_FIGHTS.map((f, i) => (
                      <button
                        key={i}
                        className="btnResolve"
                        onClick={() => {
                          setFocus(null);
                          onPlay(fightHorde(game, i));
                        }}
                      >
                        <RichText text={`${f.valuables} :valuable: → ${f.units} units`} />
                      </button>
                    ))}
              </div>
            </div>
            <p className="setupHint">
              {focus === "renown"
                ? "Pay and gain 1 victory point for the party. Once a turn, as well as your card from the Table; the Altar stays."
                : "Pay, then fight the units drawn from the top of the stack on the Battlefield. Once a turn, as well as your card from the Table."}
            </p>
          </div>
        </div>
      )}
    </>
  );
}

/** A battle against the Horde in progress: the units drawn, and how it went. */
export function HordeBattle({
  game,
  onPlay,
  canUndo,
  onUndo,
}: {
  game: GameState;
  onPlay: (next: GameState) => void;
  canUndo: boolean;
  onUndo: () => void;
}) {
  const player = game.players[game.turn];
  const drawn = hordeDrawn(game);
  return (
    <div className="focusBackdrop">
      <div className="focus offerDialog" role="dialog" aria-modal="true" aria-label={`${player.name} fights the Horde`}>
        <p className="eyebrow">{player.name} fights the Neutral Horde</p>
        <h2 className="offerTitle">Draw these units from the stack</h2>
        <p className="hordeDrawn">
          <RichText text={stackCounts(drawn).map(([t, n]) => `${n} :${t}:`).join("   ")} />
        </p>
        <p className="setupHint">
          Fight them on the Battlefield. Won: they leave the stack. Lost: they go back and the stack is shuffled.
        </p>
        <div className="focusActions">
          <button className="btnResolve" onClick={() => onPlay(hordeResult(game, true))} autoFocus>
            Won
          </button>
          <button className="btnResolve failed" onClick={() => onPlay(hordeResult(game, false))}>
            Lost
          </button>
        </div>
        {canUndo && (
          <button className="chip" onClick={onUndo}>
            ↶ Undo the last move
          </button>
        )}
      </div>
    </div>
  );
}

/** Coop, after the game: the party won or lost, and who gathered what. */
export function CoopResult({ game }: { game: GameState }) {
  const won = !!game.coop?.won;
  const cards = vpFromCards(game);
  return (
    <section className="panel coopResult" aria-label="Coop result">
      <p className="eyebrow">Coop</p>
      <h2>{won ? "The party wins!" : "The Neutral Horde stands"}</h2>
      <p>
        {won
          ? "The Neutral Horde is beaten before the last round ended."
          : hordeUnlocked(game)
            ? `The last round ended with ${hordeStack(game).length} units of the Horde left: the party loses.`
            : `The last round ended before the party reached ${vpGoal(game)} victory points: the party loses.`}
      </p>
      <p>
        Party victory points: <b>{partyVp(game)}</b> of {vpGoal(game)}.
      </p>
      <ul className="coopPlayers">
        {game.players.map((p, i) => (
          <li key={i}>
            <span className="playerDot" data-seat={i} /> {p.name}: {cards[i]} from cards, {p.renown ?? 0} from the
            Altar
          </li>
        ))}
      </ul>
    </section>
  );
}
