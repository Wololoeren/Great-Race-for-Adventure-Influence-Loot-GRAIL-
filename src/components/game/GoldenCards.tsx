"use client";

/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import { useEffect, useState } from "react";
import RichText from "../RichText";
import { ROMAN } from "@/cards/difficulty";
import type { Resource } from "@/cards/types";
import { vpFromCards } from "@/game/scoring";
import { locationImage } from "@/lib/locations";
import { TIER, cardOf, type GameState } from "@/game/engine";
import { GOLDEN_BASE, STRENGTH_STEP, golden, type GoldenId } from "@/game/golden";
import { goldenSteps } from "@/game/help";
import { HelpButton, type HelpTarget } from "./CardHelp";
import { rewardText } from "@/cards/text";
import {
  HORDE_FIGHTS,
  fightHorde,
  goldenInPlay,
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

/** What each golden card's dialog says it does. */
const HINT: Record<GoldenId, string> = {
  renown: "Pay and gain 1 victory point for the party.",
  maelstrom:
    "Pick 2 cards on the Table and pay: they go to the discard pile with their treasure, and new cards from the deck take their slots.",
  bazaar: "Pay and visit a Trading Post: trade at the Trade Table, send resources or sell cards from your hand.",
  artifacts: "Pay and Search (2) the Artifact deck: look at 2 cards and take 1.",
  spells: "Pay and Search (3) the Spell deck: look at 3 cards and take 1.",
  abilities: "Pay and Search (2) the Ability deck: look at 2 cards and take 1.",
  experience: "Pay and gain 1 experience.",
  attack: "Take an Attack strength test with 2 units at the tier you choose: win it for that tier's victory points.",
  defense: "Take a Defense strength test with 2 units at the tier you choose: win it for that tier's victory points.",
  power: "Take a Power strength test at the tier you choose: win it for that tier's victory points.",
};

const TEST_GLYPH = { attack: ":attack: ", defense: "", power: ":empower: " } as const;

/** A golden card bought with gold, building materials or a valuable (the
 * Altar of Renown and the others chosen at setup); each price rises every
 * time it is paid. */
function PricedCard({ game, id }: { game: GameState; id: GoldenId }) {
  const g = golden(id);
  const test = g.test;
  const numbers = goldenTest(game, id);
  return (
    <article className="gameCard adventureCard goldenCard" aria-label={g.name}>
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>{g.name}</h4>
          <span className="acFamily">Golden card · Coop</span>
        </header>
        <div className="gcArt">
          <img src={locationImage(g.art)} alt="" loading="lazy" />
          <span className="gcType">{g.type}</span>
        </div>
        <div className="gcBody">
          <ol className="acTiers">
            {test
              ? test.rewards.map((r, i) => (
                  <li key={i}>
                    <span className="acCost">
                      <RichText text={`${TEST_GLYPH[test.cost]}${numbers[i]}`} />
                    </span>
                    <span>
                      <RichText text={rewardText(r)} />
                    </span>
                  </li>
                ))
              : RES.map((res) => (
                  <li key={res}>
                    <span className="acCost">
                      <RichText text={`${goldenPrice(game, id, res)} :${res}:`} />
                    </span>
                    <span>
                      <RichText text={g.text} />
                    </span>
                  </li>
                ))}
          </ol>
          <p className="acTreasure">
            {test ? (
              `Each win raises every tier by ${STRENGTH_STEP}`
            ) : (
              <RichText
                text={`Each use raises that price by ${RES.map((r) => `${GOLDEN_BASE[r]} :${r}:`).join(", ")}`}
              />
            )}
          </p>
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
    </article>
  );
}

/** The final battle: the Neutral Horde, a stack of neutral units. Not a
 * golden card: fighting it is the player's pick for the turn. */
function HordeCard({ game }: { game: GameState }) {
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

type Focus = GoldenId | "horde";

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
  onAct: (next: GameState, title: string, steps: string[]) => void;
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
        onOpen={() => onHelp(which === "horde" ? { kind: "horde" } : { kind: "golden", id: which })}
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
    onAct(payGolden(game, id, res, targets), golden(id).name, goldenSteps(game, id, { res }));
  };
  const test = (id: GoldenId, tier: number | null) => {
    setFocus(null);
    onAct(
      testGolden(game, id, tier),
      `${golden(id).name}: ${tier === null ? "failed" : `tier ${TIER[tier]}`}`,
      goldenSteps(game, id, { tier }),
    );
  };
  const name = focus === null ? "" : focus === "horde" ? "Neutral Horde" : golden(focus).name;
  const sweeping = focus === "maelstrom";

  return (
    <>
      {goldenInPlay(game).map((id) =>
        slot(
          id,
          spent ? `${golden(id).name}, a golden card was used this turn` : `Use the ${golden(id).name}`,
          !disabled,
          <PricedCard game={game} id={id} />,
          spent,
          golden(id).name,
        ),
      )}
      {slot(
        "horde",
        open ? "Fight the Neutral Horde" : "Neutral Horde, locked",
        canFight,
        <HordeCard game={game} />,
        false,
        "the Neutral Horde",
      )}
      {focus && (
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
              {focus === "horde" ? <HordeCard game={game} /> : <PricedCard game={game} id={focus} />}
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
                aria-label={focus === "horde" ? "Fight" : golden(focus).test ? "Resolve" : "Pay"}
              >
                <span>{focus === "horde" ? "Fight" : golden(focus).test ? "Resolve" : "Pay"}</span>
                {focus !== "horde" && golden(focus).test ? (
                  <>
                    {goldenTest(game, focus).map((_, i) => (
                      <button key={i} className="btnResolve" onClick={() => test(focus, i)}>
                        Tier {TIER[i]}
                      </button>
                    ))}
                    <button className="btnResolve failed" onClick={() => test(focus, null)}>
                      Failed
                    </button>
                  </>
                ) : focus === "horde"
                  ? HORDE_FIGHTS.map((f, i) => (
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
                    ))
                  : RES.map((res) => (
                      <button
                        key={res}
                        className="btnResolve"
                        disabled={sweeping && targets.length !== need}
                        onClick={() => pay(focus, res)}
                      >
                        <RichText text={`${goldenPrice(game, focus, res)} :${res}:`} />
                      </button>
                    ))}
              </div>
            </div>
            <p className="setupHint">
              {focus === "horde"
                ? "Pay, then fight the units drawn from the top of the stack on the Battlefield. The fight is your pick for the turn, instead of a card from the Table; you may still use a golden card before or after."
                : `${HINT[focus]} Once a turn, before or after your card from the Table; the card stays.`}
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
            <span className="playerDot" data-seat={i} /> {p.name}: {cards[i]} from cards, {p.renown ?? 0} from golden
            cards
          </li>
        ))}
      </ul>
    </section>
  );
}
