"use client";

import { useState } from "react";
import { AUGMENTATIONS } from "@/cards/augmentations";
import {
  DEFAULT_SLOTS,
  LENGTHS,
  MAX_SLOTS,
  MIN_SLOTS,
  rounds,
  type GameState,
  type Length,
  type Settings,
} from "@/game/engine";
import { makeSeed } from "@/lib/rng";

const LENGTH_NAMES: Record<Length, string> = { short: "Short", medium: "Medium", long: "Long" };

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
  const [augmentations, setAugmentations] = useState(true);

  const setCount = (n: number) =>
    setNames((old) => Array.from({ length: n }, (_, i) => old[i] ?? ""));

  return (
    <div className="setup">
      <div className="rulesTitle">
        <p className="eyebrow">A new adventure</p>
        <h1>Set up</h1>
      </div>
      {saved && !saved.over && (
        <div className="panel setupResume">
          <div>
            <p className="eyebrow">Game in progress</p>
            <p>
              Round {saved.round} of {rounds(saved)} · {saved.players[saved.turn].name} to pick ·{" "}
              {saved.players.length} players
            </p>
          </div>
          <button className="btnGhost" onClick={onContinue}>
            Continue
          </button>
        </div>
      )}

      <form
        className="panel setupForm"
        onSubmit={(e) => {
          e.preventDefault();
          onStart({ players: names, slots, length, augmentations, seed: makeSeed() });
        }}
      >
        <fieldset>
          <legend>Players</legend>
          <div className="filterRow" role="group" aria-label="Number of players">
            {[2, 3, 4, 5, 6].map((n) => (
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
          <legend>Meta-rule augmentations</legend>
          <label className="setupCheck">
            <input
              type="checkbox"
              checked={augmentations}
              onChange={(e) => setAugmentations(e.target.checked)}
            />
            Shuffle the {AUGMENTATIONS.length} rule cards into the deck. A flipped rule stays in play
            until the next one replaces it.
          </label>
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
