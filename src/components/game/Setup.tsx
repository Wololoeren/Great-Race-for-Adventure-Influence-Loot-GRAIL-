"use client";

import { useState } from "react";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { CARDS } from "@/cards/catalogue";
import type { Difficulty, Mode } from "@/cards/types";
import { goalFor } from "@/game/coop";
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
  STEAL_CARDS,
  combatCount,
  difficultyOf,
  rounds,
  type GameState,
  type Length,
  type Settings,
} from "@/game/engine";
import { makeSeed } from "@/lib/rng";

const LENGTH_NAMES: Record<Length, string> = { short: "Short", medium: "Medium", long: "Long" };
const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  easy: "Easy",
  normal: "Normal",
  hard: "Hard",
  impossible: "Impossible",
};
/** Fight cards in the catalogue, by difficulty. */
const FIGHTS = Object.fromEntries(
  DIFFICULTIES.map((d) => [d, CARDS.filter((c) => difficultyOf(c) === d).length]),
) as Record<Difficulty, number>;

/** Choose the players, the Table size and the length, then start. */
export default function Setup({
  saved,
  onContinue,
  onStart,
}: {
  saved: GameState | null;
  onContinue: () => void;
  onStart: (s: Settings) => void;
}) {
  const [names, setNames] = useState(["", "", "", ""]);
  const [slots, setSlots] = useState(DEFAULT_SLOTS);
  const [length, setLength] = useState<Length>("medium");
  const [rules, setRules] = useState(1);
  const [mode, setMode] = useState<Mode>("clash");
  const [steal, setSteal] = useState(false);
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

      <form
        className="panel setupForm"
        onSubmit={(e) => {
          e.preventDefault();
          onStart({
            mode,
            players: names,
            slots,
            length,
            rules,
            difficulties,
            seed: makeSeed(),
            ...(mode === "clash" && steal && { steal: true }),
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
          <p className="setupHint">In turn order: the first name picks first.</p>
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
            Standard is {DEFAULT_SLOTS}, whatever the number of players. Every card left on the Table
            gathers treasure, so more cards means more treasure in the game.
          </p>
        </fieldset>

        <fieldset>
          <legend>Mode</legend>
          <div className="filterRow" role="group" aria-label="Mode">
            {(["clash", "coop"] as const).map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={mode === m} onClick={() => setMode(m)}>
                {m === "clash" ? "Clash" : "Coop"}
              </button>
            ))}
          </div>
          <p className="setupHint">
            {mode === "clash"
              ? "Every Hero for themselves. After the last round, a tournament of final battles; the most victory points wins."
              : `The party together. Gather ${goalFor(length, names.length)} victory points as a party (the rounds less 3, times the players, halved) to unlock the Neutral Horde, then empty its stack before the last round ends. Once a turn, a player may use a golden card as well as their card.`}
          </p>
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
              : `${fights} fight cards, dealt evenly from the chosen difficulties: a game always has ${COMBAT_CARDS}, however many you choose, unless they hold fewer. Creature banks always play.`}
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

        <button className="btnEpic setupStart" type="submit">
          Start the adventure
          <small>
            {names.length} players · {slots} cards
          </small>
        </button>
        {saved && !saved.over && <p className="setupHint">Starting a new game replaces the one in progress.</p>}
      </form>
    </div>
  );
}
