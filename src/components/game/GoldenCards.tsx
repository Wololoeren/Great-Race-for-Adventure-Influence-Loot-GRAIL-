"use client";

import { useEffect, useState, type ReactNode } from "react";
import RichText from "../RichText";
import type { Resource } from "@/cards/types";
import { vpFromCards } from "@/game/scoring";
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
import { FinalBattleCard, HordeCard, WarlordArmy, gauntletFightText } from "../FinalCards";
import { FINAL_KINDS, FINAL_NAME, warlordFight, type FinalKind } from "@/game/finals";
import {
  HORDE_FIGHTS,
  allianceArmy,
  allianceFront,
  allianceWins,
  fightAlliance,
  fightGauntlet,
  fightHorde,
  fightWarlords,
  finalFights,
  finalWins,
  gauntletWins,
  warlordFront,
  warlordWins,
  finalBattle,
  goldenInPlay,
  goldenCard,
  goldenPrice,
  goldenTest,
  hordeDrawn,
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

type Focus = GoldenId | "legend" | FinalKind;
const FINALS: readonly string[] = FINAL_KINDS;
const isFinal = (f: Focus | null): f is FinalKind => f !== null && FINALS.includes(f);

/** A fight of a final battle of fights, in its dialog: Won or Lost. */
interface FinalRow {
  key: string;
  label: ReactNode;
  won: () => GameState;
  lost: () => GameState;
}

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
            isFinal(which) || which === "legend" ? { kind: which } : { kind: "golden", id: which },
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
  const isGolden = (f: Focus | null): f is GoldenId => f !== null && !isFinal(f) && f !== "legend";
  const name = isGolden(focus) ? golden(focus).label : focus === "legend" ? LEGEND_NAME : FINAL_NAME[focus ?? "horde"];
  // The free fights of the Alliance, the Gauntlet and the Warlords.
  const rows: FinalRow[] =
    final === "alliance"
      ? allianceFront(game).map((f) => ({
          key: f,
          label: f,
          won: () => fightAlliance(game, f, true),
          lost: () => fightAlliance(game, f, false),
        }))
      : final === "warlords"
        ? warlordFront(game).map((f) => ({
            key: f.id,
            label: <WarlordArmy fight={f} />,
            won: () => fightWarlords(game, f.id, true),
            lost: () => fightWarlords(game, f.id, false),
          }))
        : [
            {
              key: "gauntlet",
              label: <RichText text={gauntletFightText(game)} />,
              won: () => fightGauntlet(game, true),
              lost: () => fightGauntlet(game, false),
            },
          ];
  const beaten =
    final === "alliance"
      ? allianceWins(game)
      : final === "warlords"
        ? warlordWins(game).flatMap((id) => warlordFight(id)?.name ?? [])
        : [];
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
      {slot(
        final,
        open ? `Fight the ${FINAL_NAME[final]}` : `${FINAL_NAME[final]}, locked`,
        canFight,
        <FinalBattleCard game={game} />,
        false,
        `the ${FINAL_NAME[final]}`,
      )}
      {focus !== null && focus !== "horde" && isFinal(focus) && (
        <div className="focusBackdrop" onClick={() => setFocus(null)}>
          <div
            className="focus"
            role="dialog"
            aria-modal="true"
            aria-label={`${player.name} fights the ${FINAL_NAME[focus]}`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="eyebrow">{player.name} picks</p>
            <div className="focusCard">
              <FinalBattleCard game={game} />
            </div>
            <p className="focusTake">
              {focus === "alliance"
                ? `Each army: ${armyText(allianceArmy(game)).replace(/^L/, "l")} of its faction's units. `
                : focus === "warlords"
                  ? "Build the army from the neutral deck and the unit cards named. "
                  : "Draw the units from the neutral deck, as for any fight. "}
              Fight it on the Battlefield, for free, then say how it went.
            </p>
            <div className="allianceFights" role="group" aria-label={`${FINAL_NAME[focus]} fights`}>
              {beaten.length > 0 && (
                <p className="allianceRow">
                  <span>✓ {beaten.join(", ")}</span> <small>beaten</small>
                </p>
              )}
              {focus === "gauntlet" && gauntletWins(game) > 0 && (
                <p className="allianceRow">
                  <span>
                    ✓ {gauntletWins(game)} of {finalFights(game)}
                  </span>{" "}
                  <small>won</small>
                </p>
              )}
              {rows.map((r) => (
                <div key={r.key} className="allianceRow">
                  <span>{r.label}</span>
                  <button
                    className="btnResolve"
                    onClick={() => {
                      setFocus(null);
                      onPlay(r.won());
                    }}
                  >
                    Won
                  </button>
                  <button
                    className="btnResolve failed"
                    onClick={() => {
                      setFocus(null);
                      onPlay(r.lost());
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
              Fighting is your pick for the turn, instead of a card from the Table; you may still use a golden card
              before or after. Win {finalFights(game)} fights, one per player, and the party wins.
              {focus !== "gauntlet" &&
                " While 3 or more are left after a win, a new army takes the beaten one's place."}
            </p>
          </div>
        </div>
      )}
      {focus && (focus === "horde" || !isFinal(focus)) && (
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
  const final = finalBattle(game);
  const foe = FINAL_NAME[final];
  const fightsLeft = finalFights(game) - finalWins(game);
  const left =
    final === "horde"
      ? `${hordeStack(game).length} units of the Horde left`
      : `${fightsLeft} ${fightsLeft === 1 ? "fight" : "fights"} left to win`;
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
