"use client";

import { useEffect, useState } from "react";
import PlayTable from "./PlayTable";
import Setup from "./Setup";
import { SAVE_KEY, newGame, parseSave, type GameState, type Settings } from "@/game/engine";
import type { CostHelp } from "@/lib/rules";

/** How many steps back Undo can go. */
const UNDO_DEPTH = 30;

/** Extra help is a choice of this device, not of the game. */
const HELP_KEY = "grail.extraHelp";

/**
 * The game screen: setup until a game starts, then the Table. The game is
 * saved in this browser after every move, so a reload or a closed tab picks
 * up where it left off.
 */
export default function Game({ costHelp }: { costHelp: CostHelp }) {
  const [game, setGame] = useState<GameState | null>(null);
  // Extra help: after every card, the steps to do at the table.
  const [extraHelp, setExtraHelp] = useState(false);
  const [history, setHistory] = useState<GameState[]>([]);
  // A saved game to continue, read once the page is in the browser.
  const [saved, setSaved] = useState<GameState | null>(null);

  useEffect(() => {
    // localStorage only exists in the browser, so the save is read after the first render.
    setSaved(parseSave(window.localStorage.getItem(SAVE_KEY)));
    setExtraHelp(window.localStorage.getItem(HELP_KEY) === "on");
  }, []);

  const toggleHelp = (on: boolean) => {
    setExtraHelp(on);
    window.localStorage.setItem(HELP_KEY, on ? "on" : "off");
  };

  useEffect(() => {
    if (game) window.localStorage.setItem(SAVE_KEY, JSON.stringify(game));
  }, [game]);

  const play = (next: GameState) => {
    if (game) setHistory((h) => [...h.slice(-(UNDO_DEPTH - 1)), game]);
    setGame(next);
  };

  if (!game) {
    return (
      <Setup
        saved={saved}
        extraHelp={extraHelp}
        onExtraHelp={toggleHelp}
        onContinue={() => {
          setHistory([]);
          setGame(saved);
        }}
        onStart={(settings: Settings) => {
          setHistory([]);
          setGame(newGame(settings));
        }}
      />
    );
  }

  return (
    <PlayTable
      game={game}
      onPlay={(next) => play(next)}
      onEdit={(next) => setGame(next)}
      costHelp={costHelp}
      extraHelp={extraHelp}
      onExtraHelp={toggleHelp}
      canUndo={history.length > 0}
      onUndo={() => {
        setGame(history[history.length - 1]);
        setHistory((h) => h.slice(0, -1));
      }}
      onLeave={() => {
        setSaved(game);
        setGame(null);
      }}
    />
  );
}
