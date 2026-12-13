"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { isCoop, vpGoal } from "@/game/coop";
import type { GameState } from "@/game/engine";
import { vpFromCards } from "@/game/scoring";

/** A Coop victory point gain: who gained, how many, and the party's progress. */
export interface VpGain {
  seat: number;
  name: string;
  gain: number;
  from: number;
  to: number;
  goal: number;
}

/** Each player's victory points: from cards and from golden cards. */
function playerVp(game: GameState): number[] {
  const cards = vpFromCards(game);
  return game.players.map((p, i) => (cards[i] ?? 0) + (p.renown ?? 0));
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Coop: watches the game for a player gaining victory points (a card, a
 * golden card) and returns the gain to celebrate. A game loaded, or a move
 * undone, celebrates nothing.
 */
export function useVpGain(game: GameState): [VpGain | null, () => void] {
  const [gain, setGain] = useState<VpGain | null>(null);
  const seen = useRef<number[] | null>(null);
  useEffect(() => {
    if (!isCoop(game)) return;
    const now = playerVp(game);
    const before = seen.current;
    seen.current = now;
    if (!before || before.length !== now.length) return;
    const from = sum(before);
    const to = sum(now);
    const seat = now.findIndex((v, i) => v > before[i]);
    if (to <= from || seat < 0) return;
    setGain({ seat, name: game.players[seat].name, gain: to - from, from, to, goal: vpGoal(game) });
  }, [game]);
  return [gain, () => setGain(null)];
}

/** How long the celebration stays, in ms (the CSS fades it out at the end). */
const SHOWN_MS = 4200;

/** Sparks bursting from the number: their directions, spread round a circle. */
const SPARKS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 2) * 0.12;
  const reach = 150 + (i % 4) * 45;
  return { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach, delay: (i % 5) * 0.04 };
});

/**
 * The celebration: a golden burst with the points gained, and the party's
 * bar filling towards its goal. Tap to close; it goes by itself.
 */
export function VpCheer({ gain, onDone }: { gain: VpGain; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const t = window.setTimeout(() => done.current(), SHOWN_MS);
    return () => window.clearTimeout(t);
  }, [gain]);
  const share = (n: number) => Math.min(1, n / Math.max(1, gain.goal));
  const reached = gain.to >= gain.goal && gain.from < gain.goal;
  return (
    <div
      className="vpCheer"
      role="status"
      aria-live="polite"
      onClick={onDone}
      style={{ "--from": share(gain.from), "--to": share(gain.to), "--ticks": gain.goal } as CSSProperties}
    >
      <div className="vpCheerRays" aria-hidden="true" />
      <div className="vpCheerBox">
        <div className="vpCheerSparks" aria-hidden="true">
          {SPARKS.map((s, i) => (
            <span
              key={i}
              style={{ "--dx": `${s.dx}px`, "--dy": `${s.dy}px`, animationDelay: `${0.25 + s.delay}s` } as CSSProperties}
            />
          ))}
        </div>
        <p className="vpCheerWho">
          <span className="playerDot" data-seat={gain.seat} /> {gain.name}
        </p>
        <p className="vpCheerGain">+{gain.gain}</p>
        <p className="vpCheerLabel">Victory {gain.gain === 1 ? "point" : "points"} for the party</p>
        <div
          className="vpCheerBar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={gain.goal}
          aria-valuenow={gain.to}
          aria-label="Party victory points"
        >
          <span className="vpCheerFill" />
          <span className="vpCheerTicks" />
        </div>
        <p className="vpCheerCount">
          <b>{gain.to}</b> of {gain.goal}
          {gain.to < gain.goal && <small> · {gain.goal - gain.to} to go</small>}
        </p>
        {reached && <p className="vpCheerUnlock">The goal is reached: the final battle is open!</p>}
      </div>
    </div>
  );
}
