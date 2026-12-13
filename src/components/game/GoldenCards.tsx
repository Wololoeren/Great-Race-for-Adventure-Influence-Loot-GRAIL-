"use client";

/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import { useEffect, useState, type KeyboardEvent as KeyEvent } from "react";
import RichText from "../RichText";
import { ROMAN } from "@/cards/difficulty";
import type { Resource } from "@/cards/types";
import { vpFromCards } from "@/game/scoring";
import { locationImage } from "@/lib/locations";
import { TIER, cardOf, type GameState } from "@/game/engine";
import {
  RESOURCES,
  STRENGTH_UNITS,
  golden,
  goldenReward,
  goldenText,
  type GoldenCost,
  type GoldenId,
  type GoldenKind,
} from "@/game/golden";
import LegendCard from "../LegendCard";
import GoldenCard from "../GoldenCard";
import { goldenSteps } from "@/game/help";
import { visitOf, type Visit } from "@/game/market";
import { armyText } from "@/game/alliance";
import { HelpButton, type HelpTarget } from "./CardHelp";
import {
  HORDE_FIGHTS,
  allianceArmy,
  allianceFights,
  allianceFront,
  allianceWins,
  fightAlliance,
  fightHorde,
  finalBattle,
  goldenInPlay,
  goldenCard,
  goldenPrice,
  goldenTest,
  hardest,
  hordeDrawn,
  hordeFights,
  hordeResult,
  hordeStack,
  hordeReady,
  hordeUnlocked,
  goldenReady,
  LEGEND_NAME,
  LEGEND_VP,
  fightLegend,
  legendDifficulties,
  legendInPlay,
  maelstromCount,
  partyVp,
  stackCounts,
  payGolden,
  testGolden,
  vpGoal,
} from "@/game/coop";

const RES: Resource[] = ["gold", "building", "valuable"];
const DIFF = { easy: "Easy", normal: "Normal", hard: "Hard", impossible: "Impossible" } as const;

const stackText = (state: GameState) =>
  stackCounts(hordeStack(state))
    .map(([t, n]) => `${n} :${t}:`)
    .join(" ");

/** What each golden card's dialog says it gives. */
const HINT: Record<GoldenKind, string> = {
  renown: "gain 1 victory point for the party.",
  maelstrom:
    "pick 2 cards on the Table: they go to the discard pile with their treasure, and new cards from the deck take their slots.",
  bazaar:
    "visit a Trading Post: trade at the Trade Table, send resources, sell cards from your hand or buy a war machine at its higher price.",
  artifacts:
    "sell an Artifact from your hand for 5 gold on the first; reveal 4 Artifacts and buy any of them on the second (Minor 3 gold, Major 5, Relic 7); or Search (5) the Artifact discard pile on the third.",
  spells:
    "take the first Expert Spell of a School from the Spell deck: Water on the first, Earth on the second, Air on the third.",
  abilities:
    "reveal 2 neutral units and recruit 1 at half price: bronze on the first, silver on the second, golden on the third.",
  alchemy:
    "Search (3) the Spell deck on the first, Search (2) the Artifact deck on the second, or Search (2) the Ability deck on the third.",
  experience: "gain 1 experience.",
  income:
    "raise an income track 1 step, with nothing paid at once: gold on the first, building materials on the second, valuables on the third.",
  statistics:
    "gain a Statistic card on the first, empower one from your hand on the second (remove it, gain it back Empowered), or gain an Empowered one on the third.",
};

/** How a golden card is paid for, in its dialog. */
const HOW: Record<GoldenCost, string> = {
  pay: "Pay one of the prices and",
  attack: `Pick a tier and take an Attack strength test with ${STRENGTH_UNITS} units; win it and`,
  defense: `Pick a tier and take a Defense strength test with ${STRENGTH_UNITS} units; win it and`,
  power: "Pick a tier and take a Power strength test; win it and",
};

