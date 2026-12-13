"use client";

import { useState } from "react";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { CARDS } from "@/cards/catalogue";
import type { Difficulty, Mode } from "@/cards/types";
import { goalFor } from "@/game/coop";
import { COST_NAME, GOLDEN, GOLDEN_IDS, golden as goldenOf, randomGolden, type GoldenId } from "@/game/golden";
import GoldenCard from "../GoldenCard";
import {
  COMBAT_CARDS,
  DEFAULT_SLOTS,
  DIFFICULTIES,
  LENGTHS,
  MAX_PLAYERS,
  MAX_RULES,
  MIN_PLAYERS,
  MAX_SLOTS,
  MIN_SLOTS,
  RAMP_START,
  STEAL_CARDS,
  combatCount,
  coopFights,
  isCoopFight,
  coopSlots,
  difficultyOf,
  rounds,
  type GameState,
  type Length,
  type Settings,
} from "@/game/engine";
import { makeSeed } from "@/lib/rng";
import {
  ALLIANCE_SIZE,
  FACTIONS,
  availableFactions,
  chooseFinal,
  type Faction,
  type FinalChoice,
} from "@/game/alliance";
import { FINAL_NAME, MAX_UNITS, WARLORD_FIGHTS, warlordPool, type FinalKind } from "@/game/finals";

/** Which of the Warlords' armies a game leaves out, and why: an army of a
 * faction a player uses (or nobody owns) is never drawn. */
function warlordsHint(available: readonly Faction[]): string {
  const pool = warlordPool(available);
  const out = WARLORD_FIGHTS.filter((f) => !pool.includes(f)).map((f) => {
    const faction = f.foes.find((x) => x.kind === "faction" && x.faction && !available.includes(x.faction));
    return faction?.kind === "faction" && faction.faction
      ? `${f.name} (${faction.faction})`
      : `${f.name} (no faction left over)`;
  });
  return out.length === 0
    ? `All ${WARLORD_FIGHTS.length} Warlords' armies can be drawn. Mark the factions the players use: an army of one of them is left out.`
    : `${pool.length} of the ${WARLORD_FIGHTS.length} Warlords' armies can be drawn. Left out, their faction is in use or not owned: ${out.join(", ")}.`;
}

/** What each final battle is, under the choice. */
const FINAL_HINT: Record<FinalKind, (players: number) => string> = {
  horde: () => "The Neutral Horde: a stack of neutral units to fight down, a few at a time.",
  alliance: (n) =>
    `The Faction Alliance: win ${n} fights, one per player, against the armies of factions nobody plays. ${ALLIANCE_SIZE} stand at a time; while ${ALLIANCE_SIZE} or more fights are left after a win, a new faction drawn at random takes the beaten one's place.`,
  gauntlet: (n) =>
    `The Titans' Gauntlet: win ${n} level VII fights, one per player, at the hardest difficulty chosen.`,
  warlords: (n) =>
    `The Warlords' Muster: win ${n} fights, one per player, against armies drawn from a pool of ${WARLORD_FIGHTS.length}, each about as hard as a level VII Hard fight, in at most ${MAX_UNITS} units. ${ALLIANCE_SIZE} stand at a time, like the Faction Alliance.`,
};

const LENGTH_NAMES: Record<Length, string> = { short: "Short", medium: "Medium", long: "Long" };
const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  easy: "Easy",
  normal: "Normal",
  hard: "Hard",
  impossible: "Impossible",
};
/** Fight cards in the catalogue, by difficulty. */
const FIGHTS = Object.fromEntries(
  DIFFICULTIES.map((d) => [d, CARDS.filter((c) => difficultyOf(c) === d && !isCoopFight(c)).length]),
) as Record<Difficulty, number>;