/** A golden card beside the Table, priced as the game has raised it. */
function PricedCard({ game, id, onTier }: { game: GameState; id: GoldenId; onTier?: (tier: number) => void }) {
  return <GoldenCard id={id} card={goldenCard(game, id)} onTier={onTier} />;
}

/** The final battle: the Neutral Horde, a stack of neutral units. Not a
 * golden card: fighting it is the player's pick for the turn. */
function HordeCard({ game, onFight }: { game: GameState; onFight?: (fight: number) => void }) {
  const open = hordeUnlocked(game);
  const fights = hordeFights(game);
  return (
    <article className={`gameCard adventureCard finalBattle${open ? "" : " locked"}`} aria-label="Neutral Horde">
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>Neutral Horde</h4>
          <span className="acFamily">Final battle · Coop</span>
        </header>
        <div className="gcArt">
          <img src={locationImage("cards/azure-dragons-peak")} alt="" loading="lazy" />
          <span className="gcType">{open ? `${hordeStack(game).length} units left` : "Locked"}</span>
        </div>
        <div className="gcBody">
          <ol className="acTiers">
            {HORDE_FIGHTS.map((f, i) => (
              <li
                key={f.valuables}
                {...(onFight && {
                  className: "acPick",
                  role: "button",
                  tabIndex: 0,
                  "aria-label": `Pay ${f.valuables} ${f.valuables === 1 ? "valuable" : "valuables"} and fight ${f.units} units`,
                  onClick: () => onFight(i),
                  onKeyDown: (e: KeyEvent<HTMLLIElement>) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onFight(i);
                    }
                  },
                })}
              >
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
                .map((f) => ROMAN[f.level])
                .join(", ")}`
            )}
          </p>
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
    </article>
  );
}

/** The other final battle: the Faction Alliance, one free fight per player
 * against the armies of factions nobody plays, three standing at a time. */
function AllianceCard({ game }: { game: GameState }) {
  const open = hordeUnlocked(game);
  const wins = allianceWins(game).length;
  const total = allianceFights(game);
  const front = allianceFront(game);
  return (
    <article
      className={`gameCard adventureCard finalBattle${open ? "" : " locked"}`}
      aria-label="Faction Alliance"
    >
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>Faction Alliance</h4>
          <span className="acFamily">Final battle · Coop</span>
        </header>
        <div className="gcArt">
          <img src={locationImage("cards/citadel-of-kings")} alt="" loading="lazy" />
          <span className="gcType">
            {open ? `${wins} of ${total} won` : `${total} fights to win`}
          </span>
        </div>
        <div className="gcBody">
          <ol className="acTiers">
            {front.map((f) => (
              <li key={f}>
                <span className="acCost" aria-label="Free">
                  0
                </span>
                <span>Fight the {f} army</span>
              </li>
            ))}
            {wins > 0 && (
              <li className="allianceBeaten">
                <span className="acCost" aria-label="Beaten">
                  ✓
                </span>
                <span>Beaten: {allianceWins(game).join(", ")}</span>
              </li>
            )}
          </ol>
          <p className="acTreasure">
            {open
              ? armyText(allianceArmy(game))
              : `Unlocks at ${vpGoal(game)} victory points · ${armyText(allianceArmy(game))}`}
          </p>
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
    </article>
  );
}

type Focus = GoldenId | "legend" | "horde" | "alliance";

/** The golden cards and the final battle beside the Table (Coop), and the
 * dialog to use them. */
export function GoldenCards({
  game,
  onAct,
  onHelp,
  disabled,
}: {
  game: GameState;
  /** A move, with what to do at the table for it (Extra help). */
  /** A move; `visit`: its reward sends the player to a Trading Post or a War Machine Factory. */
  onAct: (next: GameState, title: string, steps: string[], visit?: Visit | null) => void;
  /** The "?" on a card. */
  onHelp: (target: HelpTarget) => void;
  disabled: boolean;
}) {
  const [focus, setFocus] = useState<Focus | null>(null);
  // The Maelstrom: the Table slots of the cards to replace.
  const [targets, setTargets] = useState<number[]>([]);
  const open = hordeUnlocked(game);
  const player = game.players[game.turn];
  // The final battle takes the turn's pick; golden cards are once a turn.
  const canFight = !disabled && hordeReady(game);
  // Once a turn, before or after the card from the Table: once one is
  // used, the golden cards are grayed out until the next turn.
  const spent = !!game.coop?.usedThisTurn && !game.over;
  const onPlay = (next: GameState) => onAct(next, "", []);
  disabled ||= !goldenReady(game);
  const show = (which: Focus | null) => {
    setTargets([]);
    setFocus(which);
  };
  const need = maelstromCount(game);
  // A third pick replaces the first.
  const toggleTarget = (i: number) =>
    setTargets((old) => (old.includes(i) ? old.filter((x) => x !== i) : [...old, i].slice(-need)));
  const slot = (which: Focus, label: string, enabled: boolean, card: React.ReactNode, used = false, help: string) => (
    <div
      key={which}
      className={`tableSlot goldenSlot${enabled ? "" : " inert"}${used ? " spent" : ""}`}
      role="button"
      tabIndex={enabled ? 0 : -1}
      aria-disabled={!enabled}
      aria-label={label}
      onClick={() => enabled && show(which)}
      onKeyDown={(e) => {
        if (enabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          show(which);
        }
      }}
    >
      {card}
      <HelpButton
        name={help}
        onOpen={() =>
          onHelp(
            which === "horde" || which === "alliance" || which === "legend" ? { kind: which } : { kind: "golden", id: which },
          )
        }
      />
      {used && <span className="spentBadge">Used this turn</span>}
    </div>
  );

  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFocus(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus]);

  const pay = (id: GoldenId, res: Resource) => {
    setFocus(null);
    onAct(
      payGolden(game, id, res, targets),
      golden(id).label,
      goldenSteps(game, id, { res }),
      visitOf([goldenReward(id, RESOURCES.indexOf(res))]),
    );
  };
  const test = (id: GoldenId, tier: number | null) => {
    setFocus(null);
    onAct(
      testGolden(game, id, tier, targets),
      `${golden(id).label}: ${tier === null ? "failed" : `tier ${TIER[tier]}`}`,
      goldenSteps(game, id, { tier }),
      tier === null ? null : visitOf([goldenReward(id, tier)]),
    );
  };
  const legend = (tier: number | null) => {
    setFocus(null);
    const fight = tier === null ? null : legendDifficulties(game)[tier];
    onAct(
      fightLegend(game, tier),
      `${LEGEND_NAME}: ${tier === null ? "lost" : `tier ${TIER[tier]}`}`,
      tier === null
        ? ["No reward."]
        : [`The party gains ${LEGEND_VP} victory points. The app counts them.`, `That tier's fight is now harder than ${fight}.`],
    );
  };
  const fightAt = (i: number) => {
    setFocus(null);
    onPlay(fightHorde(game, i));
  };
  const final = finalBattle(game);
  const isGolden = (f: Focus | null): f is GoldenId =>
    f !== null && f !== "horde" && f !== "alliance" && f !== "legend";
  const name = isGolden(focus)
    ? golden(focus).label
    : focus === "alliance"
      ? "Faction Alliance"
      : focus === "legend"
        ? LEGEND_NAME
        : "Neutral Horde";
  const sweeping = isGolden(focus) && golden(focus).kind === "maelstrom";
  const testing = isGolden(focus) && golden(focus).cost !== "pay";

  return (
    <>
      {goldenInPlay(game).map((id) =>
        slot(
          id,
          spent ? `${golden(id).label}, a golden card was used this turn` : `Use the ${golden(id).label}`,
          !disabled,
          <PricedCard game={game} id={id} />,
          spent,
          golden(id).label,
        ),
      )}
      {legendInPlay(game) &&
        slot(
          "legend",
          spent ? `${LEGEND_NAME}, a golden card was used this turn` : `Fight at the ${LEGEND_NAME}`,
          !disabled,
          <LegendCard game={game} />,
          spent,
          `the ${LEGEND_NAME}`,
        )}
      {final === "alliance"
        ? slot(
            "alliance",
            open ? "Fight the Faction Alliance" : "Faction Alliance, locked",
            canFight,
            <AllianceCard game={game} />,
            false,
            "the Faction Alliance",
          )
        : slot(
            "horde",
            open ? "Fight the Neutral Horde" : "Neutral Horde, locked",
            canFight,
            <HordeCard game={game} />,
            false,
            "the Neutral Horde",
          )}
      {focus === "alliance" && (
        <div className="focusBackdrop" onClick={() => setFocus(null)}>
          <div
            className="focus"
            role="dialog"
            aria-modal="true"
            aria-label={`${player.name} fights the Faction Alliance`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="eyebrow">{player.name} picks</p>
            <div className="focusCard">
              <AllianceCard game={game} />
            </div>
            <p className="focusTake">
              Each army: {armyText(allianceArmy(game)).replace(/^L/, "l")} of its faction&apos;s units. Fight it on the Battlefield, for
              free, then say how it went.
            </p>
            <div className="allianceFights" role="group" aria-label="Alliance fights">
              {allianceWins(game).length > 0 && (
                <p className="allianceRow">
                  <span>✓ {allianceWins(game).join(", ")}</span> <small>beaten</small>
                </p>
              )}
              {allianceFront(game).map((f) => (
                <div key={f} className="allianceRow">
                  <span>{f}</span>
                  <button
                    className="btnResolve"
                    onClick={() => {
                      setFocus(null);
                      onPlay(fightAlliance(game, f, true));
                    }}
                  >
                    Won
                  </button>
                  <button
                    className="btnResolve failed"
                    onClick={() => {
                      setFocus(null);
                      onPlay(fightAlliance(game, f, false));
                    }}
                  >
                    Lost
                  </button>
                </div>
              ))}
            </div>
            <button className="btnGhost" onClick={() => setFocus(null)} autoFocus>
              Decline
            </button>
            <p className="setupHint">
              Fighting one army is your pick for the turn, instead of a card from the Table; you may still use a
              golden card before or after. Win {allianceFights(game)} fights, one per player, and the party wins.
              While 3 or more are left after a win, a new faction takes the beaten one&apos;s place.
            </p>
          </div>
        </div>
      )}
      {focus && focus !== "alliance" && (
        <div className="focusBackdrop" onClick={() => setFocus(null)}>
          <div
            className="focus"
            role="dialog"
            aria-modal="true"
            aria-label={`${player.name} uses the ${name}`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="eyebrow">{player.name} picks</p>
            <div className="focusCard">
              {focus === "legend" ? (
                <LegendCard game={game} onTier={(i) => legend(i)} />
              ) : isGolden(focus) ? (
                <PricedCard
                  game={game}
                  id={focus}
                  onTier={
                    sweeping && targets.length !== need
                      ? undefined
                      : (i) => (testing ? test(focus, i) : pay(focus, RES[i]))
                  }
                />
              ) : (
                <HordeCard game={game} onFight={fightAt} />
              )}
            </div>
            {sweeping && (
              <div className="stealPick" role="group" aria-label="Cards to replace">
                <span>
                  Replace which {need === 1 ? "card" : `${need} cards`}? {targets.length} of {need} chosen
                </span>
                <div className="filterRow">
                  {game.table.map((t, i) =>
                    t ? (
                      <button
                        key={i}
                        type="button"
                        className="chip"
                        aria-pressed={targets.includes(i)}
                        onClick={() => toggleTarget(i)}
                      >
                        {cardOf(t.id).name}
                      </button>
                    ) : null,
                  )}
                </div>
              </div>
            )}
            <div className="focusActions">
              <button className="btnGhost" onClick={() => setFocus(null)} autoFocus>
                Decline
              </button>
              <div
                className="focusResolve"
                role="group"
                aria-label={focus === "horde" ? "Fight" : testing || focus === "legend" ? "Resolve" : "Pay"}
              >
                <span>{focus === "horde" ? "Fight" : testing || focus === "legend" ? "Resolve" : "Pay"}</span>
                {focus === "legend" ? (
                  <>
                    {legendDifficulties(game).map((d, i) => (
                      <button key={i} className="btnResolve" onClick={() => legend(i)}>
                        Tier {TIER[i]} · {DIFF[d]}
                      </button>
                    ))}
                    <button className="btnResolve failed" onClick={() => legend(null)}>
                      Lost
                    </button>
                  </>
                ) : isGolden(focus) && testing ? (
                  <>
                    {goldenTest(game, focus).map((_, i) => (
                      <button
                        key={i}
                        className="btnResolve"
                        disabled={sweeping && targets.length !== need}
                        onClick={() => test(focus, i)}
                      >
                        Tier {TIER[i]}
                        {golden(focus).tiers && <RichText text={` → ${goldenText(focus, i)}`} />}
                      </button>
                    ))}
                    <button className="btnResolve failed" onClick={() => test(focus, null)}>
                      Failed
                    </button>
                  </>
                ) : focus === "horde"
                  ? HORDE_FIGHTS.map((f, i) => (
                      <button key={i} className="btnResolve" onClick={() => fightAt(i)}>
                        <RichText text={`${f.valuables} :valuable: → ${f.units} units`} />
                      </button>
                    ))
                  : RES.map((res) => (
                      <button
                        key={res}
                        className="btnResolve"
                        disabled={sweeping && targets.length !== need}
                        onClick={() => pay(focus, res)}
                      >
                        <RichText
                          text={`${goldenPrice(game, focus, res)} :${res}:${golden(focus).tiers ? ` → ${goldenText(focus, RESOURCES.indexOf(res))}` : ""}`}
                        />
                      </button>
                    ))}
              </div>
            </div>
            <p className="setupHint">
              {focus === "legend"
                ? `Pick a tier and fight its level VII units on the Combat board; win and the party gains ${LEGEND_VP} victory points, and that fight gets a difficulty harder. Once a turn, before or after your card from the Table; the card stays.`
                : focus === "horde"
                  ? "Pay, then fight the units drawn from the top of the stack on the Battlefield. The fight is your pick for the turn, instead of a card from the Table; you may still use a golden card before or after."
                : `${HOW[golden(focus).cost]} ${HINT[golden(focus).kind]} Once a turn, before or after your card from the Table; the card stays.`}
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
          Either way, the fight was your pick for the turn.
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
  const alliance = finalBattle(game) === "alliance";
  const foe = alliance ? "Faction Alliance" : "Neutral Horde";
  const left = alliance
    ? `${allianceFights(game) - allianceWins(game).length} Alliance fights left to win`
    : `${hordeStack(game).length} units of the Horde left`;
  return (
    <section className="panel coopResult" aria-label="Coop result">
      <p className="eyebrow">Coop</p>
      <h2>{won ? "The party wins!" : `The ${foe} stands`}</h2>
      <p>
        {won
          ? `The ${foe} is beaten before the last round ended.`
          : hordeUnlocked(game)
            ? `The last round ended with ${left}: the party loses.`
            : `The last round ended before the party reached ${vpGoal(game)} victory points: the party loses.`}
      </p>
      <p>
        Party victory points: <b>{partyVp(game)}</b> of {vpGoal(game)}.
      </p>
      <ul className="coopPlayers">
        {game.players.map((p, i) => (
          <li key={i}>
            <span className="playerDot" data-seat={i} /> {p.name}: {cards[i]} from cards, {p.renown ?? 0} from golden
            cards
          </li>
        ))}
      </ul>
    </section>
  );
}