/** Choose the players, the Table size and the length, then start. */
export default function Setup({
  saved,
  extraHelp,
  onExtraHelp,
  onContinue,
  onStart,
}: {
  saved: GameState | null;
  /** Extra help: after every card, the steps to do at the table. */
  extraHelp: boolean;
  onExtraHelp: (on: boolean) => void;
  onContinue: () => void;
  onStart: (s: Settings) => void;
}) {
  const [names, setNames] = useState(["", "", "", ""]);
  // The Table size chosen, or null for the one recommended for the mode.
  const [chosenSlots, setSlots] = useState<number | null>(null);
  const [length, setLength] = useState<Length>("medium");
  const [rules, setRules] = useState(1);
  const [mode, setMode] = useState<Mode>("clash");
  const recommended = mode === "coop" ? coopSlots(names.length) : DEFAULT_SLOTS;
  const slots = chosenSlots ?? recommended;
  const [steal, setSteal] = useState(false);
  // Clash: Improved fairness, cards stay the round.
  const [fair, setFair] = useState(false);
  // Coop: how many golden cards, and whether they are drawn at random or chosen.
  const [goldenCount, setGoldenCount] = useState(3);
  const [goldenWay, setGoldenWay] = useState<"random" | "specific">("random");
  const [golden, setGolden] = useState<GoldenId[]>([]);
  // The golden card shown beside the picker: the last one hovered or tapped.
  const [preview, setPreview] = useState<GoldenId>("renown");
  const countGolden = (n: number) => {
    setGoldenCount(n);
    setGolden((old) => (n === 0 ? [] : old.slice(-n)));
  };
  // Choosing one more than the number drops the first chosen.
  const toggleGolden = (id: GoldenId) =>
    setGolden((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id].slice(-goldenCount)));
  const goldenMissing = mode === "coop" && goldenWay === "specific" ? goldenCount - golden.length : 0;
  // Coop: the final battle, and the factions the players own and play. The
  // Faction Alliance needs three left over.
  const [final, setFinal] = useState<FinalChoice>("alliance");
  // Every faction owned to start with: untick the ones you lack.
  const [owned, setOwned] = useState<Faction[]>([...FACTIONS]);
  const [playing, setPlaying] = useState<Faction[]>([]);
  const available = availableFactions(owned, playing);
  const toggleOwned = (f: Faction) => {
    setOwned((old) => (old.includes(f) ? old.filter((x) => x !== f) : [...old, f]));
    setPlaying((old) => old.filter((x) => x !== f));
  };
  const togglePlaying = (f: Faction) =>
    setPlaying((old) => (old.includes(f) ? old.filter((x) => x !== f) : [...old, f]));
  const [difficulties, setDifficulties] = useState<Difficulty[]>([...DIFFICULTIES]);
  const toggle = (d: Difficulty) =>
    setDifficulties((old) => (old.includes(d) ? old.filter((x) => x !== d) : [...old, d]));
  const fights = combatCount(difficulties);

  const setCount = (n: number) =>
    setNames((old) => Array.from({ length: n }, (_, i) => old[i] ?? ""));

  return (
    <div className="setup">
      <div className="rulesTitle">
        <p className="eyebrow">A new adventure</p>
        <h1>Set up</h1>
      </div>
      {saved && (
        <div className="panel setupResume">
          <div>
            <p className="eyebrow">{saved.over ? "Game over" : "Game in progress"}</p>
            <p>
              {saved.over
                ? `${rounds(saved)} rounds played · `
                : `Round ${saved.round} of ${rounds(saved)} · ${saved.players[saved.turn].name} to pick · `}
              {saved.players.length} players
            </p>
          </div>
          <button className="btnGhost" onClick={onContinue}>
            {saved.over ? "Back to the scores" : "Continue"}
          </button>
        </div>
      )}

      <div className="panel setupHelp">
        <p className="eyebrow">Extra help</p>
        <div className="filterRow" role="group" aria-label="Extra help">
          {[false, true].map((on) => (
            <button
              key={String(on)}
              type="button"
              className="chip"
              aria-pressed={extraHelp === on}
              onClick={() => onExtraHelp(on)}
            >
              {on ? "On" : "Off"}
            </button>
          ))}
        </div>
        <p className="setupHint">
          {extraHelp
            ? "After every card you resolve, the app lists what to do at the table, step by step: what to pay, what to take from the bank, what to draw, and the treasure last."
            : "Turn it on to see, after every card you resolve, what to do at the table, step by step."}{" "}
          Every card also has a ? in its corner that explains it.
        </p>
      </div>

      <form
        className="panel setupForm"
        onSubmit={(e) => {
          e.preventDefault();
          if (goldenMissing > 0) return;
          const seed = makeSeed();
          onStart({
            mode,
            players: names,
            slots,
            length,
            rules,
            difficulties,
            seed,
            ...(mode === "clash" && steal && { steal: true }),
            ...(mode === "clash" && fair && { fair: true }),
            ...(mode === "coop" && {
              golden: goldenWay === "random" ? randomGolden(seed, goldenCount) : golden,
              ...chooseFinal(seed, final, available),
            }),
          });
        }}
      >
        <fieldset>
          <legend>Players</legend>
          <div className="filterRow" role="group" aria-label="Number of players">
            {Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => i + MIN_PLAYERS).map((n) => (
              <button
                key={n}
                type="button"
                className="chip"
                aria-pressed={names.length === n}
                onClick={() => setCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <ol className="setupNames">
            {names.map((name, i) => (
              <li key={i}>
                <input
                  className="gallerySearch"
                  value={name}
                  placeholder={`Player ${i + 1}`}
                  aria-label={`Player ${i + 1} name`}
                  maxLength={24}
                  onChange={(e) => setNames((old) => old.map((n, j) => (j === i ? e.target.value : n)))}
                />
              </li>
            ))}
          </ol>
          <p className="setupHint">
            In play order, starting with the first player (the highest roll of 2 Resource dice): the first name
            picks first.
          </p>
        </fieldset>

        <fieldset>
          <legend>Cards on the Table</legend>
          <div className="setupStepper">
            <button
              type="button"
              className="chip"
              aria-label="One card less"
              disabled={slots <= MIN_SLOTS}
              onClick={() => setSlots(slots - 1)}
            >
              −
            </button>
            <output aria-live="polite">{slots}</output>
            <button
              type="button"
              className="chip"
              aria-label="One card more"
              disabled={slots >= MAX_SLOTS}
              onClick={() => setSlots(slots + 1)}
            >
              +
            </button>
          </div>
          <p className="setupHint">
            {mode === "coop"
              ? `Recommended for Coop: the players plus 2 (${recommended}). `
              : `Standard is ${DEFAULT_SLOTS}, whatever the number of players. `}
            {mode === "clash" &&
              slots > RAMP_START &&
              `In the first round the Table ramps up: ${RAMP_START} cards for the first player, one more for each player after, up to ${slots}. `}
            Every card left on the Table gathers treasure, so more cards means more treasure in the game.
          </p>
        </fieldset>

        <fieldset>
          <legend>Mode</legend>
          <div className="filterRow" role="group" aria-label="Mode">
            {(["clash", "coop"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className="chip"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setSlots(null);
                }}
              >
                {m === "clash" ? "Clash" : "Coop"}
              </button>
            ))}
          </div>
          <p className="setupHint">
            {mode === "clash"
              ? "Every Hero for themselves. After the last round, a tournament of final battles; the most victory points wins."
              : `The party together. Gather ${goalFor(length, names.length)} victory points as a party (the rounds less 3, times the players, halved) to unlock the final battle chosen below, then beat it before the last round ends. Fighting it takes a player's turn, instead of a card from the Table. Once a turn, before or after their card, a player may also use a golden card.`}
          </p>
          {mode === "coop" && (
            <>
              <p className="eyebrow setupSub">Golden cards</p>
              <div className="setupStepper" role="group" aria-label="Number of golden cards">
                <button
                  type="button"
                  className="chip"
                  aria-label="One golden card less"
                  disabled={goldenCount <= 0}
                  onClick={() => countGolden(goldenCount - 1)}
                >
                  −
                </button>
                <output aria-live="polite">{goldenCount}</output>
                <button
                  type="button"
                  className="chip"
                  aria-label="One golden card more"
                  disabled={goldenCount >= GOLDEN_IDS.length}
                  onClick={() => countGolden(goldenCount + 1)}
                >
                  +
                </button>
              </div>
              {goldenCount > 0 && (
                <div className="filterRow" role="group" aria-label="Random or specific golden cards">
                  {(["random", "specific"] as const).map((way) => (
                    <button
                      key={way}
                      type="button"
                      className="chip"
                      aria-pressed={goldenWay === way}
                      onClick={() => setGoldenWay(way)}
                    >
                      {way === "random" ? "Random" : "Specific"}
                    </button>
                  ))}
                </div>
              )}
              {goldenCount > 0 && goldenWay === "specific" && (
                <div className="goldenPickWrap">
                <div className="goldenPick" role="group" aria-label="Golden cards">
                  {GOLDEN.filter((g) => g.cost === "pay").map((base) => (
                    <div key={base.kind} className="goldenPickRow">
                      <span>{base.name}</span>
                      <div className="filterRow">
                        {GOLDEN.filter((g) => g.kind === base.kind).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            className="chip"
                            aria-label={g.label}
                            aria-pressed={golden.includes(g.id)}
                            onClick={() => {
                              toggleGolden(g.id);
                              setPreview(g.id);
                            }}
                            onMouseEnter={() => setPreview(g.id)}
                            onFocus={() => setPreview(g.id)}
                          >
                            {COST_NAME[g.cost]}
                          </button>
                        ))}
                      </div>
                      {/* Narrow screens: the card under its own row, where you tapped. */}
                      {goldenOf(preview).kind === base.kind && (
                        <figure className="goldenPreview inline" aria-hidden="true">
                          <GoldenCard id={preview} />
                          <figcaption>{goldenOf(preview).label}</figcaption>
                        </figure>
                      )}
                    </div>
                  ))}
                </div>
                <figure className="goldenPreview side" aria-live="polite">
                  <GoldenCard id={preview} />
                  <figcaption>{goldenOf(preview).label}</figcaption>
                </figure>
                </div>
              )}
              <p className="setupHint">
                {goldenCount === 0
                  ? "No golden cards: victory points come from Victory point cards alone."
                  : `${goldenCount} golden ${goldenCount === 1 ? "card" : "cards"} beside the Table, ${
                      goldenWay === "random"
                        ? `drawn at random from the ${GOLDEN_IDS.length} when the game starts`
                        : goldenMissing > 0
                          ? `chosen by you: pick ${goldenMissing} more`
                          : "chosen by you"
                    }, and the final battle. Each of the ${GOLDEN.length / 4} rewards comes in 4 costs: Pay (5 gold, 3 building materials or 1 valuable, each price rising every time it is paid), or an Attack, Defense or Power strength test of 3 tiers, each tier rising by 2 every time it is won.`}
              </p>
              <p className="eyebrow setupSub">Final battle</p>
              <div className="filterRow" role="group" aria-label="Final battle">
                {(
                  [
                    ["horde", FINAL_NAME.horde],
                    ["alliance", FINAL_NAME.alliance],
                    ["gauntlet", FINAL_NAME.gauntlet],
                    ["warlords", FINAL_NAME.warlords],
                    ["random", "Random"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className="chip"
                    aria-pressed={final === id}
                    onClick={() => setFinal(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="setupHint">
                {final === "random"
                  ? `One of the four, drawn at random when the game starts (the Faction Alliance only with ${ALLIANCE_SIZE} factions available).`
                  : FINAL_HINT[final](names.length)}
              </p>
              {(final === "alliance" || final === "warlords" || final === "random") && (
                <>
                  <p className="setupHint">Factions you own:</p>
                  <div className="filterRow" role="group" aria-label="Factions you own">
                    {FACTIONS.map((f) => (
                      <button
                        key={f}
                        type="button"
                        className="chip"
                        aria-pressed={owned.includes(f)}
                        onClick={() => toggleOwned(f)}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  {owned.length > 0 && (
                    <>
                      <p className="setupHint">Of those, in use by a player:</p>
                      <div className="filterRow" role="group" aria-label="Factions in use">
                        {owned.map((f) => (
                          <button
                            key={f}
                            type="button"
                            className="chip"
                            aria-pressed={playing.includes(f)}
                            onClick={() => togglePlaying(f)}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  <p className="setupHint">
                    {final === "warlords"
                      ? warlordsHint(available)
                      : available.length >= ALLIANCE_SIZE
                      ? `${available.length} factions available (${available.join(", ")}): the Alliance draws from them in a random order.${
                          available.length < names.length
                            ? " Fewer than the players: once every one has stood, a faction beaten before comes back."
                            : ""
                        }`
                      : `Only ${available.length} ${available.length === 1 ? "faction" : "factions"} available (owned, not in use): the Faction Alliance needs ${ALLIANCE_SIZE}, so the final battle will be the Neutral Horde.`}
                  </p>
                </>
              )}
            </>
          )}
          {mode === "clash" && (
            <>
              <div className="filterRow" role="group" aria-label="Steal cards">
                {[false, true].map((on) => (
                  <button
                    key={String(on)}
                    type="button"
                    className="chip"
                    aria-pressed={steal === on}
                    onClick={() => setSteal(on)}
                  >
                    {on ? "Steal cards" : "No steal cards"}
                    {on && <small>{STEAL_CARDS.length} cards</small>}
                  </button>
                ))}
              </div>
              <p className="setupHint">
                {steal
                  ? `${STEAL_CARDS.length} steal cards join the deck: take gold, building materials or valuables from other players, and a few take an income step.`
                  : "Steal cards take resources from other players. Leave them out for a friendlier race."}
              </p>
              <div className="filterRow" role="group" aria-label="Fairness">
                {[false, true].map((on) => (
                  <button
                    key={String(on)}
                    type="button"
                    className="chip"
                    aria-pressed={fair === on}
                    onClick={() => setFair(on)}
                  >
                    {on ? "Improved fairness" : "Standard Table"}
                  </button>
                ))}
              </div>
              <p className="setupHint">
                {fair
                  ? "For highly competitive games. Cards stay on the Table until the round ends, so every player may resolve the same card, once each, and takes its whole treasure. The cards resolved are discarded when the round ends, and the Table starts full."
                  : "Each card you resolve leaves the Table, so whoever picks first takes it. Improved fairness keeps the cards there for the whole round."}
              </p>
            </>
          )}
        </fieldset>

        <fieldset>
          <legend>Length</legend>
          <div className="filterRow" role="group" aria-label="Length">
            {(Object.keys(LENGTHS) as Length[]).map((l) => (
              <button
                key={l}
                type="button"
                className="chip"
                aria-pressed={length === l}
                onClick={() => setLength(l)}
              >
                {LENGTH_NAMES[l]} <small>{LENGTHS[l]} rounds</small>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Fight difficulties</legend>
          <div className="filterRow" role="group" aria-label="Fight difficulties">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                className="chip"
                aria-pressed={difficulties.includes(d)}
                onClick={() => toggle(d)}
              >
                {DIFFICULTY_NAMES[d]} <small>{FIGHTS[d]} cards</small>
              </button>
            ))}
          </div>
          <p className="setupHint" aria-live="polite">
            {fights === 0
              ? "No fight cards: every card is a strength test, a payment or a creature bank."
              : `${fights} fight cards, dealt evenly from the chosen difficulties: a game always has ${COMBAT_CARDS}, however many you choose, unless they hold fewer. Creature banks always play.${
                  mode === "coop"
                    ? ` Coop adds its ${coopFights({ mode, difficulties }).length} Victory point fights at these difficulties on top.`
                    : ""
                }`}
          </p>
        </fieldset>

        <fieldset>
          <legend>Meta-rule augmentations</legend>
          <div className="filterRow" role="group" aria-label="Rules in play">
            {Array.from({ length: MAX_RULES + 1 }, (_, n) => (
              <button key={n} type="button" className="chip" aria-pressed={rules === n} onClick={() => setRules(n)}>
                {n === 0 ? "None" : n} <small>{n === 1 ? "rule" : n > 1 ? "rules" : ""}</small>
              </button>
            ))}
          </div>
          <p className="setupHint">
            {rules === 0
              ? "No rule cards: the game plays by the basic rules."
              : `At the start of every round, draw ${rules === 1 ? "1 rule" : `${rules} rules`} from the ${AUGMENTATIONS.length} rule cards. ${rules === 1 ? "It stays" : "They stay"} in play until the round ends.`}
          </p>
        </fieldset>

        <button className="btnEpic setupStart" type="submit" disabled={goldenMissing > 0}>
          Start the adventure
          <small>
            {goldenMissing > 0
              ? `Pick ${goldenMissing} more golden ${goldenMissing === 1 ? "card" : "cards"}`
              : `${names.length} players · ${slots} cards`}
          </small>
        </button>
        {saved && !saved.over && <p className="setupHint">Starting a new game replaces the one in progress.</p>}
      </form>
    </div>
  );
}
